#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GATE="${SCRIPT_DIR}/foreman-prehandover-lane-gate.js"
TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT

PASS=0
FAIL=0

record_pass() {
    echo "✅ $1"
    PASS=$((PASS + 1))
}

record_fail() {
    echo "❌ $1"
    printf '   %s\n' "$2"
    FAIL=$((FAIL + 1))
}

run_case() {
    local name="$1"
    local changed_files="$2"
    local expected_decision="$3"
    local fixture="${TEST_ROOT}/$(echo "$name" | tr ' ' '-')"
    mkdir -p "$fixture/.agent-workspace/foreman-v2/memory"
    printf 'handover_allowed: true\n' > "$fixture/.agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md"

    set +e
    (
        cd "$fixture"
        PR_NUMBER=42 \
        PR_HEAD_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
        PR_BASE_SHA=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb \
        GITHUB_SHA=cccccccccccccccccccccccccccccccccccccccc \
        SOURCE_WORKFLOW_RUN_ID=12345 \
        SOURCE_WORKFLOW_NAME='Foreman Pre-Handover Lane Gate' \
        CHANGED_FILES="$changed_files" \
        node "$GATE"
    ) >"$fixture/output" 2>&1
    local status=$?
    set -e

    if [ "$status" -eq 0 ] || [ ! -f "$fixture/.agent-admin/control/cs2-trigger.json" ]; then
        record_fail "$name" "gate did not fail with a trigger artifact: $(cat "$fixture/output")"
        return
    fi

    if node - "$fixture/.agent-admin/control/cs2-trigger.json" "$expected_decision" <<'NODE'
const fs = require('fs');
const [file, decision] = process.argv.slice(2);
const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
if (payload.decision !== decision || payload.pr_number !== 42 || payload.source_run_id !== '12345') {
  process.exit(1);
}
NODE
    then
        record_pass "$name"
    else
        record_fail "$name" "trigger payload did not contain the expected bounded decision and source identity"
    fi
}

run_case \
    "ordinary lane failure routes to Foreman" \
    ".agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md" \
    "FOREMAN_STOP_AND_FIX"
run_case \
    "ordinary missing control remains Foreman-owned with protected paths" \
    $'.agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md\n.github/workflows/foreman-prehandover-lane-gate.yml\n.github/agents/example.md\ngovernance/canon/POLICY.md' \
    "FOREMAN_STOP_AND_FIX"

run_control_case() {
    local name="$1"
    local current_head_sha="$2"
    local findings="$3"
    local expected_decision="$4"
    local fixture="${TEST_ROOT}/$(echo "$name" | tr ' ' '-')"
    mkdir -p "$fixture/.agent-workspace/foreman-v2/memory" "$fixture/.agent-admin/control"
    printf 'handover_allowed: true\n' > "$fixture/.agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md"
    cat > "$fixture/.agent-admin/control/handover-allowed.json" <<JSON
{
  "schema_version": "1.0.0",
  "wave_id": "fixture",
  "pr_number": 42,
  "current_head_sha": "${current_head_sha}",
  "state": "PRE_HANDOVER_GATE_PASS",
  "pre_iaa_submission_allowed": true,
  "final_cs2_handover_allowed": false,
  "handover_allowed": false,
  "foreman_qp_pass": true,
  "builder_delegation_verified": true,
  "delegation_precedes_implementation": true,
  "iaa_prebrief_ready": true,
  "scope_current": true,
  "ecap_required": false,
  "ecap_admin_validated": true,
  "all_required_checks_green": true,
  "iaa_final_required": false,
  "blocking_findings": ${findings}
}
JSON

    set +e
    (
        cd "$fixture"
        PR_NUMBER=42 \
        PR_HEAD_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
        PR_BASE_SHA=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb \
        GITHUB_SHA=cccccccccccccccccccccccccccccccccccccccc \
        SOURCE_WORKFLOW_RUN_ID=12345 \
        SOURCE_WORKFLOW_NAME='Foreman Pre-Handover Lane Gate' \
        CHANGED_FILES=".agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md" \
        node "$GATE"
    ) >"$fixture/output" 2>&1
    local status=$?
    set -e

    if [ "$status" -eq 0 ] || { [ "$findings" = "[]" ] && ! grep -q "current_head_sha must equal or be an ancestor of PR head SHA" "$fixture/output"; }; then
        record_fail "$name" "gate did not fail with the expected control validation error: $(cat "$fixture/output")"
        return
    fi
    if node - "$fixture/.agent-admin/control/cs2-trigger.json" "$expected_decision" <<'NODE'
const fs = require('fs');
const [file, decision] = process.argv.slice(2);
const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
if (payload.decision !== decision) process.exit(1);
NODE
    then
        record_pass "$name"
    else
        record_fail "$name" "trigger payload did not contain the expected decision"
    fi
}

