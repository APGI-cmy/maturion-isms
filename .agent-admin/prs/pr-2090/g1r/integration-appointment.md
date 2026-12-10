# G1-R integration-builder appointment

Task: PR2090-G1R-BUILD-20261210. Appointment time: 2026-12-10 12:12:27 UTC.
Pre-brief/architecture: `70cc9b4034e144f69e53a021b525aa641cd34a99`;
native serialization clarification: `50e6a8b670fa036ca33558eb3c97d0a13c956412`.
QA appointment: `72b7a652f80e75f639a2e2e15793a08a1fdf3599`.
RED tests committed: `eaacdc52593e9168f69fe08b31301b80b81e736b`.

The independent QA-builder authored 115 tests: one independently constructed
cryptography/Git-object fixture passed, and 114 implementation-contract tests
failed because both production modules were absent. No skip/todo/cancel. Syntax
and ESLint passed. This is verified QA-to-RED, not behavioral correctness or final
quality acceptance. Final preserved raw log:
`g1r-qa-20261210/g1r-pre-source-red-provider-state-fixed.log`, SHA256
`e76c33932c34e5f3a009c434699280023dea7c9ab2373223a50914c44a99b962`.

Appoint the existing `integration-builder` role to implement only new
`.github/scripts/formal-g1r-evidence.cjs` and `formal-g1r-closed.cjs`, plus factual
`docs/security/activation/pr2090/G1R_IMPLEMENTATION.md`. Read the existing role
contract first, then the exact direct owner decision and bounded authoring record,
canonical IAA pre-brief including amendments, implementation plan, finite wire,
native digest clarification and QA tests/fixture.

This path scope derives from direct owner-approved G1-R and the root's bounded
local authoring appointment. It does not silently expand the static integration
contract or create/activate a new agent. Architecture -> RED -> GREEN applies;
implement the frozen API and actual default verification path to satisfy tests.
Do not edit or weaken QA assertions. Refer a genuine fixture/contract issue to
Foreman and QA, with the precise failed obligation. A QA origin-case strengthening
follow-up may finish before production: it changes test setup to keep registry/
manifest/signatures coherent, without changing the frozen URL-policy requirement.

Cryptographic keys are never created/imported by production code. Test signatures
are ephemeral. No dependency install, App/token grant, publisher, host, paid
resource, native setting, workflow, old G2 source, role/canon edit, GitHub write,
merge, activation, privacy, billing or CodeQL change. Never use another GitHub
user or fallback owner credential. No builder commit/push.

No release-capable mode exists. Even a valid observed closed assessment keeps all
authority false and returns the native rejection/outage typed release block.
Current provider enrollment, signing custody, complete ledger and full deployment
image integrity remain external proof holds, not inferred from fixture success.

Deliver production sources, focused test/lint output and hashes, factual API/limit
notes and exact unresolved matters. Foreman reviews QP; separate non-producing
reviewers assess actual source and default integration. No formal IAA/native proof
or whole-PR historical chronology is manufactured by this appointment.
