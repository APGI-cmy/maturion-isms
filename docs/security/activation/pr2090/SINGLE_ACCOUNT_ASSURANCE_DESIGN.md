# Single-account AI assurance amendment — design basis

**Decision update:** [G1-R is approved for implementation and independent
review only](owner-g1r-decision.json). The proposed operational authority below
is not approved or activated. This document is the preserved design basis; the
implementation's actual supported boundary is recorded separately after review.

**No live authority; the original G2 route remains preserved.** This is the design basis for
[G1-R](A1_G1_REQUESTS.md), following the owner's identity choices of 10 December
2026. Existing G2 approval and its reviewed runtime remain preserved. No human
IAA, secondary GitHub user or future host is silently appointed.

## Existing role system and what is missing

Use the existing role definitions: `.github/agents/active-cs2-agent.md`,
`foreman-v2-agent.md`, `CodexAdvisor-agent.md` and
`independent-assurance-agent.md`. The IAA canon already requires a different
agent instance, independently loaded governance and non-producing assurance;
it does not require hiring a second human. The extra human/native-User mechanism
belongs to PR2090's proposed enforcement design, not to a newly discovered absence
of AI governance.

The active-CS2 contract is CONTRACT_READY / INACTIVE. Its canon expressly retains
owner authority for credentials, spending, authority changes, reset and activation.
This chat's CS2 assignment is scoped to the owner's engineering/preparation request;
it does not activate the successor contract, authorize self-assurance, appoint
CS1, or authorize this chat to approve its own safety changes. Protected contracts
are modified only through the existing CodexAdvisor/independent IAA/owner route.
This document modifies none of them.

The inspected CS2, IAA and CodexAdvisor contracts all declare
`execution_identity.secret_env_var: MATURION_BOT_TOKEN`. That source fact is a
credential-provenance gap, not proof that live sessions share an actual key. The
token's issuer/scopes and real runtime separation are unknown. The CS2 Foreman
Cycle workflow validates payloads; the PIT pilot's manual safety surface evaluates
containment. Neither establishes a running G2 host or activates general release
authority. Agent Markdown files specify behavior; provider run identity, enforced
secret boundaries, compute/storage and actual invocation still require evidence.

## Current reviewed implementation must refuse these identities

| Component | Current requirement | Replacement work, only after G1-R |
| --- | --- | --- |
| `formal-g2-controls.cjs` | Non-owner numeric IAA User with write access; exact CODEOWNERS; owner APPROVED control-PR review | Authenticated role registry and owner control decision channel |
| `formal-admission.cjs` | Native independent reviews and numeric creator/author/committer exclusions | Independent run/signer and complete producer-run provenance, while preserving conservative unknown-producer refusal |
| `formal-release-guard.cjs` | Native IAA approval, aggregate APPROVED/CLEAN, exact current native controls | Fresh authenticated assurance/rejection/control verification and revised native release predicate |
| `enforcement-design.cjs` and policy templates | Native IAA/CODEOWNERS no-bypass conjunction | Reviewed replacement required-check/custody payloads; baseline CodeQL/code-quality preserved |
| `formal-g2-host.cjs` | Explicit protected state/key paths and HTTPS ingress | Prove existing runtime meets the contract, or separately review a new adapter |

Do not set `iaaId` to the owner, fake another User, forge a native APPROVED review,
put an AI role name into a numeric allowlist, or turn off an existing check to
make the candidate pass. Existing empty policy lists and null runtime examples
remain deliberate holds. A passing fixture is not an installed identity.

## Proposed authority boundaries

| Authority | Proposed capability | Forbidden overlap |
| --- | --- | --- |
| Owner APGI-cmy | Approve bounded policy/grants; hold/reset; separately approve exact releases | No owner token inside producer or assurance sessions |
| AI CS2 / Foreman | Orchestrate approved jobs and route corrections under existing contracts | Cannot manufacture IAA verdicts, change its own authority, or bypass rejection |
| Producer sandbox | Work in its authorized branch/scope, emit provenance | Cannot access reviewer signing custody, publisher key or owner credentials |
| Independent IAA sandbox | Inspect frozen candidate from its own loaded governance; emit signed PASS or REJECTION | Cannot produce/correct candidate, publish formal checks, or share the producer credential/session |
| Deterministic publisher | Verify provider/run identity, policy, verdict and controls; publish four bound formal checks | Cannot act as semantic IAA, author candidate, merge or edit controls |
| Read-only release inspector | Re-read current state and produce a short-lived owner brief | Cannot sign assurance, publish, open custody, or merge |