run_control_case \
    "stale handover control fails exact head check" \
    "dddddddddddddddddddddddddddddddddddddddd" \
    "[]" \
    "FOREMAN_STOP_AND_FIX"
run_control_case \
    "explicit protected authority finding escalates to CS2 review" \
    "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" \
    '["protected governance authority requires human decision"]' \
    "CS2_ESCALATION_REQUIRED"

# ── GOV-2064-T4: pre_iaa_submission_allowed vs final_cs2_handover_allowed focused tests ──
#
# run_full_control_case lets each scenario override state/pre_iaa_submission_allowed/
# final_cs2_handover_allowed/handover_allowed/pr_number independently, to exercise the new
# submission-only vs final-handover split without duplicating the whole fixture per case.
run_full_control_case() {
    local name="$1"
    local state="$2"
    local pre_iaa="$3"
    local final_cs2="$4"
    local legacy_handover="$5"
    local control_pr_number="$6"
    local expected_status="$7"   # "pass" (exit 0) or "fail" (non-zero exit + CS2 trigger)
    # GOV-2064-T4 mutation-sensitivity fix: every fixture here writes
    # "handover_allowed: true" into PREHANDOVER-fixture.md, which the gate's generic
    # positive-handover-claim scan always detects (claimsFinalHandover=true). When
    # final_cs2 is "false" in a fixture, that alone produces the unrelated
    # "final_cs2_handover_allowed must be true before handover/completion language is
    # allowed" error — which is enough by itself to fail the case and route to
    # FOREMAN_STOP_AND_FIX, independent of whichever named guard the case claims to be
    # testing. Without a check tied to the specific guard's own error text, deleting
    # that named guard's logic would not be detected: the case would still "pass" via
    # this unrelated error. expected_error_substring, when provided, pins the case to
    # its own guard's exact error text so each case is independently mutation-sensitive.
    local expected_error_substring="${8:-}"
    local fixture="${TEST_ROOT}/$(echo "$name" | tr ' ' '-')"
    mkdir -p "$fixture/.agent-workspace/foreman-v2/memory" "$fixture/.agent-admin/control"
    printf 'handover_allowed: true\n' > "$fixture/.agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md"
    cat > "$fixture/.agent-admin/control/handover-allowed.json" <<JSON
{
  "schema_version": "1.0.0",
  "wave_id": "fixture",
  "pr_number": ${control_pr_number},
  "current_head_sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "state": "${state}",
  "pre_iaa_submission_allowed": ${pre_iaa},
  "final_cs2_handover_allowed": ${final_cs2},
  "handover_allowed": ${legacy_handover},
  "foreman_qp_pass": true,
  "builder_delegation_verified": true,
  "delegation_precedes_implementation": true,
  "iaa_prebrief_ready": true,
  "scope_current": true,
  "ecap_required": false,
  "ecap_admin_validated": true,
  "all_required_checks_green": true,
  "iaa_final_required": false,
  "blocking_findings": []
}
JSON

    set +e
    (
        cd "$fixture"
        PR_NUMBER=42 \
        PR_HEAD_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
        PR_BASE_SHA=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb \
        GITHUB_SHA=cccccccccccccccccccccccccccccccccccccccc \
        SOURCE_WORKFLOW_RUN_ID=12345 \
        SOURCE_WORKFLOW_NAME='Foreman Pre-Handover Lane Gate' \
        CHANGED_FILES=".agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md" \
        node "$GATE"
    ) >"$fixture/output" 2>&1
    local status=$?
    set -e

    if [ "$expected_status" = "pass" ]; then
        if [ "$status" -eq 0 ]; then
            record_pass "$name"
        else
            record_fail "$name" "gate was expected to PASS but failed: $(cat "$fixture/output")"
        fi
        return
    fi

    # expected_status = "fail": gate must fail, route FOREMAN_STOP_AND_FIX (never CS2_REVIEW),
    # and never be merely a missing-key error (the fixture is complete; this must be a genuine
    # semantic rejection).
    if [ "$status" -eq 0 ]; then
        record_fail "$name" "gate was expected to FAIL but passed"
        return
    fi
    if grep -q "missing required key" "$fixture/output"; then
        record_fail "$name" "gate failed only on a missing-key error, not the targeted semantic check: $(cat "$fixture/output")"
        return
    fi
    if [ -n "$expected_error_substring" ] && ! grep -qF "$expected_error_substring" "$fixture/output"; then
        record_fail "$name" "gate failed, but not via the targeted guard (expected error text not found: '$expected_error_substring'): $(cat "$fixture/output")"
        return
    fi
    if node - "$fixture/.agent-admin/control/cs2-trigger.json" <<'NODE'
const fs = require('fs');
const [file] = process.argv.slice(2);
const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
// Rejection must route to FOREMAN_STOP_AND_FIX / CORRECTION, never CS2_REVIEW, for an ordinary
// substantive/semantic defect (no protected-authority finding present in these fixtures).
if (payload.decision !== 'FOREMAN_STOP_AND_FIX') process.exit(1);
NODE
    then
        record_pass "$name"
    else
        record_fail "$name" "rejection did not route to FOREMAN_STOP_AND_FIX: $(cat "$fixture/output")"
    fi
}

