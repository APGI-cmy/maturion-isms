'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { verify, sha, blob } = require('./formal-evidence.cjs');
const root = path.resolve(__dirname, '../..');
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
const clone = value => JSON.parse(JSON.stringify(value));
const now = Date.parse('2026-12-10T10:00:00Z');
function fixture(role = 'gate') {
  const identity = { repository: 'APGI-cmy/maturion-isms', prNumber: 2090, headSha: 'a'.repeat(40), baseSha: 'b'.repeat(40), baseRef: 'main' };
  const policy = { schema_version: 1, repository: identity.repository, repository_id: 1108482416, cs2_user_id: 253484265, codexadvisor_user_ids: [100], iaa_user_ids: [200], maximum_review_age_seconds: 86400, allow_cs2_direct_agent_contract_action: true };
  const pr = { number: 2090, state: 'open', commits: 1, user: { id: 100 }, head: { sha: identity.headSha }, base: { sha: identity.baseSha, ref: 'main', repo: { id: policy.repository_id, full_name: identity.repository } } };
  const evidence = Buffer.from('Real independently issued assurance record.');
  const canonHash = 'c'.repeat(64);
  const envelope = { schema: 'apgi-formal-evidence-v1', repository: identity.repository, pr_number: 2090, head_sha: identity.headSha, base_sha: identity.baseSha, canon_sha256: canonHash, roles: role === 'cs2' ? ['cs2'] : ['gate', 'stop-and-fix', 'iaa'], conclusion: 'ASSURANCE-TOKEN', expires_at: '2026-12-10T11:00:00Z', evidence_path: '.agent-admin/assurance/iaa-token-session-test.md', evidence_sha256: sha(evidence), checks: { prehandover: true, stop_and_fix: true, governance_alignment: true }, layer_down_issue: 42, authorized_actor_id: 100 };
  const reviews = [{ id: 1, user: { id: role === 'cs2' ? policy.cs2_user_id : 200 }, state: 'APPROVED', commit_id: identity.headSha, submitted_at: '2026-12-10T09:00:00Z', body: JSON.stringify(envelope) }];
  const changedAgentFiles = [{ path: '.github/agents/agent.md', sha256: sha(evidence) }];
  const issue = { number: 42, state: 'open', user: { id: policy.cs2_user_id }, body: JSON.stringify({ ...envelope, role: 'layer-down', policy: 'AGENT_CONTRACT_FILE_PROTECTION_POLICY.md', files: changedAgentFiles }) };
  envelope.authorized_files = changedAgentFiles; envelope.layer_down_issue_sha256 = sha(Buffer.from(issue.body, 'utf8')); reviews[0].body = JSON.stringify(envelope);
  return { role, identity, policy, pr, reviews, canonHash, readBlob: (commit, file) => file === 'governance/CANON_INVENTORY.json' ? Buffer.from('{"canons":[{"path":"governance/canon/example.md"}]}') : evidence, issue, commits: [{ author: { id: 100 }, commit: { verification: { verified: true } } }], changedAgentFiles, now };
}
function mutateEnvelope(input, mutate) { const value = JSON.parse(input.reviews[0].body); mutate(value); input.reviews[0].body = JSON.stringify(value); }
for (const role of ['gate', 'stop-and-fix', 'iaa', 'cs2', 'actor']) test(`accepts authenticated bound ${role} assurance`, () => assert.equal(verify(fixture(role)).accepted, true));
const mutations = {
  'wrong repository': f => { f.pr.base.repo.full_name = 'attacker/repo'; },
  'wrong repository numeric identity': f => { f.pr.base.repo.id++; },
  'closed PR': f => { f.pr.state = 'closed'; },
  'changed head': f => { f.pr.head.sha = 'd'.repeat(40); },
  'changed base': f => { f.pr.base.sha = 'd'.repeat(40); },
  'wrong base branch': f => { f.pr.base.ref = 'release'; },
  'unknown issuer': f => { f.reviews[0].user.id = 999; },
  'empty IAA issuer policy': f => { f.policy.iaa_user_ids = []; },
  'issuer is PR author': f => { f.pr.user.id = 200; },
  'issuer is commit author': f => { f.commits[0].author.id = 200; },
  'issuer is CS2': f => { f.policy.iaa_user_ids = [f.policy.cs2_user_id]; },
  'issuer is authorized producer': f => { f.policy.codexadvisor_user_ids.push(200); },
  'incomplete commit page': f => { f.pr.commits = 2; },
  'unknown authenticated producer': f => { delete f.commits[0].author; },
  'review dismissed': f => { f.reviews[0].state = 'DISMISSED'; },
  'review rejected': f => { f.reviews[0].state = 'CHANGES_REQUESTED'; },
  'review only commented': f => { f.reviews[0].state = 'COMMENTED'; },
  'review wrong commit': f => { f.reviews[0].commit_id = 'd'.repeat(40); },
  'review unsubmitted': f => { f.reviews[0].state = 'PENDING'; },
  'review timestamp absent': f => { delete f.reviews[0].submitted_at; },
  'future review': f => { f.reviews[0].submitted_at = '2026-12-11T09:00:00Z'; },
  'review payload oversized': f => { f.reviews[0].body = ' '.repeat(1024 * 1024 + 1); },
  'review body is prose/keywords': f => { f.reviews[0].body = 'ASSURANCE-TOKEN #42 CS sign-off: approved'; },
  'review envelope wrong PR': f => mutateEnvelope(f, e => { e.pr_number++; }),
  'review envelope wrong head': f => mutateEnvelope(f, e => { e.head_sha = 'd'.repeat(40); }),
  'review envelope wrong base': f => mutateEnvelope(f, e => { e.base_sha = 'd'.repeat(40); }),
  'review envelope wrong canon': f => mutateEnvelope(f, e => { e.canon_sha256 = 'd'.repeat(64); }),
  'review expired': f => mutateEnvelope(f, e => { e.expires_at = '2026-12-10T09:59:59Z'; }),
  'review validity too long': f => mutateEnvelope(f, e => { e.expires_at = '2026-12-12T09:00:00Z'; }),
  'review rejection package': f => mutateEnvelope(f, e => { e.conclusion = 'REJECTION-PACKAGE'; }),
  'review missing role': f => mutateEnvelope(f, e => { e.roles = ['iaa']; }),
  'review missing semantic findings': f => mutateEnvelope(f, e => { delete e.checks.stop_and_fix; }),
  'review false semantic finding': f => mutateEnvelope(f, e => { e.checks.governance_alignment = false; }),
  'review wrong artifact digest': f => mutateEnvelope(f, e => { e.evidence_sha256 = 'd'.repeat(64); }),
  'review artifact traversal': f => mutateEnvelope(f, e => { e.evidence_path = '.agent-admin/assurance/../evil.md'; }),
  'review artifact not candidate evidence': f => mutateEnvelope(f, e => { e.evidence_path = 'README.md'; }),
  'deleted artifact never falls back': f => { f.readBlob = () => { throw new Error('deleted from current head'); }; }
};
for (const [name, mutate] of Object.entries(mutations)) test(`rejects ${name}`, () => { const f = fixture(); mutate(f); assert.throws(() => verify(f)); });
test('candidate cannot delete or degrade canonical inventory and inherit a base-only pass', () => {
  for (const bytes of [Buffer.from('{}'), Buffer.from('{"canons":[]}'), Buffer.from('not JSON')]) { const f = fixture(); const original = f.readBlob; f.readBlob = (commit, file) => file === 'governance/CANON_INVENTORY.json' ? bytes : original(commit, file); assert.throws(() => verify(f)); }
});
for (const state of ['DISMISSED', 'CHANGES_REQUESTED', 'COMMENTED']) test(`later ${state} supersedes old success regardless of API ordering`, () => {
  const f = fixture(); const replacement = clone(f.reviews[0]); replacement.id = 2; replacement.submitted_at = '2026-12-10T09:30:00Z'; replacement.state = state; replacement.body = '';
  f.reviews.unshift(replacement); assert.throws(() => verify(f));
});
for (const state of ['DISMISSED', 'CHANGES_REQUESTED', 'COMMENTED']) test(`a pending review created earlier but submitted later as ${state} invalidates a higher-ID approval`, () => {
  const f = fixture(); f.reviews[0].id = 20;
  const replacement = clone(f.reviews[0]); replacement.id = 10; replacement.submitted_at = '2026-12-10T09:30:00Z'; replacement.state = state; replacement.body = '';
  f.reviews.push(replacement); assert.throws(() => verify(f));
});
test('submitted chronology accepts the later approval even if it has a lower creation ID', () => {
  const f = fixture(); f.reviews[0].id = 10; f.reviews[0].submitted_at = '2026-12-10T09:30:00Z';
  const earlier = clone(f.reviews[0]); earlier.id = 20; earlier.submitted_at = '2026-12-10T09:00:00Z'; earlier.state = 'CHANGES_REQUESTED'; earlier.body = '';
  f.reviews.push(earlier); assert.equal(verify(f).accepted, true);
});
test('equal submission timestamps and invalid chronology never use review IDs as authority tie-breakers', () => {
  for (const submitted of ['2026-12-10T09:00:00Z', 'invalid', undefined, '2026-02-31T09:00:00Z']) {
    const f = fixture(); const replacement = clone(f.reviews[0]); replacement.id = 2; replacement.submitted_at = submitted; f.reviews.push(replacement); assert.throws(() => verify(f));
  }
});
test('duplicate review records fail rather than trusting an inconsistent paginated snapshot', () => {
  const f = fixture(); f.reviews.push(clone(f.reviews[0])); assert.throws(() => verify(f));
});
test('another approved issuer cannot hide a trusted issuer rejection', () => {
  const f = fixture(); f.policy.iaa_user_ids.push(300); const rejection = clone(f.reviews[0]); rejection.id = 2; rejection.user.id = 300; rejection.state = 'CHANGES_REQUESTED'; f.reviews.push(rejection); assert.throws(() => verify(f));
});
test('CS2 direct action exemption does not waive general gate or stop-and-fix assurance', () => {
  for (const role of ['gate', 'stop-and-fix']) { const f = fixture(role); f.pr.user.id = f.policy.cs2_user_id; f.reviews = []; assert.throws(() => verify(f)); }
});
test('direct CS2 audit action is exempt from conditional IAA per existing canon', () => {
  for (const role of ['cs2', 'iaa']) { const f = fixture(role); f.pr.user.id = f.policy.cs2_user_id; f.reviews = []; assert.equal(verify(f).basis, 'canon-cs2-direct-action'); }
});
test('actor identity uses authenticated PR creator, not spoofable signed commit author metadata', () => {
  const f = fixture('actor'); f.pr.user.id = 999; f.commits[0].author.id = f.policy.cs2_user_id; assert.throws(() => verify(f));
});

