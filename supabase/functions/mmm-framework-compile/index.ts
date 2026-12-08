import { getSupabaseServerKey } from '../_shared/supabase-keys.ts';
/**
 * Supabase Edge Function: mmm-framework-compile
 *
 * Wave B4 — Framework Lifecycle
 * Route:   POST /api/frameworks/:id/compile
 * Tests:   T-MMM-S6-021, T-MMM-S6-030, T-MMM-S6-039, T-MMM-S6-040
 * Issue:   maturion-isms#1428
 * Builder: ui-builder
 * Date:    2026-04-22
 *
 * JWT required + ADMIN role.
 *
 * Behaviour:
 *   - Reads mmm_proposed_domains, mmm_proposed_mps, mmm_proposed_criteria for framework_id
 *   - Hierarchy validation: min 1 MPS per domain, min 1 criterion per MPS
 *   - Auto-assigns codes (D001, D001.MPS001, D001.MPS001.C001)
 *   - Writes to mmm_domains, mmm_maturity_process_steps, mmm_criteria (canonical tables)
 *   - Updates mmm_frameworks.status = 'REVIEW'
 *   - NBR-001: UI must invalidate ['frameworks', id] and ['domains', id]
 *   - Return: { compiled_domains, compiled_mps, compiled_criteria }
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse, validateJWT, requireRole } from '../_shared/mmm-auth.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = getSupabaseServerKey();

function padNum(n: number, width = 3): string {
  return String(n).padStart(width, '0');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders() });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonResponse({ error: 'Service configuration error' }, 500);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  let claims: { userId: string; orgId: string; role: string };
  try {
    claims = await validateJWT(req, supabase);
  } catch (response) {
    return response as Response;
  }

  try {
    requireRole(claims.role, ['ADMIN']);
  } catch (response) {
    return response as Response;
  }

  // Extract framework id from request body (invoke path) or URL path (direct path)
  let frameworkId: string | undefined;
  try {
    const body = await req.json().catch(() => ({}));
    frameworkId = body?.framework_id;
  } catch {
    // body not JSON; fall through to URL extraction
  }
  if (!frameworkId) {
    const url = new URL(req.url);
    const pathParts = url.pathname.split('/');
    const idx = pathParts.indexOf('frameworks');
    frameworkId = idx >= 0 ? pathParts[idx + 1] : undefined;
  }

  if (!frameworkId || frameworkId === 'compile') {
    return jsonResponse({ error: 'framework_id is required in request body or URL path' }, 400);
  }

  // Fetch proposed domains
  const { data: proposedDomains, error: domError } = await supabase
    .from('mmm_proposed_domains')
    .select('*')
    .eq('framework_id', frameworkId)
    .order('sort_order');

  if (domError) {
    return jsonResponse({ error: 'Failed to fetch proposed domains' }, 500);
  }

  if (!proposedDomains || proposedDomains.length === 0) {
    return jsonResponse({ error: 'No proposed domains found for this framework' }, 400);
  }

  const domainIds = proposedDomains.map((d: any) => d.id);

  // Fetch proposed MPS (keyed by proposed_domain_id, not framework_id)
  const { data: proposedMPS, error: mpsError } = await supabase
    .from('mmm_proposed_mps')
    .select('*')
    .in('proposed_domain_id', domainIds)
    .order('sort_order');

  if (mpsError) {
    return jsonResponse({ error: 'Failed to fetch proposed MPS' }, 500);
  }

  const mpsIds = (proposedMPS ?? []).map((m: any) => m.id);

  // Fetch proposed criteria (keyed by proposed_mps_id, not framework_id)
  const { data: proposedCriteria, error: critError } = mpsIds.length > 0
    ? await supabase
        .from('mmm_proposed_criteria')
        .select('*')
        .in('proposed_mps_id', mpsIds)
        .order('sort_order')
    : { data: [], error: null };

  if (critError) {
    return jsonResponse({ error: 'Failed to fetch proposed criteria' }, 500);
  }

  // Hierarchy validation: min 1 MPS per domain, min 1 criterion per MPS
  for (const domain of proposedDomains) {
    const domainMPS = (proposedMPS ?? []).filter((m: any) => m.proposed_domain_id === domain.id);
    if (domainMPS.length === 0) {
      return jsonResponse({
        error: `Domain "${domain.name}" has no Maturity Process Steps. Min 1 MPS per domain required.`,
      }, 400);
    }
    for (const mps of domainMPS) {
      const mpsCriteria = (proposedCriteria ?? []).filter((c: any) => c.proposed_mps_id === mps.id);
      if (mpsCriteria.length === 0) {
        return jsonResponse({
          error: `MPS "${mps.name}" in domain "${domain.name}" has no criteria. Min 1 criterion per MPS required.`,
        }, 400);
      }
    }
  }

  // Auto-assign codes and write to canonical tables
  let domainCount = 0;
  let mpsCount = 0;
  let criteriaCount = 0;

  for (let di = 0; di < proposedDomains.length; di++) {
    const domain = proposedDomains[di];
    const domainCode = `D${padNum(di + 1)}`;

    // Write to mmm_domains (canonical)
    // Schema: id, framework_id, name, code, sort_order, created_at, updated_at
    const { data: canonicalDomain, error: cdError } = await supabase
      .from('mmm_domains')
      .insert({
        framework_id: frameworkId,
        name: domain.name,
        code: domainCode,
        sort_order: di + 1,
      })
      .select()
      .single();

    if (cdError || !canonicalDomain) {
      console.error('[mmm-framework-compile] domain insert error:', cdError?.message);
      return jsonResponse({ error: `Failed to compile domain "${domain.name}"` }, 500);
    }
    domainCount++;

    const domainMPS = (proposedMPS ?? []).filter((m: any) => m.proposed_domain_id === domain.id);

    for (let mi = 0; mi < domainMPS.length; mi++) {
      const mps = domainMPS[mi];
      const mpsCode = `${domainCode}.MPS${padNum(mi + 1)}`;

      // Write to mmm_maturity_process_steps (canonical)
      // Schema: id, domain_id, name, code, sort_order, intent_statement, created_at, updated_at
      const { data: canonicalMPS, error: cmError } = await supabase
        .from('mmm_maturity_process_steps')
        .insert({
          domain_id: canonicalDomain.id,
          name: mps.name,
          code: mpsCode,
          sort_order: mi + 1,
          intent_statement: mps.intent_statement ?? null,
        })
        .select()
        .single();

      if (cmError || !canonicalMPS) {
        console.error('[mmm-framework-compile] MPS insert error:', cmError?.message);
        return jsonResponse({ error: `Failed to compile MPS "${mps.name}"` }, 500);
      }
      mpsCount++;

      const mpsCriteria = (proposedCriteria ?? []).filter((c: any) => c.proposed_mps_id === mps.id);

      for (let ci = 0; ci < mpsCriteria.length; ci++) {
        const criterion = mpsCriteria[ci];
        const criterionCode = `${mpsCode}.C${padNum(ci + 1)}`;

        // Write to mmm_criteria (canonical)
        // Schema: id, mps_id, name, code, sort_order, maturity_level_target, created_at, updated_at
        const { error: ccError } = await supabase
          .from('mmm_criteria')
          .insert({
            mps_id: canonicalMPS.id,
            name: criterion.name,
            code: criterionCode,
            sort_order: ci + 1,
            maturity_level_target: criterion.maturity_level_target ?? null,
          });

        if (ccError) {
          console.error('[mmm-framework-compile] criterion insert error:', ccError.message);
          return jsonResponse({ error: `Failed to compile criterion "${criterion.name}"` }, 500);
        }
        criteriaCount++;
      }
    }
  }

  // Update framework status to 'REVIEW'
  await supabase
    .from('mmm_frameworks')
    .update({ status: 'REVIEW' })
    .eq('id', frameworkId);

  // NBR-001: UI must invalidate ['frameworks', id] and ['domains', id]
  return jsonResponse({
    compiled_domains: domainCount,
    compiled_mps: mpsCount,
    compiled_criteria: criteriaCount,
  });
});