run_full_control_case \
    "final_cs2_handover_allowed true at PRE_HANDOVER_GATE_PASS must fail" \
    "PRE_HANDOVER_GATE_PASS" "true" "true" "true" "42" \
    "fail"
run_full_control_case \
    "pr_number mismatch is a stale control file and must fail" \
    "PRE_HANDOVER_GATE_PASS" "true" "false" "false" "999" \
    "fail" \
    "stale control file: pr_number"
run_full_control_case \
    "handover_allowed must equal final_cs2_handover_allowed" \
    "IAA_FINAL_PASS" "true" "true" "false" "42" \
    "fail"
run_full_control_case \
    "pre_iaa_submission_allowed true before PRE_HANDOVER_GATE_PASS must fail" \
    "BUILD_DELEGATED" "true" "false" "false" "42" \
    "fail" \
    "pre_iaa_submission_allowed may be true only when state is PRE_HANDOVER_GATE_PASS or later"
run_full_control_case \
    "genuine final handover state with consistent fields passes" \
    "IAA_FINAL_PASS" "true" "true" "true" "42" \
    "pass"

# Publish a verified intermediate ECAP checkpoint without claiming its future result.
node - "$GATE" "$TEST_ROOT" <<'NODE'
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const [gate, root] = process.argv.slice(2);
// Use a real Git range for the checkpoint. Substitute only the historical commit
// in a temporary copy, since a synthetic repository cannot reproduce that object.
const { execFileSync } = require('node:child_process');
const history = fs.mkdtempSync(path.join(root, 'history-'));
const git = (...args) => execFileSync('git', ['-c', 'user.name=Fixture',
  '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false',
  ...args], {cwd:history,encoding:'utf8'}).trim();