for (const role of ['actor', 'self-modification']) test(`${role} rejects authenticated CodexAdvisor changing its own contract despite neutral Git authors`, () => {
  const f = fixture(role); f.changedAgentFiles[0].path = '.github/agents/CodexAdvisor-agent.md'; f.commits[0] = { author: { id: 999 }, commit: { author: { name: 'Neutral name' } } }; assert.throws(() => verify(f), /own contract/);
});
test('mechanical self-modification check uses authenticated creator and does not require reviews for a genuine no-contract diff', () => {
  const f = fixture('self-modification'); f.pr.user.id = 999; f.changedAgentFiles = []; f.reviews = []; assert.equal(verify(f).basis, 'no-contract-changes');
});
test('CS2 direct action may edit the CodexAdvisor contract under the existing canon', () => {
  const f = fixture('actor'); f.pr.user.id = f.policy.cs2_user_id; f.changedAgentFiles[0].path = '.github/agents/CodexAdvisor-agent.md'; assert.equal(verify(f).accepted, true);
});
test('authorized PR creator remains the actor regardless of arbitrary commit author strings', () => {
  const f = fixture('actor'); f.commits[0] = { author: null, commit: { author: { name: 'Untrusted data' } } }; assert.equal(verify(f).basis, 'server-authenticated-pr-creator');
});
for (const [name, mutate] of Object.entries({
  'arbitrary issue': f => { f.issue.number++; },
  'nonowner issue': f => { f.issue.user.id = 999; },
  'PR masquerading as issue': f => { f.issue.pull_request = {}; },
  'narrative issue': f => { f.issue.body = '#42 permission granted'; },
  'unbound issue': f => { const value = JSON.parse(f.issue.body); value.head_sha = 'd'.repeat(40); f.issue.body = JSON.stringify(value); },
  'wrong authorized files': f => { const value = JSON.parse(f.issue.body); value.files = []; f.issue.body = JSON.stringify(value); }
})) test(`CS2 check rejects ${name}`, () => { const f = fixture('cs2'); mutate(f); assert.throws(() => verify(f)); });
test('CS2 grant for one permitted actor does not authorize another permitted PR creator', () => {
  const f = fixture('cs2'); f.policy.codexadvisor_user_ids.push(101); f.pr.user.id = 101;
  assert.throws(() => verify(f));
  assert.equal(verify({ ...f, role: 'actor' }).accepted, true, 'a separate actor allowlist pass cannot repair the mismatched grant');
});
function workflow(name) { return fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8'); }
test('closing the supporting issue does not revoke a still-valid exact-head CS2 native review', () => { const f = fixture('cs2'); f.issue.state = 'closed'; assert.equal(verify(f).accepted, true); });
test('formal workflows have no label, branch, narrative or legacy-token skip mechanisms', () => {
  for (const name of ['merge-gate-interface.yml', 'agent-contract-audit.yml', 'agent-contract-format-gate.yml']) assert.doesNotMatch(workflow(name), /check_governance|is_governance_auto|skip_execution|CS sign-off: approved|TOKEN_FOUND|governance-alignment-auto/);
  const merge = workflow('merge-gate-interface.yml'); assert.match(merge, /formal-g1n-source\.cjs --role gate/); assert.match(merge, /formal-g1n-source\.cjs --role stop-and-fix/);
  assert.doesNotMatch(merge, /if: needs\.classify-pr\.outputs\.pr_type/);
});
test('narrative helper cannot skip execution even when supplied forged PREHANDOVER prose', () => {
  const result = spawnSync(bash, [path.join(root, '.github/scripts/check-evidence.sh'), 'Scope-to-Diff', 'ASSURANCE-TOKEN'], { encoding: 'utf8', cwd: root });
  assert.equal(result.status, 0, result.stderr); assert.match(result.stdout, /skip_execution=false/); assert.doesNotMatch(result.stdout, /skip_execution=true/);
});
test('a missing explicit scope diff never falls back to an older local declaration', () => {
  const result = spawnSync(bash, [path.join(root, '.github/scripts/validate-scope-to-diff.sh')], { cwd: root, encoding: 'utf8', env: { ...process.env, SCOPE_DIFF_FILES_PATH: '/nonexistent-formal-diff.json' } });
  assert.notEqual(result.status, 0);
});
test('invalid tracker Git identity cannot be converted into no-IBWR success', () => {
  const result = spawnSync(bash, [path.join(root, '.github/scripts/validate-tracker-update.sh')], { cwd: root, encoding: 'utf8', env: { ...process.env, GATE_PR_BASE_SHA: '0'.repeat(40), GATE_PR_HEAD_SHA: 'HEAD' } }); assert.notEqual(result.status, 0);
});
test('exact Git blobs are used and a symlink artifact is never accepted', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isms-evidence-'));
  const git = args => { const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' }); assert.equal(result.status, 0, result.stderr); return result.stdout.trim(); };
  try {
    git(['init', '-q']); git(['config', 'core.autocrlf', 'false']); fs.writeFileSync(path.join(dir, 'evidence.md'), 'real\n'); git(['add', 'evidence.md']);
    const targetHash = git(['hash-object', 'evidence.md']); git(['update-index', '--add', '--cacheinfo', `120000,${targetHash},link.md`]);
    git(['-c', 'core.hooksPath=', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture']); const commit = git(['rev-parse', 'HEAD']);
    fs.writeFileSync(path.join(dir, 'evidence.md'), 'edited working copy\r\n'); assert.equal(blob(dir, commit, 'evidence.md').toString(), 'real\n'); assert.throws(() => blob(dir, commit, 'link.md'));
  } finally { assert.equal(path.dirname(path.resolve(dir)), path.resolve(os.tmpdir())); assert.match(path.basename(dir), /^isms-evidence-/); fs.rmSync(dir, { recursive: true, force: true }); }
});