These are security boundaries to prove, not new App grants. Prefer provider-native
attested identity for the existing GitHub agent invocation route if it supports
role and instance binding without exposing secrets to agent text. Otherwise
propose separately scoped, private service Apps or managed signing identities under
APGI-cmy and request their exact access later. App ownership by APGI-cmy does not
make two sessions independent. Different prompts, branch names, bot authors or
sub-agents sharing one filesystem do not prove credential isolation. Current
independent coding reviews establish source/design scrutiny only.

## Evidence and owner control channel

The replacement must verify an allowlisted runtime/provider identity and trusted
signer binding for each role. Pin role-contract/canon hashes, source/build policy,
repository ID, PR, head, base, job/wave, invocation/run/attempt, unique session,
producer provenance, verdict, issuance and bounded admission freshness. Reject
unknown or shared producer/reviewer identities, unsigned artifacts, counterfeit
provider metadata, stale/replayed/cross-PR attestations and material authority drift.
The role registry is owner-approved protected source; PR content cannot select a
signer or alter the policy. Preserve one parent, resume/dedup and shared counters.

For owner commissioning/release controls, investigate an owner-authenticated
`workflow_dispatch` from protected source, bound to immutable configuration and
evidence digests and the exact purpose, candidate and time window. A dispatch
actor's login proves an account, not human presence: existing owner PAT/OAuth/App
automation must be inventoried and fenced. Do not call such a dispatch a native
approval or accept a repository comment/JSON flag as proof. If existing owner
automation cannot be excluded or direct owner presence cannot be established to
the approved trust level, remain held and propose a separate owner-custodied
signing ceremony. It also requires a concrete custody/access approval before use.

The exact owner control record encoding and cryptographic/provider binding must
be specified and tested before implementation can be accepted. No new channel is
an operational replacement merely because it appears in this proposal.

## Native enforcement and rejection is an unresolved design obligation

Original G2 uses native IAA REQUEST_CHANGES as an immediate independent hold even
after checks have passed. Removing that role removes that enforcement property.
A check can outlive a publisher or a cancellation; an ephemeral Actions job cannot
be assumed to revoke an old success. A future designer must demonstrate either an
equivalent independently controlled native hold or an explicitly bounded,
owner-supervised replacement with its changed trust/liveness contract approved.

Commissioning must keep custody closed. The future release design must specify
how an IAA rejection reaches a non-bypassable blocker, how outage/unknown state
blocks opening custody, how the owner closes it on counterevidence, and how an
already-open window is handled. Pin the snapshot to the current head/base/policy,
allow no unattended merger, and retain separate approval for opening the window
and the exact conditional-head merge. No zero-delay or atomic custom-predicate
guarantee is asserted. A short-lived brief alone is not a native revocation
mechanism. If single-account constraints cannot deliver an acceptable replacement,
the correct result is a concrete blocked design, not deleting the native gate.

Every changed semantic and exact native payload must undergo independent review
and owner approval before implementation acceptance and later commissioning.
G1-R permits preparing/testing that candidate, not approving unknown authority or
pre-approving a weaker rejection model. The earlier 20-case hosted plan must be
revised for actual mechanisms; historical cases cannot simply be relabeled PASS.

## Required new tests and acceptance evidence

1. Same agent/run/key as producer; shared credential; forged role; unavailable
   provider identity; tampered protected registry; PR-controlled signer: refuse.
2. Changed head/base/contracts/canon, cross-PR same-SHA replay, stale session,
   duplicate/reordered/retried messages and corrupt durable state: refuse safely.
3. Authentic independent PASS and REJECTION, supersession, counterevidence after
   PASS, issuer revocation, lost notification, publisher/IAA outage before and
   during a release window: prove the actual approved native hold behavior.
4. Owner decision forged in candidate files/comments; wrong purpose/configuration;
   owner credential automation; parallel control/merge race: refuse or close hold.
5. Existing CodeQL analyses/alerts and unresolved workflow failure continue to
   block; no broader token, extra account, shared secret or hidden cost fallback.
6. End-to-end provider evidence for real independent sessions, frozen source,
   token permissions, key custody, durable restart, native rules/check source IDs,
   owner controls and guarded conditional-head release. Fixtures are insufficient.

All work stays proposed/inactive until these obligations and the separate access,
formal assurance, deployment and owner decisions are complete. Existing G2 source
review cannot be reused as acceptance of this unimplemented amendment.