git('init','--quiet');
git('commit','--quiet','--allow-empty','-m','base');
const head = git('rev-parse','HEAD');
const file = '.agent-admin/control/handover-allowed.json';
fs.mkdirSync(path.dirname(path.join(history,file)),{recursive:true});
fs.writeFileSync(path.join(history,file),'{}');
git('add','-f',file);
git('commit','--quiet','-m','publish control');
git('commit','--quiet','--allow-empty','-m','unrelated last commit');
const current = git('rev-parse','HEAD');
// Exercise the exact shipped gate before constructing any synthetic source pin.
// No previous checkpoint or short changed-file hint may hide a removed control.
for (const [name, base, changed] of [
  ['missing control and unresolved range', 'b'.repeat(40), ''],
  ['missing control and truncated list', head, '.github/scripts/foreman-prehandover-lane-gate.js'],
  ['missing control with full range', head, ''],
]) {
  const cwd = fs.mkdtempSync(path.join(root, 'absent-'));
  const r = spawnSync(process.execPath, [gate], {cwd, encoding:'utf8', env:{
    ...process.env, GIT_DIR:path.join(history,'.git'), GIT_WORK_TREE:cwd,
    PR_NUMBER:'2072', GITHUB_REPOSITORY:'APGI-cmy/maturion-isms', GITHUB_EVENT_NAME:'pull_request',
    PR_BASE_SHA:base, PR_HEAD_SHA:current, CHANGED_FILES:changed,
  }});
  assert.equal(r.status,1,name + ': ' + r.stdout + r.stderr);
  assert.match(r.stderr,/checkpoint requires readable claim evidence|Missing .agent-admin/);
  assert.ok(fs.existsSync(path.join(cwd,'.agent-admin/control/cs2-trigger.json')));
}
console.log('Exact missing-control checks passed: 3');
const subject = path.join(root,'fixture-gate.js');
const historical = '48e52964551dfa8160668ed1292b4b3d8072568c';
const source = fs.readFileSync(gate,'utf8');
assert.equal(source.split(historical).length, 2, 'exactly one verified source pin');
fs.writeFileSync(subject,source.replace(historical,head));
const pending = 'preflight/foreman-prehandover-lane-gate failed at PR head ' + head +
  ' (job 115282309275); the approved order defers this required control to the later pre-IAA stage, and it must be rerun after this control is published.';
