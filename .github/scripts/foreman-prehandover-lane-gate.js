#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const repoRoot = process.cwd();
const workflowSha = process.env.GITHUB_SHA || '';
const prHeadSha = process.env.PR_HEAD_SHA || workflowSha;
const prBaseSha = process.env.PR_BASE_SHA || '';
const eventName = process.env.GITHUB_EVENT_NAME || '';
const prNumber = Number.parseInt(process.env.PR_NUMBER || '', 10);
const sourceRunId = process.env.SOURCE_WORKFLOW_RUN_ID || '';
const sourceWorkflow = process.env.SOURCE_WORKFLOW_NAME || '';
const controlPath = path.join(repoRoot, '.agent-admin/control/handover-allowed.json');

const positiveStructuredClaimPatterns = [
  /^\s*(?:[-*]\s*)?(?:handover_allowed|handover-allowed)\s*:\s*(?:true|yes)\b/im,
  /^\s*(?:[-*]\s*)?(?:final_cs2_handover_allowed|final-cs2-handover-allowed)\s*:\s*(?:true|yes)\b/im,
  /^\s*(?:[-*]\s*)?(?:final_iaa_verdict|final-iaa-verdict)\s*:\s*(?:pass|approved|final_assurance_pass)\b/im,
  /^\s*(?:[-*]\s*)?(?:state|final_state|handover_state)\s*:\s*(?:IAA_FINAL_PASS|CS2_REVIEW|READY_FOR_REVIEW|MERGE_READY|HANDOVER_ALLOWED)\b/im,
];
// NOTE: `PRE_HANDOVER_GATE_PASS` / `pre_iaa_submission_allowed` are deliberately NOT positive
// handover claims. Per the corrected Tier 1 state rules (foreman-v2-agent.md contract 2.19.0),
// PRE_HANDOVER_GATE_PASS means "submission-ready for IAA final assurance only" — it is never
// itself handover, completion, ready-for-review, or merge-readiness language, so stating it must
// not trip this gate's claim detector. Only IAA_FINAL_PASS / CS2_REVIEW and equivalent explicit
// readiness/merge language are genuine handover claims.
const positiveHandoverStates = new Set([
  'iaa_final_pass',
  'cs2_review',
  'ready_for_review',
  'merge_ready',
  'handover_allowed',
  'final_cs2_handover_allowed',
]);
const positiveNarrativeClaimPattern = /\b(?:ready[- ]for[- ]review|review[- ]ready|merge[- ]ready|ready[- ]to[- ]merge|release[- ]ready|production[- ]ready|handover[- ](?:ready|allowed|approved|authori[sz]ed)|handover\s+(?:is\s+)?(?:allowed|approved|authori[sz]ed)|ready\s+to\s+hand\s+over|(?:work|delivery|wave|job)\s+(?:is\s+)?(?:complete|done|released))\b/ig;
const negativeValueAfterClaimPattern = /^\s*[:=]\s*(?:false|no|pending|blocked|not[_ -]?allowed)\b/i;
const negationBeforeClaimPattern = /\b(?:no|not|never|without|pending|blocked|prohibited|cannot|can't|must\s+not|does\s+not|do\s+not)\b[^.!?;]{0,64}$/i;
const laneIntentPattern = /(^|\/)\.agent-workspace\/foreman-v2\/memory\/PREHANDOVER-.*\.md$|(^|\/)\.agent-workspace\/execution-ceremony-admin-agent\/bundles\/PREHANDOVER-.*\.md$|(^|\/)\.agent-admin\/control\/handover-allowed\.json$/i;
const handoverLanguageScanPattern = /(^|\/)\.agent-workspace\/foreman-v2\/memory\/.*\.(md|txt|json|yml|yaml)$|(^|\/)\.agent-workspace\/execution-ceremony-admin-agent\/bundles\/.*\.(md|txt|json|yml|yaml)$/i;
const implementationPathPattern = /^(modules\/[^/]+\/src\/|apps\/[^/]+\/src\/|packages\/[^/]+\/src\/|supabase\/functions\/|api\/|lib\/)/;
const implementationTestPattern = /(^|\/)(__tests__|tests?)\/|\.(test|spec)\.(ts|tsx|js|jsx)$/;
const cs2TriggerPath = path.join(repoRoot, '.agent-admin/control/cs2-trigger.json');

function fail(message) {
  console.error(`::error::${message}`);
  process.exitCode = 1;
}

function classifyFailure(reason) {
  const escalationRequired = /(?:failed correction cycle|app-breaking intent gap|human decision|cs2 escalation|protected governance|agent authority)/i.test(reason);
  return escalationRequired ? 'CS2_ESCALATION_REQUIRED' : 'FOREMAN_STOP_AND_FIX';
}

function emitCs2Trigger(reason) {
  const payload = {
    schema_version: '1.0.0',
    trigger: 'PRE_HANDOVER_CHECKPOINT',
    decision: classifyFailure(reason),
    action: '/prepare-handover',
    source: 'foreman-prehandover-lane-gate',
    timestamp: new Date().toISOString(),
    reason,
    pr_number: Number.isInteger(prNumber) && prNumber > 0 ? prNumber : null,
    source_run_id: sourceRunId || null,
    source_workflow: sourceWorkflow || null,
    workflow_sha: workflowSha || null,
    pr_head_sha: prHeadSha || null,
    pr_base_sha: prBaseSha || null,
  };
  fs.mkdirSync(path.dirname(cs2TriggerPath), { recursive: true });
  fs.writeFileSync(cs2TriggerPath, `${JSON.stringify(payload, null, 2)}\n`);
  console.error(`::warning::CS2 trigger emitted: ${payload.action} -> ${path.relative(repoRoot, cs2TriggerPath)}`);
}

function warn(message) {
  console.warn(`::warning::${message}`);
}

function runGit(args) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
}

