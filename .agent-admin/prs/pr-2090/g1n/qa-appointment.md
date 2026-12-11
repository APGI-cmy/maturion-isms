# G1-N QA-builder appointment

Work: PR2090-G1N-QA-20261210. Appointment time: 2026-12-10 13:37:50 UTC.
Pre-brief/architecture/owner decision committed at `0e0b57a2` before this
appointment. Canonical prebrief SHA256
`5001ead83e33d768abd625d280bdab954cb75b02a046ae204248f3550e0471ae`;
architecture SHA256
`6243dff74cfa92a84de26ee9e55e12e4cac9e586689dc0930a5f21c04eb87f13`.

Appoint existing `qa-builder`, read its contract first, to author ONLY new
`.github/scripts/formal-g1n*.test.cjs` / `formal-g1n*fixture.cjs` from the finite
architecture, genuine signatures/default transport and state/API requirements.
Direct owner scope and root bounded appointment are recorded in
`docs/security/activation/pr2090/g1n-owner-decision.json`. This does not expand the
static role generally, activate agents, or authorize publication/grants/settings.

Test-first RED before production; no assertion weakening, skips/todos or proof
callbacks. Test keys are generated in memory only. Preserve raw logs outside
OneDrive in `Codex-Work/.../pit-gates-20261209/g1n-qa-20261210`. No dependencies,
links, implementation, old source/workflow/role/policy edits or Git commits/push.

Literal constructor interface for test infrastructure:
`NativePublisher({role,config,bundleBytes,controlBytes,stateDirectory,privateKey,healthPrivateKey,fetchImpl})`;
`NativeJournal({directory,role,configDigest,sourceSha})`. Publisher methods are the
frozen `acceptIdentity(token)`, `reconcile()` and `health(nonce)`. Host reloads
detached evidence/control through explicit safe file inputs; tests may construct
a new captured-input publisher only when actual journal recovery is exercised.
No injected verifier/token/control callback may replace actual production checks.

Required integrated positive is B PASS -> protected source jobs/OIDC -> A four
checks -> held prepare guard -> separately actual owner window/release control ->
fresh open brief with merge/activation false. Negative groups cover authenticated
rejection, source spoof, duplicate/partial write/cold journal, replay/expiry and
unknown inventory, provider/B/API outages, actual CodeQL analyses/alerts/merge
parents, protected selector and source-job dependency cycles. Fixtures are not
real provider enrollment or hosted commissioning proof.

No formal IAA, hosted/native acceptance or whole-PR retrospective chronology is
claimed. Report RED counts as missing-implementation failures honestly. Refer only
concrete frozen-interface ambiguity; routine fixture issues remain QA-owned.
