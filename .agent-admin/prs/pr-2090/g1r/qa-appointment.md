# G1-R QA-builder appointment

Task: PR2090-G1R-QA-20261210. Appointment time: 2026-12-10 11:59:18 UTC.
Pre-brief/architecture commit: `70cc9b4034e144f69e53a021b525aa641cd34a99`.
Owner authorization: `docs/security/activation/pr2090/owner-g1r-decision.json`.
Bounded path authority: `docs/security/activation/pr2090/g1r-work-record.json`.

Appoint the existing `qa-builder` role to implement the frozen contract's tests
and simulated HTTP/Git fixture only. Read `.github/agents/qa-builder.md` first,
then the canonical pre-brief and frozen architecture/wire contract. The task
authoring scope derives from the direct owner G1-R instruction and root's bounded
appointment, not a generic expansion of the static contract's module paths.

Allowed: new `.github/scripts/formal-g1r*.test.cjs` and
`formal-g1r*fixture.cjs`. No production implementation, workflow/policy/contract/
canon changes, grants, real signing keys, tokens, hosting, billing, CodeQL,
visibility, merge, activation or publication. No Git commits/pushes by builder.

Operate under Architecture -> QA-to-RED -> Build-to-Green sequencing, Build
Philosophy, zero test debt and continuous scoped execution. Tests must assert
actual frozen behavior; no skipped/todo/stubbed assertions, mocked-verifier PASS,
or architecture weakening. Generate ephemeral Ed25519 keys in memory only. Test
HTTP response boundary with actual signatures and real Git blob/tree identities.
Caches/logs use task-specific Codex-Work outside OneDrive; no dependencies/links.

Deliver all test files plus a RED run proving absent implementation and the exact
test plan/case count. RED is expected at this stage; it is not a quality PASS or
release claim. Stop only for a demonstrated protected authority/external ambiguity;
ordinary fixture/test issues are self-remediated within scope. Foreman reviews
the RED evidence before appointing a separate integration-builder for production.

This appointment proves new-phase order only, not historical whole-PR delegation
chronology, role runtime isolation or formal/native IAA acceptance.