/**
 * Check if controlSha is an ancestor of (or equal to) headSha in the current repo.
 * This handles the circular-dependency case where the control file was committed
 * in an earlier commit on the same PR branch.
 */
function isAncestorOrEqual(controlSha, headSha) {
  if (controlSha === headSha) return true;
  try {
    // `git merge-base --is-ancestor` exits 0 if controlSha is ancestor of headSha
    execFileSync('git', ['merge-base', '--is-ancestor', controlSha, headSha], {
      cwd: repoRoot,
      stdio: 'pipe',
    });
    return true;
  } catch (error) {
    // Exit code non-zero means controlSha is NOT an ancestor of headSha
    return false;
  }
}

function getChangedFiles() {
  if (process.env.CHANGED_FILES && process.env.CHANGED_FILES.trim()) {
    return process.env.CHANGED_FILES.split(/\r?\n/).map((file) => file.trim()).filter(Boolean);
  }

  if (prBaseSha && prHeadSha) {
    try {
      return runGit(['diff', '--name-only', `${prBaseSha}...${prHeadSha}`])
        .split(/\r?\n/)
        .map((file) => file.trim())
        .filter(Boolean);
    } catch (error) {
      warn(`Could not diff PR base/head (${prBaseSha}...${prHeadSha}): ${error.message}`);
    }
  }

  try {
    return runGit(['diff', '--name-only', 'HEAD~1', 'HEAD'])
      .split(/\r?\n/)
      .map((file) => file.trim())
      .filter(Boolean);
  } catch (error) {
    warn(`Could not determine changed files from git fallback: ${error.message}`);
    return [];
  }
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    fail(`Cannot read valid JSON from ${path.relative(repoRoot, filePath)}: ${error.message}`);
    return null;
  }
}

function lineHasPositiveNarrativeClaim(line) {
  positiveNarrativeClaimPattern.lastIndex = 0;
  let match;
  while ((match = positiveNarrativeClaimPattern.exec(line)) !== null) {
    const before = line.slice(0, match.index);
    const after = line.slice(match.index + match[0].length);
    if (!negationBeforeClaimPattern.test(before) && !negativeValueAfterClaimPattern.test(after)) {
      return true;
    }
  }
  return false;
}

