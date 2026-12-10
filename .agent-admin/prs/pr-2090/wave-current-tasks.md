# PR2090 current task — G1-R implementation preparation

Work item: PR2090-G1R-20261210. Parent: existing PR2090 safe-activation job.
Starting reviewed head: `cd00c379ded1c1cf11a5580ad3ed56a14162a507`.
Branch: `codex/isms-gates-bootstrap-20261209`; target: `main`.

Owner instruction, 10 December 2026:

> I approve G1-R for implementation and independent review using the existing AI agents and only APGI-cmy. Keep ISMS public, billing and CodeQL unchanged, and do not merge or activate. Leave A1a for later.

This is implementation/review authority only. It does not grant a runtime identity,
create keys or Apps, activate an agent, accept hosted behavior, or waive any old
chronology or current mechanical check. Existing reviews bind their original heads.

## Tasks and acceptance boundary

| Task | Scope | Required evidence |
| --- | --- | --- |
| G1R-IDENTITY | Add strict signed protected registry, provider-attested runtime identity and distinct producer/IAA semantic verdict verification | Real cryptographic positive/negative tests; unknown identity, shared custody, changed role/canon/source or replay refuses |
| G1R-CONTROL | Replace owner self-review dependency for the additive candidate with exact owner-custodied signed closed-purpose control evidence | Exact candidate/config/evidence/purpose/time binding; wrong signer/purpose or automation claim refuses |
| G1R-CLOSED | Integrate a closed-only assessment path; preserve all old G2 paths unchanged | Actual immutable source/native-held observations at integration boundary; no release/merge/publication authority inferred from a passing assessment |
| G1R-REVIEW | Independent source/negative/integration review and explicit remaining approvals | Frozen candidate hashes, no formal runtime-isolation or IAA-token claim |

## Required separation and holds

Foreman orchestrates and reviews; builders implement. Independent assurance agents
produce pre-brief/review evidence and do not edit implementation. Root CS2 records
the owner approval and exact task-specific builder path appointment. Existing
builder contracts do not by themselves authorize `.github/scripts` writes; no
contract/canon file is edited by this wave.

The runtime-provider trust and custody enrollment is external, unprovisioned and
not inferred from role names, agent Markdown, bot Git author names, or the common
`MATURION_BOT_TOKEN` reference. Test keys are ephemeral test fixtures only.

The existing native IAA rejection protection is not removed or weakened. The
single-account replacement cannot open an owner release window or declare final
release eligibility until its native rejection/outage mechanism is separately
specified, independently reviewed, approved and commissioned. A1a is deferred.

No historical pre-brief/delegation timestamp is invented. This record starts a new
G1-R preparation phase in an existing PR; it does not repair the whole PR's earlier
first-implementation/delegation chronology. Formal release/merge remains held.

## Pre-build status

- Architecture: `g1r/implementation-plan.md`, subject to root/pre-brief acceptance.
- Existing agent invocation: root read-only investigation; no runtime activation.
- IAA pre-brief: requested; must precede builder implementation appointment.
- QA-to-RED: builder QA planning/execution must precede implementation changes.
- Builder path appointment: root authorization required before script writes.
- Final formal IAA / all native required checks: not claimed and still held.