const checkpoint = {
  schema_version: '1.0.0', wave_id: 'pr-2072-setup-repair', pr_number: 2072, current_head_sha: head,
  state: 'ECAP_ADMIN_VALIDATED', ecap_required: true, ecap_admin_validated: true,
  pre_iaa_submission_allowed: false, final_cs2_handover_allowed: false, handover_allowed: false,
  foreman_qp_pass: true, builder_delegation_verified: false, delegation_precedes_implementation: false,
  iaa_prebrief_ready: true, scope_current: true, all_required_checks_green: false,
  iaa_final_required: true, blocking_findings: [pending],
};
const control = '.agent-admin/control/handover-allowed.json';
const claim = '.agent-workspace/foreman-v2/memory/PREHANDOVER-fixture.md';
const cases = [
  ['checkpoint', {}, true],
  ['full diff without override', {}, true],
  ['different repository', {}],
  ['workflow dispatch', {}],
  ['wrong source even with matching text', {current_head_sha:current,blocking_findings:[pending.replace(head,current)]}],
  ['unknown job', {blocking_findings: [pending.replace('115282309275','1')]}],
  ['wrong nonempty wave', {wave_id:'other-wave'}],
  ['other matching PR', {pr_number: 42}, false, '', '42'],
  ['unresolved base', {}, false, '', '2072', current, 'b'.repeat(40)],
  ['unresolved head', {}, false, '', '2072', 'b'.repeat(40)],
  ['missing base', {}, false, '', '2072', current, ''],
  ['wrong checkout', {}, false, '', '2072', head],
  ['unreadable lane intent', {}, false, '.agent-workspace/foreman-v2/memory/PREHANDOVER-absent.md'],
  ['missing ECAP', {ecap_admin_validated: false}],
  ['ECAP not required', {ecap_required: false}],
  ['absent QP', {foreman_qp_pass: false}],
  ['stale scope', {scope_current: false}],
  ['missing prebrief', {iaa_prebrief_ready: false}],
  ['missing IAA requirement', {iaa_final_required: false}],
  ['wrong PR', {pr_number: 43}],
  ['malformed PR', {pr_number: '2072x'}],
  ['missing PR context', {}, false, '', ''],
  ['missing head context', {}, false, '', '2072', ''],
  ['other source', {blocking_findings: [pending.replace(head, 'b'.repeat(40))]}],
  ['invalid job number', {blocking_findings: [pending.replace('115282309275', '0')]}],
  ['extra blocker', {blocking_findings: [pending, 'unresolved']}],
  ['extra finding in same string', {blocking_findings: [pending + ' additional failure']}],
  ['no finding', {blocking_findings: []}],
  ['premature submission', {pre_iaa_submission_allowed: true}],
  ['premature green', {all_required_checks_green: true}],
  ['premature final', {handover_allowed: true, final_cs2_handover_allowed: true}],
  ['wrong state', {state: 'PRE_HANDOVER_GATE_PASS'}],
  ['undelegated implementation', {}, false, 'apps/testapp/src/code.ts'],
  ['final claim', {}, false, claim],
  ['readable claim with no handover', {}, true, claim.replace('fixture', 'neutral')],
  ['missing Foreman evidence', {}, false, claim.replace('fixture', 'absent')],
  ['missing ECAP evidence', {}, false, '.agent-workspace/execution-ceremony-admin-agent/bundles/absent.md'],
];
for (const [name, change, allow = false, extra = '', pr = '2072', sha = current, base = head] of cases) {
  const cwd = fs.mkdtempSync(path.join(root, 'lane-'));
  fs.mkdirSync(path.dirname(path.join(cwd, control)), {recursive:true});
  fs.writeFileSync(path.join(cwd, control), JSON.stringify({...checkpoint, ...change}));
  if (name === 'readable claim with no handover') {
    fs.mkdirSync(path.dirname(path.join(cwd, extra)), {recursive:true});
    fs.writeFileSync(path.join(cwd, extra), 'handover_allowed: false\n');
  }
  if (extra === claim) {
    fs.mkdirSync(path.dirname(path.join(cwd, claim)), {recursive:true});
    fs.writeFileSync(path.join(cwd, claim), 'handover_allowed: true\n');
  }
  const r = spawnSync(process.execPath, [subject], {cwd, encoding: 'utf8', env: {
    ...process.env, GITHUB_SHA: '', PR_BASE_SHA:base, GIT_DIR:path.join(history,'.git'),
    GIT_WORK_TREE:cwd, GITHUB_REPOSITORY:name === 'different repository' ? 'other/repo' : 'APGI-cmy/maturion-isms',
    GITHUB_EVENT_NAME:name === 'workflow dispatch' ? 'workflow_dispatch' : 'pull_request', PR_HEAD_SHA: sha, PR_NUMBER: pr,
    CHANGED_FILES: ['unresolved base', 'full diff without override'].includes(name) ? '' : [control, extra].filter(Boolean).join('\n')
  }});
  assert.equal(r.status, allow ? 0 : 1, name + ': ' + r.stdout + r.stderr);
  if (/^missing (Foreman|ECAP) evidence$/.test(name)) {
    assert.match(r.stderr, /checkpoint requires readable claim evidence/);
  }
  if (allow) assert.match(r.stdout, /ECAP checkpoint only/);
  else assert.match(r.stderr, /Pre-handover lane gate failed:/, name);
  assert.equal(fs.existsSync(path.join(cwd, '.agent-admin/control/cs2-trigger.json')), !allow, name);
}
console.log('Administrative checkpoint checks passed: ' + cases.length);
NODE

echo ""
echo "Passed: $PASS"
echo "Failed: $FAIL"

if [ "$FAIL" -ne 0 ]; then
    exit 1
fi
