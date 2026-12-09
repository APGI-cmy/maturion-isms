/**
 * POST /api/evidence/pit-return — TR-018 criterion-level PIT evidence callback.
 * Historical PIT_STUB / B7 live-wire implementation, hardened in PR2089.
 * Authentication candidate: fresh PIT_RETURN_SERVICE_TOKEN scoped by server-side
 * PIT_RETURN_ORGANISATION_ID. No user JWT, database key or outbound PIT_SERVICE_TOKEN.
 * See docs/supabase/PIT_RETURN_AUTH_20261209.md for commissioning/contract holds.
 * OB-2 / CG-002: no PIT lifecycle or internal schema is owned here.
 * T-MMM-S6-101: bind evidence and score re-evaluation to the exported criterion.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getSupabaseServerKey } from '../_shared/supabase-keys.ts';
import { corsHeaders, jsonResponse } from '../_shared/mmm-auth.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = getSupabaseServerKey();
const CALLBACK_TOKEN = Deno.env.get('PIT_RETURN_SERVICE_TOKEN') ?? '';
const CALLBACK_ORG = uuid(Deno.env.get('PIT_RETURN_ORGANISATION_ID'));
const MAX_BODY_BYTES = 65536;
type Row = Record<string, unknown>;

function uuid(value: unknown): string | null {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase() : null;
}
function record(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
async function authenticate(token: string): Promise<boolean> {
  // Runtime verification compares fixed-size HMACs without an early string match.
  // The challenge is domain separation, not a caller-supplied signature.
  const algorithm = { name: 'HMAC', hash: 'SHA-256' };
  const encoder = new TextEncoder();
  const challenge = encoder.encode('mmm-pit-evidence-return:scoped-token:v1');
  const expected = await crypto.subtle.importKey('raw', encoder.encode(CALLBACK_TOKEN), algorithm, false, ['verify']);
  const supplied = await crypto.subtle.importKey('raw', encoder.encode(token), algorithm, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', supplied, challenge);
  return crypto.subtle.verify('HMAC', expected, mac, challenge);
}
async function readBody(req: Request): Promise<unknown> {
  const reader = req.body?.getReader();
  if (!reader) throw jsonResponse({ error: 'Invalid JSON body' }, 400);
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw jsonResponse({ error: 'Payload too large' }, 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { throw jsonResponse({ error: 'Invalid JSON body' }, 400); }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders() });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);
  // The credential format excludes legacy JWTs and Supabase database API keys.
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !CALLBACK_ORG || !/^pit_return_[0-9a-f]{64}$/.test(CALLBACK_TOKEN)) {
    return jsonResponse({ error: 'PIT callback is not configured' }, 503);
  }
  const authHeader = req.headers.get('Authorization');
  const token = authHeader?.match(/^Bearer (pit_return_[0-9a-f]{64})$/i)?.[1];
  if (!token) return jsonResponse({ error: 'Invalid callback credentials' }, 401);
  try {
    if (!(await authenticate(token))) return jsonResponse({ error: 'Invalid callback credentials' }, 401);
  } catch {
    return jsonResponse({ error: 'Callback authentication unavailable' }, 503);
  }

  try {
    const body = await readBody(req);
    const allowed = ['pit_export_id', 'criterion_id', 'evidence_ref', 'implementation_status', 'notes'];
    if (!record(body) || Object.keys(body).some(key => !allowed.includes(key))) {
      return jsonResponse({ error: 'Only the TR-018 single-criterion payload is supported' }, 400);
    }
    const exportId = uuid(body.pit_export_id);
    const criterionId = uuid(body.criterion_id);
    const evidenceRef = uuid(body.evidence_ref);
    if (!exportId || !criterionId || !evidenceRef || !['IN_PROGRESS', 'COMPLETE'].includes(body.implementation_status as string)
      || (body.notes !== undefined && (typeof body.notes !== 'string' || body.notes.length > 10000))) {
      return jsonResponse({ error: 'Invalid TR-018 payload' }, 400);
    }
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    async function loadRow(table: string, filters: Record<string, string>): Promise<Row> {
      let query = supabase.from(table).select('*');
      for (const [column, value] of Object.entries(filters)) query = query.eq(column, value);
      const { data, error, status } = await query.maybeSingle();
      if (error) {
        const forbidden = error.code === '42501' || status === 403;
        throw jsonResponse({ error: forbidden ? 'Insufficient access' : 'Callback lookup failed' }, forbidden ? 403 : 500);
      }
      if (!record(data)) throw jsonResponse({ error: 'Callback record not found' }, 404);
      return data;
    }
    const pitExport = await loadRow('mmm_pit_exports', { id: exportId, organisation_id: CALLBACK_ORG });
    if (pitExport.organisation_id !== CALLBACK_ORG) return jsonResponse({ error: 'Callback scope mismatch' }, 403);
    if (pitExport.status !== 'SENT' || typeof pitExport.sent_at !== 'string' || !Number.isFinite(Date.parse(pitExport.sent_at))
      || typeof pitExport.pit_task_id !== 'string' || !pitExport.pit_task_id) {
      return jsonResponse({ error: 'PIT export has not completed its send handshake' }, 409);
    }
    const snapshot = pitExport.payload_json;
    if (!record(snapshot) || uuid(snapshot.export_id) !== exportId || uuid(snapshot.organisation_id) !== CALLBACK_ORG
      || !Array.isArray(snapshot.findings) || !Array.isArray(snapshot.recommendations)
      || ![...snapshot.findings, ...snapshot.recommendations].some(item => record(item) && uuid(item.criterion_id) === criterionId)) {
      return jsonResponse({ error: 'Criterion is not authorised by the sent export' }, 403);
    }
    const assessmentId = uuid(pitExport.assessment_id);
    const frameworkId = uuid(snapshot.framework_id);
    if (!assessmentId || !frameworkId) return jsonResponse({ error: 'Invalid sent export binding' }, 409);
    const assessment = await loadRow('mmm_assessments', { id: assessmentId, organisation_id: CALLBACK_ORG });
    if (assessment.organisation_id !== CALLBACK_ORG || uuid(assessment.framework_id) !== frameworkId) {
      return jsonResponse({ error: 'Assessment scope mismatch' }, 403);
    }
    const framework = await loadRow('mmm_frameworks', { id: frameworkId, organisation_id: CALLBACK_ORG });
    if (framework.organisation_id !== CALLBACK_ORG) return jsonResponse({ error: 'Framework scope mismatch' }, 403);
    const criterion = await loadRow('mmm_criteria', { id: criterionId });
    const mpsId = uuid(criterion.mps_id);
    if (!mpsId) return jsonResponse({ error: 'Invalid criterion binding' }, 403);
    const mps = await loadRow('mmm_maturity_process_steps', { id: mpsId });
    const domainId = uuid(mps.domain_id);
    if (!domainId) return jsonResponse({ error: 'Invalid criterion binding' }, 403);
    const domain = await loadRow('mmm_domains', { id: domainId });
    if (uuid(domain.framework_id) !== frameworkId) return jsonResponse({ error: 'Criterion framework mismatch' }, 403);

    // Credentials, tenant and sent-export bindings are checked before any write.
    const returnedAt = new Date().toISOString();
    const { data: evidenceRecord, error: evErr, status: evidenceStatus } = await supabase.from('mmm_evidence').insert({
      assessment_id: assessmentId, criterion_id: criterionId, type: 'INTEGRATION',
      content: body.notes ?? 'PIT implementation evidence return',
      status: body.implementation_status === 'COMPLETE' ? 'ACCEPTED' : 'PENDING',
      organisation_id: CALLBACK_ORG, source: 'PIT_RETURN', pit_export_id: exportId,
      pit_task_id: evidenceRef, returned_at: returnedAt,
    }).select('id').single();
    // NBR-002: explicit RLS/HTTP 403 remains 403; diagnostics are never returned.
    if (evErr) return jsonResponse({ error: evErr.code === '42501' || evidenceStatus === 403 ? 'Insufficient access' : 'Failed to create evidence record' }, evErr.code === '42501' || evidenceStatus === 403 ? 403 : 500);
    if (!evidenceRecord?.id) return jsonResponse({ error: 'Failed to create evidence record' }, 500);
    // Proposal only: this callback never changes live scores.
    const { error: proposalError } = await supabase.from('mmm_score_proposals').insert({
      assessment_id: assessmentId, criterion_id: criterionId, evidence_id: evidenceRecord.id,
      proposed_score: body.implementation_status === 'COMPLETE' ? 5 : 3,
      confidence: body.implementation_status === 'COMPLETE' ? 0.9 : 0.6,
      rationale: `PIT evidence return — implementation_status: ${body.implementation_status}`,
      status: 'PROPOSED', evaluated_at: returnedAt,
    });
    if (proposalError) console.warn('[mmm-pit-evidence-return] score proposal was not recorded');
    const { error: auditError } = await supabase.from('mmm_audit_logs').insert({
      action_type: 'PIT_EVIDENCE_RETURN', actor_type: 'SERVICE', target_entity_type: 'EVIDENCE',
      target_entity_id: evidenceRecord.id, organisation_id: CALLBACK_ORG,
      metadata: { pit_export_id: exportId, criterion_id: criterionId, implementation_status: body.implementation_status, returned_at: returnedAt },
    });
    if (auditError) return jsonResponse({ error: 'Evidence received but callback audit failed' }, 500);
    return jsonResponse({ received: true, evidence_count: 1, evidence_id: evidenceRecord.id,
      pit_task_id: evidenceRef, returned_at: returnedAt, criterion_id: criterionId }, 201);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('[mmm-pit-evidence-return] callback failed');
    return jsonResponse({ error: 'Callback processing failed' }, 500);
  }
});