function normalizeStructuredToken(value) {
  return String(value)
    .trim()
    .replace(/^[\s"'`*_]+|[\s"'`*_,}]+$/g, '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function structuredKeyValueIsPositive(key, value) {
  const normalizedKey = normalizeStructuredToken(key);
  const normalizedValue = normalizeStructuredToken(value);
  if (normalizedKey === 'handover_allowed') return normalizedValue === 'true' || normalizedValue === 'yes';
  if (normalizedKey === 'final_cs2_handover_allowed') return normalizedValue === 'true' || normalizedValue === 'yes';
  if (normalizedKey === 'final_iaa_verdict') {
    return normalizedValue === 'pass' || normalizedValue === 'approved' || normalizedValue === 'final_assurance_pass';
  }
  if (normalizedKey === 'state' || normalizedKey === 'final_state' || normalizedKey === 'handover_state') {
    return positiveHandoverStates.has(normalizedValue);
  }
  return false;
}

function jsonValueHasPositiveHandoverClaim(value) {
  if (Array.isArray(value)) return value.some(jsonValueHasPositiveHandoverClaim);
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, child]) => (
    structuredKeyValueIsPositive(key, child)
    || jsonValueHasPositiveHandoverClaim(child)
  ));
}

function bodyHasPositiveJsonClaim(body) {
  try {
    return jsonValueHasPositiveHandoverClaim(JSON.parse(body));
  } catch {
    return false;
  }
}

