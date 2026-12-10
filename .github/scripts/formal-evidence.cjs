'use strict';
// Protected-base verifier. Candidate text is never authority and never imported.
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { TextDecoder } = require('node:util');
const { validateIdentity, safePath } = require('./prepare-formal-gate-data.cjs');
const POLICY_PATH = '.github/formal-evidence-policy.json';
const CANON_PATH = 'governance/CANON_INVENTORY.json';
const ROLES = new Set(['gate', 'stop-and-fix', 'cs2', 'actor', 'iaa', 'self-modification']);
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function positive(value) { return Number.isSafeInteger(value) && value > 0; }
function parseJson(bytes) {
  if (Buffer.byteLength(bytes) > 1024 * 1024) throw new Error('Evidence document too large');
  return JSON.parse(typeof bytes === 'string' ? bytes : new TextDecoder('utf8', { fatal: true }).decode(bytes));
}
function blob(root, commit, file) {
  safePath(file);
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid evidence commit');
  const row = execFileSync('git', ['ls-tree', commit, '--', file], { cwd: root, encoding: 'utf8', maxBuffer: 4096 });
  if (!/^100(?:644|755) blob [a-f0-9]{40}\t/.test(row) || row.trimEnd().split('\t')[1] !== file) throw new Error('Missing or nonregular evidence blob');
  return execFileSync('git', ['cat-file', 'blob', `${commit}:${file}`], { cwd: root, maxBuffer: 1024 * 1024 });
}
function validatePolicy(policy, identity) {
  if (!object(policy) || policy.schema_version !== 1 || policy.repository !== identity.repository || !positive(policy.repository_id) || !positive(policy.cs2_user_id)) throw new Error('Invalid authority policy');
  for (const field of ['codexadvisor_user_ids', 'iaa_user_ids']) {
    if (!Array.isArray(policy[field]) || policy[field].length > 50 || policy[field].some(id => !positive(id)) || new Set(policy[field]).size !== policy[field].length) throw new Error('Invalid issuer configuration');
  }
  if (policy.iaa_user_ids.some(id => id === policy.cs2_user_id || policy.codexadvisor_user_ids.includes(id))) throw new Error('IAA identity is not independent');
  if (!Number.isSafeInteger(policy.maximum_review_age_seconds) || policy.maximum_review_age_seconds < 1 || policy.maximum_review_age_seconds > 86400) throw new Error('Invalid attestation lifetime');
  if (typeof policy.allow_cs2_direct_agent_contract_action !== 'boolean') throw new Error('Invalid direct-action policy');
}
function checkEnvelope(value, identity, canonHash) {
  if (!object(value) || value.schema !== 'apgi-formal-evidence-v1' || value.repository !== identity.repository || value.pr_number !== Number(identity.prNumber) || value.head_sha !== identity.headSha || value.base_sha !== identity.baseSha || value.canon_sha256 !== canonHash) throw new Error('Unbound or stale attestation');
}
function reviewEnvelope(review, identity, canonHash, policy, now) {
  if (!object(review) || !positive(review.id) || !positive(review.user?.id) || review.state !== 'APPROVED' || review.commit_id !== identity.headSha) throw new Error('Review is not an exact-head approval');
  const value = parseJson(review.body);
  checkEnvelope(value, identity, canonHash);
  const submitted = Date.parse(review.submitted_at);
  const expires = Date.parse(value.expires_at);
  if (!Number.isFinite(submitted) || !Number.isFinite(expires) || submitted > now || expires <= now || expires > submitted + policy.maximum_review_age_seconds * 1000 || now - submitted > policy.maximum_review_age_seconds * 1000) throw new Error('Expired or invalid review lifetime');
  if (value.conclusion !== 'ASSURANCE-TOKEN' || !Array.isArray(value.roles) || !value.roles.length || value.roles.length > 4 || new Set(value.roles).size !== value.roles.length || value.roles.some(role => !ROLES.has(role) || ['actor', 'self-modification'].includes(role))) throw new Error('No authenticated assurance conclusion');
  return value;
}
function latestReviews(reviews) {
  if (!Array.isArray(reviews) || reviews.length > 1000) throw new Error('Review enumeration limit');
  const latest = new Map(); const seen = new Set();
  for (const review of reviews) {
    if (!positive(review.id) || !positive(review.user?.id) || review.state === 'PENDING') throw new Error('Invalid submitted-review metadata');
    if (seen.has(review.id)) throw new Error('Duplicate review in enumeration');
    seen.add(review.id);
    const submitted = Date.parse(review.submitted_at);
    if (!Number.isFinite(submitted) || typeof review.submitted_at !== 'string' || new Date(submitted).toISOString().replace('.000Z', 'Z') !== review.submitted_at) throw new Error('Invalid submitted-review chronology');
    const previous = latest.get(review.user.id);
    // Review IDs are allocated when a pending review is CREATED, not submitted.
    // Submission time is the server-authenticated ordering; equal-time records
    // are ambiguous at GitHub's timestamp precision and cannot select authority.
    if (previous && submitted === Date.parse(previous.submitted_at)) throw new Error('Ambiguous submitted-review chronology');
    if (!previous || submitted > Date.parse(previous.submitted_at)) latest.set(review.user.id, review);
  }
  return [...latest.values()];
}
function verify({ role, identity, policy, pr, reviews, canonHash, readBlob, issue, commits, changedAgentFiles, now = Date.now() }) {
  validateIdentity(identity); validatePolicy(policy, identity);
  if (!ROLES.has(role)) throw new Error('Unknown evidence role');
  if (!object(pr) || !positive(pr.user?.id) || pr.state !== 'open' || pr.number !== Number(identity.prNumber) || pr.base?.repo?.id !== policy.repository_id || pr.base?.repo?.full_name !== identity.repository || pr.head?.sha !== identity.headSha || pr.base?.sha !== identity.baseSha || pr.base?.ref !== identity.baseRef) throw new Error('Current PR identity changed');
  if (!/^[a-f0-9]{64}$/.test(canonHash)) throw new Error('Missing canonical policy binding');
  // A candidate cannot delete its inventory and fall back to protected policy.
  // Candidate JSON is syntax/data only; it never selects trusted issuer policy.
  const candidateCanon = parseJson(readBlob(identity.headSha, CANON_PATH));
  if (!object(candidateCanon) || !Array.isArray(candidateCanon.canons) || !candidateCanon.canons.length) throw new Error('Candidate canonical inventory absent or degraded');
  const directOwner = policy.allow_cs2_direct_agent_contract_action && pr.user?.id === policy.cs2_user_id;
  if (directOwner && ['cs2', 'iaa'].includes(role)) return { role, accepted: true, basis: 'canon-cs2-direct-action', headSha: identity.headSha, baseSha: identity.baseSha };
  if (role === 'actor' || role === 'self-modification') {
    if (!Array.isArray(changedAgentFiles) || changedAgentFiles.some(file => !object(file) || typeof file.path !== 'string' || !/^\.github\/agents\/[^/]+\.md$/.test(file.path) || !/^[a-f0-9]{64}$/.test(file.sha256))) throw new Error('Missing exact contract diff');
    if (role === 'self-modification' && changedAgentFiles.length === 0) return { role, accepted: true, basis: 'no-contract-changes', headSha: identity.headSha, baseSha: identity.baseSha };
    const allowed = directOwner ? [policy.cs2_user_id] : policy.codexadvisor_user_ids;
    if (!allowed.includes(pr.user.id)) throw new Error('Authenticated PR creator has no actor authority');
    if (!directOwner && changedAgentFiles.some(file => file.path.toLowerCase() === '.github/agents/codexadvisor-agent.md')) throw new Error('CodexAdvisor cannot modify its own contract');
    return { role, accepted: true, basis: 'server-authenticated-pr-creator', headSha: identity.headSha, baseSha: identity.baseSha };
  }
  const allowed = role === 'cs2' ? [policy.cs2_user_id] : policy.iaa_user_ids;
  if (!allowed.length) throw new Error('No independently approved issuer configured for this role');
  if (role !== 'cs2' && (!Array.isArray(commits) || commits.length !== pr.commits || !commits.length || commits.length > 250 || commits.some(commit => !positive(commit.author?.id)))) throw new Error('Independent assurance requires complete authenticated actor enumeration');
  let accepted;
  for (const review of latestReviews(reviews)) {
    if (!allowed.includes(review.user.id)) continue;
    // A later rejection, dismissal, comment or stale review never resurrects an
    // older approval by this issuer, nor permits a different issuer to hide it.
    const value = reviewEnvelope(review, identity, canonHash, policy, now);
    if (!value.roles.includes(role)) continue;
    if (role !== 'cs2' && (review.user.id === pr.user?.id || commits.some(commit => commit.author.id === review.user.id))) throw new Error('Self-assurance is forbidden');
    if (typeof value.evidence_path !== 'string' || !/^\.agent-admin\/(?:assurance|prehandover|evidence)\/.+\.(?:md|json)$/.test(value.evidence_path)) throw new Error('Invalid assurance artifact path');
    safePath(value.evidence_path);
    if (!/^[a-f0-9]{64}$/.test(value.evidence_sha256) || sha(readBlob(identity.headSha, value.evidence_path)) !== value.evidence_sha256) throw new Error('Evidence absent, deleted or digest mismatch');
    if (['gate', 'stop-and-fix'].includes(role) && (!object(value.checks) || value.checks.prehandover !== true || value.checks.stop_and_fix !== true || value.checks.governance_alignment !== true)) throw new Error('Required assurance findings are absent');
    if (role === 'cs2') {
      if (!positive(value.layer_down_issue) || !policy.codexadvisor_user_ids.includes(value.authorized_actor_id) || value.authorized_actor_id !== pr.user.id || !object(issue) || issue.number !== value.layer_down_issue || issue.user?.id !== policy.cs2_user_id || issue.pull_request) throw new Error('No genuine CS2 layer-down issue for this authenticated actor');
      if (sha(Buffer.from(issue.body, 'utf8')) !== value.layer_down_issue_sha256) throw new Error('Layer-down supporting record differs from the review-bound snapshot');
      const authorization = parseJson(issue.body);
      checkEnvelope(authorization, identity, canonHash);
      if (authorization.role !== 'layer-down' || authorization.authorized_actor_id !== value.authorized_actor_id || authorization.policy !== 'AGENT_CONTRACT_FILE_PROTECTION_POLICY.md') throw new Error('Layer-down scope is not authorized');
      if (!Array.isArray(changedAgentFiles) || !changedAgentFiles.length || JSON.stringify(authorization.files) !== JSON.stringify(changedAgentFiles) || JSON.stringify(value.authorized_files) !== JSON.stringify(changedAgentFiles)) throw new Error('Layer-down authorized files do not match the exact contract diff');
    }
    accepted = { role, accepted: true, reviewId: review.id, issuerId: review.user.id, headSha: identity.headSha, baseSha: identity.baseSha, canonHash };
  }
  if (!accepted) throw new Error('No current authenticated assurance review');
  return accepted;
}
let serverNow;
async function api(pathname, token) {
  const response = await fetch(`https://api.github.com${pathname}`, { redirect: 'error', signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
  if (!response.ok || Number(response.headers.get('content-length') || 0) > 8 * 1024 * 1024) throw new Error('Evidence API failed');
  const date = Date.parse(response.headers.get('date'));
  if (!Number.isFinite(date)) throw new Error('Evidence API server time absent');
  serverNow = date;
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > 8 * 1024 * 1024) throw new Error('Evidence API size limit');
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(Buffer.concat(chunks)));
}
async function pages(pathname, token, maxPages) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const items = await api(`${pathname}?per_page=100&page=${page}`, token);
    if (!Array.isArray(items)) throw new Error('Invalid evidence enumeration');
    all.push(...items);
    if (items.length < 100) return all;
  }
  throw new Error('Evidence pagination incomplete');
}
async function main() {
  if (process.argv.length !== 4 || process.argv[2] !== '--role' || !ROLES.has(process.argv[3])) throw new Error('Invalid evidence invocation');
  const event = parseJson(fs.readFileSync(process.env.GITHUB_EVENT_PATH));
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request_target') throw new Error('Authority requires a real target PR event');
  const identity = { repository: process.env.GITHUB_REPOSITORY, prNumber: event.pull_request?.number, headSha: event.pull_request?.head?.sha, baseSha: event.pull_request?.base?.sha, baseRef: event.pull_request?.base?.ref };
  validateIdentity(identity);
  const root = process.cwd();
  const policy = parseJson(blob(root, identity.baseSha, POLICY_PATH));
  validatePolicy(policy, identity);
  const canonHash = sha(blob(root, identity.baseSha, CANON_PATH));
  const token = process.env.FORMAL_GATE_READ_TOKEN;
  delete process.env.FORMAL_GATE_READ_TOKEN;
  if (!token) throw new Error('Read-only evidence credential absent');
  const prefix = `/repos/${identity.repository}/pulls/${identity.prNumber}`;
  const pr = await api(prefix, token);
  const role = process.argv[3];
  const reviews = await pages(`${prefix}/reviews`, token, 11);
  let issue;
  if (role === 'cs2' && pr.user?.id !== policy.cs2_user_id) {
    for (const review of latestReviews(reviews)) {
      if (review.user.id !== policy.cs2_user_id) continue;
      const value = reviewEnvelope(review, identity, canonHash, policy, serverNow);
      if (value.roles.includes('cs2') && positive(value.layer_down_issue)) issue = await api(`/repos/${identity.repository}/issues/${value.layer_down_issue}`, token);
    }
  }
  const commits = !['cs2', 'actor'].includes(role) ? await pages(`${prefix}/commits`, token, 3) : undefined;
  const changedAgentFiles = execFileSync('git', ['diff', '--name-only', identity.baseSha, identity.headSha, '--', '.github/agents/'], { cwd: root, encoding: 'utf8', maxBuffer: 1024 * 1024 }).trim().split('\n').filter(Boolean).sort().map(file => {
    safePath(file);
    let bytes; try { bytes = blob(root, identity.headSha, file); } catch { throw new Error('Deleted contract requires a separately governed retirement path'); }
    return { path: file, sha256: sha(bytes) };
  });
  const result = verify({ role, identity, policy, pr, reviews, canonHash, readBlob: (commit, file) => blob(root, commit, file), issue, commits, changedAgentFiles, now: serverNow });
  // The identity refresh closes races during evidence enumeration; the broker also
  // refreshes immediately before publishing any authoritative result.
  const refreshed = await api(prefix, token);
  if (refreshed.state !== 'open' || refreshed.head?.sha !== identity.headSha || refreshed.base?.sha !== identity.baseSha || refreshed.user?.id !== pr.user.id) throw new Error('PR changed while validating evidence');
  console.log(JSON.stringify(result));
}
if (require.main === module) main().catch(() => { console.error('::error::Authenticated current-head formal evidence is absent, invalid or stale.'); process.exitCode = 1; });
module.exports = { verify, reviewEnvelope, latestReviews, validatePolicy, checkEnvelope, blob, sha };