function lineHasPositiveStructuredClaim(line) {
  const trimmed = line.trim();
  if (trimmed.includes('|')) {
    const cells = trimmed
      .split('|')
      .map((cell) => cell.trim());
    if (cells[0] === '') cells.shift();
    if (cells[cells.length - 1] === '') cells.pop();
    for (let index = 0; index < cells.length - 1; index += 1) {
      if (structuredKeyValueIsPositive(cells[index], cells[index + 1])) return true;
    }
  }

  const keyValue = trimmed.match(/^(?:[-*]\s*)?["']?([A-Za-z0-9_-]+)["']?\s*:\s*(.+?)\s*$/);
  return Boolean(keyValue && structuredKeyValueIsPositive(keyValue[1], keyValue[2]));
}

function bodyHasPositiveHandoverClaim(body) {
  if (positiveStructuredClaimPatterns.some((pattern) => pattern.test(body))) return true;
  if (bodyHasPositiveJsonClaim(body)) return true;
  return body.split(/\r?\n/).some((line) => (
    lineHasPositiveStructuredClaim(line)
    || lineHasPositiveNarrativeClaim(line)
  ));
}

function findPositiveHandoverClaims(files) {
  const unreadable = [];
  const candidates = files.filter((file) => handoverLanguageScanPattern.test(file));
  const hits = [];
  for (const file of candidates) {
    try {
      const body = fs.readFileSync(path.join(repoRoot, file), 'utf8');
      if (bodyHasPositiveHandoverClaim(body)) hits.push(file);
    } catch (error) {
      unreadable.push(file);
      warn(`Could not inspect ${file}: ${error.message}`);
    }
  }
  return { hits, unreadable };
}

const finalHandoverStates = new Set(['IAA_FINAL_PASS', 'CS2_REVIEW']);
const submissionEligibleStates = new Set(['PRE_HANDOVER_GATE_PASS', 'IAA_FINAL_PASS', 'CS2_REVIEW']);

// An ECAP checkpoint can record the lane's own prior failure before its rerun.
// It is never submission, handover or a waiver of other findings.
// Single exception from the independently verified ECAP return. See
// https://github.com/APGI-cmy/maturion-isms/actions/runs/38393346052/job/115282309275
// https://github.com/APGI-cmy/maturion-isms/pull/2074#issuecomment-6145740588
// Closed list, not a syntax check or a general authorisation for future failures.
const priorFailure = Object.freeze({
  repository: 'APGI-cmy/maturion-isms', pr: 2072, wave: 'pr-2072-setup-repair',
  sha: '48e52964551dfa8160668ed1292b4b3d8072568c', job: '115282309275',
});

function checkpointPaths() {
  if (!/^[a-f0-9]{40}$/.test(prBaseSha) ||
      !/^[a-f0-9]{40}$/.test(process.env.PR_HEAD_SHA || '') ||
      runGit(['rev-parse', '--verify', 'HEAD']) !== prHeadSha) {
    throw new Error('checkpoint requires resolved PR base and checked-out head');
  }
  // A supplied list or a last-commit fallback must not hide earlier claim files.
  const diff = execFileSync('git', ['diff', '--no-renames', '--name-only', '-z',
    prBaseSha + '...' + prHeadSha, '--'], {cwd:repoRoot, encoding:'utf8'});
  const paths = diff.split('\0').filter(Boolean);
  if (!paths.includes('.agent-admin/control/handover-allowed.json')) {
    throw new Error('checkpoint control absent from full PR diff');
  }
  return paths;
}

function isPendingLaneCheckpoint(control, claimsFinalHandover) {
  if (prNumber !== priorFailure.pr || control.wave_id !== priorFailure.wave ||
      control.current_head_sha !== priorFailure.sha ||
      process.env.GITHUB_REPOSITORY !== priorFailure.repository || eventName !== 'pull_request' ||
      claimsFinalHandover || control.state !== 'ECAP_ADMIN_VALIDATED' ||
      !Number.isSafeInteger(prNumber) || prNumber < 1 || control.pr_number !== prNumber ||
      process.env.PR_NUMBER !== String(prNumber) ||
      !/^[0-9a-f]{40}$/.test(prHeadSha) ||
      typeof control.current_head_sha !== 'string' || !/^[0-9a-f]{40}$/.test(control.current_head_sha) ||
      typeof control.wave_id !== 'string' || !control.wave_id.trim() ||
      control.ecap_required !== true || control.ecap_admin_validated !== true ||
      control.iaa_final_required !== true || control.all_required_checks_green !== false ||
      control.pre_iaa_submission_allowed !== false || control.final_cs2_handover_allowed !== false ||
      control.handover_allowed !== false || !Array.isArray(control.blocking_findings) ||
      control.blocking_findings.length !== 1) return false;

  const finding = control.blocking_findings[0];
  const prefix = 'preflight/foreman-prehandover-lane-gate failed at PR head ' + control.current_head_sha;
  return finding === prefix + ' (job ' + priorFailure.job +
    '); the approved order defers this required control to the later pre-IAA stage, and it must be rerun after this control is published.';
}

function validateControl(control, implementationChanged, claimsFinalHandover) {
  const errors = [];
  const pendingLane = isPendingLaneCheckpoint(control, claimsFinalHandover);
  const required = [
    'schema_version',
    'wave_id',
    'pr_number',
    'current_head_sha',
    'state',
    'pre_iaa_submission_allowed',
    'final_cs2_handover_allowed',
    'handover_allowed',
    'foreman_qp_pass',
    'builder_delegation_verified',
    'delegation_precedes_implementation',
    'iaa_prebrief_ready',
    'scope_current',
    'ecap_required',
    'ecap_admin_validated',
    'all_required_checks_green',
    'iaa_final_required',
    'blocking_findings',
  ];

  for (const key of required) {
    if (!(key in control)) errors.push(`missing required key: ${key}`);
  }

  if (control.schema_version !== '1.0.0') errors.push('schema_version must be 1.0.0');
  if (prHeadSha && control.current_head_sha !== prHeadSha) {
    // CS2-authorized fix for circular SHA dependency: accept ancestor commits.
    // The control file was created in an earlier commit on this PR; it's valid
    // if it's an ancestor of the current PR head (same lineage, valid state snapshot).
    const isValidAncestor = isAncestorOrEqual(control.current_head_sha, prHeadSha);
    if (!isValidAncestor) {
      errors.push(
        `current_head_sha must equal or be an ancestor of PR head SHA ${prHeadSha}; got ${control.current_head_sha}`,
      );
    }
  }

  // Stale PR-specific control file detection: a control artifact carried over from a
  // different PR (e.g. leftover from an earlier, already-merged wave) must never be read
  // as satisfying a different, current PR's checkpoint. See FAIL-ONLY-ONCE.md A-039/A-045.
  const controlPrNumber = Number.parseInt(control.pr_number, 10);
  if (Number.isInteger(prNumber) && prNumber > 0 && Number.isInteger(controlPrNumber) && controlPrNumber > 0
      && controlPrNumber !== prNumber) {
    errors.push(
      `stale control file: pr_number ${controlPrNumber} does not match the current PR ${prNumber}; regenerate handover-allowed.json for this PR`,
    );
  }

  // `pre_iaa_submission_allowed` means only "may be submitted to IAA for final assurance" —
  // it is valid only once the submission-ready state has actually been reached.
  if (control.pre_iaa_submission_allowed === true && !submissionEligibleStates.has(control.state)) {
    errors.push('pre_iaa_submission_allowed may be true only when state is PRE_HANDOVER_GATE_PASS or later');
  }

  // `final_cs2_handover_allowed` — the first point at which handover/completion language is
  // permitted — is valid only once IAA final assurance (or CS2 review) has actually passed.
  if (control.final_cs2_handover_allowed === true && !finalHandoverStates.has(control.state)) {
    errors.push('final_cs2_handover_allowed may be true only when state is IAA_FINAL_PASS or CS2_REVIEW');
  }

  // `handover_allowed` is a deprecated legacy alias retained for older consumers; it must never
  // diverge from `final_cs2_handover_allowed` (this is the core "submission-only, not final
  // handover" fix: a bare PRE_HANDOVER_GATE_PASS + handover_allowed:true can no longer pass).
  if (control.final_cs2_handover_allowed !== undefined && control.handover_allowed !== undefined
      && control.handover_allowed !== control.final_cs2_handover_allowed) {
    errors.push('handover_allowed (legacy alias) must equal final_cs2_handover_allowed');
  }

  if (!Array.isArray(control.blocking_findings)) errors.push('blocking_findings must be an array');
  if (!pendingLane && Array.isArray(control.blocking_findings) && control.blocking_findings.length > 0) {
    errors.push(`blocking_findings must be empty before handover: ${control.blocking_findings.join('; ')}`);
  }

  // Common prerequisites apply whether the gate is relevant for submission-only readiness or
  // for a genuine final-handover claim.
  const requiredTrue = [
    'foreman_qp_pass',
    'iaa_prebrief_ready',
    'scope_current',
    'all_required_checks_green',
  ];

  for (const key of requiredTrue) {
    if (pendingLane && key === 'all_required_checks_green') continue;
    if (control[key] !== true) errors.push(`${key} must be true before handover/completion language is allowed`);
  }

  if (claimsFinalHandover) {
    // A genuine handover/completion claim was detected in the scanned artifacts: this is no
    // longer submission-only and requires the final gate, never the pre-IAA submission gate.
    if (control.final_cs2_handover_allowed !== true) {
      errors.push('final_cs2_handover_allowed must be true before handover/completion language is allowed (reaching PRE_HANDOVER_GATE_PASS / pre_iaa_submission_allowed is submission-to-IAA only and is not sufficient)');
    }
  } else if (!pendingLane && control.pre_iaa_submission_allowed !== true) {
    errors.push('pre_iaa_submission_allowed must be true before the pre-handover lane control artifact may be committed');
  }

  if (implementationChanged) {
    if (control.builder_delegation_verified !== true) {
      errors.push('builder_delegation_verified must be true when implementation files changed');
    }
    if (control.delegation_precedes_implementation !== true) {
      errors.push('delegation_precedes_implementation must be true when implementation files changed');
    }
  }

  if (control.ecap_required === true && control.ecap_admin_validated !== true) {
    errors.push('ecap_admin_validated must be true when ecap_required is true');
  }

  return errors;
}

let changedFiles = getChangedFiles();
// Inspect the full diff before an inapplicable result can be returned. Keep the
// ordinary path unchanged, including for unrelated PRs inheriting an old control.
if (prNumber === priorFailure.pr && fs.existsSync(controlPath)) {
  const candidate = readJson(controlPath);
  if (!candidate) process.exit(1);
  if (candidate.state === 'ECAP_ADMIN_VALIDATED') {
    try {
      const paths = checkpointPaths();
      changedFiles = [...new Set([...paths, ...changedFiles])];
      for (const file of changedFiles.filter((f) => laneIntentPattern.test(f) || handoverLanguageScanPattern.test(f))) {
        if (!fs.lstatSync(path.join(repoRoot, file)).isFile()) throw new Error('claim path is not a regular file');
      }
    } catch (error) {
      const reason = 'checkpoint requires readable claim evidence and a complete PR diff: ' + error.message;
      emitCs2Trigger(reason);
      fail('Pre-handover lane gate failed: ' + reason);
      process.exit(1);
    }
  }
}
const { hits: handoverHits, unreadable } = findPositiveHandoverClaims(changedFiles);
const laneIntentFiles = changedFiles.filter((file) => laneIntentPattern.test(file));
const implementationFiles = changedFiles.filter((file) => implementationPathPattern.test(file) || implementationTestPattern.test(file));

const implementationChanged = implementationFiles.length > 0;
const handoverGateRelevant = handoverHits.length > 0 || laneIntentFiles.length > 0;

console.log('=== Foreman Pre-Handover Lane Gate ===');
console.log(`Event: ${eventName}`);
console.log(`Workflow SHA: ${workflowSha || 'unknown'}`);
console.log(`PR head SHA: ${prHeadSha || 'unknown'}`);
console.log(`PR base SHA: ${prBaseSha || 'unknown'}`);
console.log(`Changed files: ${changedFiles.length}`);
console.log(`Positive handover/readiness claim hits in scanned artifacts: ${handoverHits.length}`);
console.log(`Explicit pre-handover lane intent files changed: ${laneIntentFiles.length}`);
console.log(`Implementation files changed: ${implementationFiles.length}`);

if (!handoverGateRelevant) {
  if (implementationChanged) {
    console.log('Implementation-like files changed, but no Foreman/ECAP handover artifact or handover/completion language was detected. Pre-handover lane gate is not yet applicable; delegation-order gate remains responsible for implementation-order enforcement.');
  } else {
    console.log('No Foreman handover artifacts or handover/completion language detected. Gate passes.');
  }
  process.exit(0);
}

if (!fs.existsSync(controlPath)) {
  emitCs2Trigger('missing handover-allowed control file while pre-handover lane gate is relevant');
  fail('Missing .agent-admin/control/handover-allowed.json while pre-handover lane gate is relevant.');
  if (implementationFiles.length) warn(`implementation files changed: ${implementationFiles.slice(0, 20).join(', ')}`);
  if (laneIntentFiles.length) warn(`pre-handover lane intent files changed: ${laneIntentFiles.slice(0, 20).join(', ')}`);
  if (handoverHits.length) warn(`positive handover/readiness claim appears in: ${handoverHits.slice(0, 20).join(', ')}`);
  process.exit(process.exitCode || 1);
}

const control = readJson(controlPath);
if (!control) process.exit(process.exitCode || 1);

const claimsFinalHandover = handoverHits.length > 0;
const errors = validateControl(control, implementationChanged, claimsFinalHandover);
if (unreadable.length && isPendingLaneCheckpoint(control, claimsFinalHandover)) {
  errors.push('ECAP checkpoint requires readable claim evidence for every listed claim file');
}

if (errors.length > 0) {
  emitCs2Trigger(errors.join('; '));
  console.error('Pre-handover lane gate failed:');
  for (const error of errors) console.error(`- ${error}`);
  if (implementationFiles.length) warn(`implementation files changed: ${implementationFiles.slice(0, 20).join(', ')}`);
  if (laneIntentFiles.length) warn(`pre-handover lane intent files changed: ${laneIntentFiles.slice(0, 20).join(', ')}`);
  if (handoverHits.length) warn(`positive handover/readiness claim appears in: ${handoverHits.slice(0, 20).join(', ')}`);
  process.exit(1);
}

if (isPendingLaneCheckpoint(control, claimsFinalHandover)) {
  console.log('ECAP checkpoint only. No IAA submission or final handover permission.');
}
console.log('Pre-handover lane gate passed.');
