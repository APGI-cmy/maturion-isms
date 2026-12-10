# G1-N native integration — frozen prospective engineering contract

Starting head: `baa94f37813b8fde5b77d80c77d81e1b7d826cbf`. Work item:
PR2090-G1N-20261210. Root relayed the owner's instruction to finish native
rejection/release integration and credential inventory, with independent review.
Source engineering only: public visibility, billing and CodeQL unchanged; no
merge, activation, App registration/grant, real key/token creation or host run.
A1a remains deferred. Root records the exact direct decision separately.

This is a real prospective publication/release-brief implementation, not a mode
switch in G1-R. All G1-R/G2 modules stay byte-identical. Operational authority
requires actual future enrollment, grants, settings, source installation and
separately approved final G1/A1/A2/A3/A4; null templates reject.

## Finite paths and public APIs

| New module | Required implementation/API |
| --- | --- |
| `.github/scripts/formal-g1n-evidence.cjs` | `verifyPacket({config,bundleBytes,controlBytes,registryEnvelope,subject,nativeDigest,commitShas,inventoryBytes,hostedProofBytes,now,admittedAt})`; strict owner controls, inventory and current checkpoint/health verification; reuse G1-R canonical/signature-evidence predicates as DATA verification, never reinterpret its all-false output as a release grant |
| `.github/scripts/formal-g1n-controls.cjs` | `nativePlan(config)` and `observeNative({api,config,subject,phase})`; immutable Git readers, exact effective native payload/source identities; reusable bounded public HTTPS challenge transport |
| `.github/scripts/formal-g1n-runtime.cjs` | `NativeJournal`, `NativePublisher` with `acceptIdentity(token)`, `reconcile()` and `health(nonce)`; real exact-role App token mint/identity checks and check-run writes, actual native/provider/workflow reads, serialized durable recovery |
| `.github/scripts/formal-g1n-guard.cjs` | `inspectNativeRelease({config,bundleBytes,controlBytes,token,stage,fetchImpl})`; stage `prepare-window` or `inspect-open`; real CodeQL/diagnostics, five App checks, fresh B health/provider challenges and owner controls; no mutations |
| `.github/scripts/formal-g1n-host.cjs` | explicit external config/bundle/control/state/key inputs; one publisher role/key per process; bounded loopback ingress `/github/identity` for formal role and read-only `/v1/g1n/health` for assurance role; no startup on import |
| `.github/scripts/formal-g1n-source.cjs` | fixed-role protected-base workflow router; absent/null protected selector delegates unchanged legacy evaluator, configured v1 selects strict signed/current G1-N semantics; no PR/env/CLI mode selection |

QA owns new `formal-g1n*.test.cjs` / fixture files. New proposal documents:
`docs/security/activation/pr2090/g1n*.json`, `G1N_*.md`. Exactly three existing
workflow sources may route their semantic calls through the new adapter:
`merge-gate-interface.yml`, `agent-contract-audit.yml`,
`agent-contract-format-gate.yml`. Preserve genuine scope/audit/format/artifact and
stop validation. Do not edit any other existing runtime, role, policy or canon.
New protected selector is `.github/formal-g1n-policy.json`; null/default means
legacy behavior, never success. Invalid configured policy is a hard failure.

## Fixed roles, native conjunction and scopes

Formal App A owns only the four existing contexts `merge-gate/verdict`,
`governance/alignment`, `stop-and-fix/enforcement`,
`agent-contract/authority-check`. Assurance App B independently owns only
`assurance/independent-verdict`. A/B App and installation IDs must be positive,
distinct, selected for repository1108482416, owned by APGI-cmy253484265 and never
any existing baseline bypass integration. Neither has Administration, Contents
write, Pull requests write, Actions write or bypass/merge authority.

A exact proposed repository permissions: Checks write, Actions/Contents/Pull
requests/Issues read, automatic Metadata read. B exact proposed permissions:
Checks write, Contents/Pull requests read, automatic Metadata read. Guard separate
read credential: Metadata/Contents/Actions/Pull requests/Checks and Code scanning
alerts read only, one repository, bounded expiry; no broader fallback. All grant
requests remain future/unapproved. JWT/private keys never enter Actions or agents.

Native plan clones baseline12682591, preserving every field except the four formal
check integration IDs become A. CodeQL, code-quality, all thresholds, baseline
bypass actors, linear history and PR restrictions remain exact. Add no-bypass
overlay requiring all five exact context/App pairs, strict checks, main creation/
deletion/non-fast-forward protection. Do not require native human approval,
CODEOWNERS, fake User IDs or unproved App review eligibility. Separate custody
ruleset unconditionally restricts main update: held bypass[], or owner role5
`pull_request` window only. Overlay bypass[] applies in both phases. Native APIs
must prove all effective rules and exact source identities, not a supplied flag.

## Acyclic evidence and control wire

Use unchanged G1-R canonical UTF-8/Ed25519 envelope and JSON bounds, exact schemas,
raw-byte/duplicate-key rejection, source/contract/canon/complete-producer binding.
External config has exact fields:

```text
schema="apgi-g1n-config-v1", core:G1RManifest,
formalApp:{id,installationId}, assuranceApp:{id,installationId},
identityAudience:HTTPS-URL,
healthKey:{id,publicKey,notBefore,expiresAt,custodyId},
healthOrigin:HTTPS-origin, healthPath="/v1/g1n/health",
rulesetIds:{baseline=12682591,overlay,custody},
workflows:[{id,path,name,requiredJobs,optionalJobs,sha256}],
codeqlWorkflowId,codeqlWorkflowSha256,codeqlJobNames,
selectorSha256
```

All identities/digests must be real/non-null before runtime validation. `core`
is the existing exact G1-R manifest, which pins owner root, immutable registry,
canary/source, roles and provider. Its two-module build fingerprint remains
explicitly partial; this does not prove full deployed image integrity. Config
adds actual A/B identities and separate B-host health key/origin; key must be
distinct from every enrolled owner/provider/IAA/producer key/custody. Registry
remains immutable protected source. No config or registry includes its containing
Git commit identity. Config is trusted external deployment data; all objects/bytes
are validated and deep-snapshotted before any await.

Semantic `bundleBytes` remains detached canonical G1-R packet, with actual signed
PASS verdict/producer closure and core closed-purpose owner control; never inside
its own candidate head. Its transcript is DATA, not G1-R release authority. G1-N
separate controls add actual publication/native contract enrollment. A semantic
REJECTION, revocation, mismatched latest verdict or any unknown/current-state error
must result in B failure/guard refusal. Never convert rejection into a local PASS.

G1-N owner envelope: exact `{schema="apgi-g1n-control-v1",payload,signature}`;
signature domain `APGI-G1N/v1/control\0` + canonical payload, verified with the
distinct owner-control key from authenticated core registry. Payload exact:

```text
subject:G1RSubject, purpose:"closed-commissioning"|"prepare-owner-window"|"supervised-release",
configDigest, bundleDigest, nativePlanDigest,
inventoryRef:{commit,path,sha256},hostedProofRef:{commit,path,sha256}|null,
grantId:ID, issuedAt, expiresAt
```

Commission max24h; prepare/release max60s. All digests bind exact canonical bytes,
purpose and subject. Packet/control/config remain detached, acyclic and separate.
No owner self-approval or actor-login-only dispatch substitutes for this signature.
Expired authority can never publish success; negative holds remain possible.

Provider current checkpoints retain the verified core protocol: two fresh random
nonce GETs to owner-enrolled public HTTPS origin/path, no credentials forwarded;
exact subject/core-control/ledger/store/current verdict/sequence/revocation/time
binding. Accept PASS only when it matches current genuine semantic record. Verify
authentic negative/unknown outcomes as ineligible; they cannot renew admission.

## Credential inventory and hosted evidence

Read inventory from exact regular immutable Git blob at control-selected separate
commit/path/hash, not a candidate Boolean or untrusted artifact URL. Schema exact:

```text
schema="apgi-g1n-inventory-v1",repositoryId,ownerId,observedAt,expiresAt,
identities:[{id,kind,issuer,scope,consumers,custody,state,evidence}],
automation:[{id,credentialId,operation,state,evidence}],
unknowns:[ID],sourceDigest:H
```

Identity kinds: owner, app, pat, oauth, actions, environment, agent-secret, host.
States: isolated, quarantined, not-applicable, unknown. Admission requires no
unknowns, no unknown issuer/scope/custody, no active unattended owner merge/admin
automation, exact owner-only administrative assumption and provider-native
corroboration available to the selected credentials. Unknown rows are preserved,
never omitted to make a complete flag. Signed owner control authenticates inventory
attestation, not hidden credential truth. Actual current inventory is incomplete;
no live success can be claimed now. Root owns live metadata collection.

Release controls require immutable `hostedProof` record with exact actual cases,
source/App/installation/record/API identities, timestamps and artifact hashes.
Commission may use null hostedProof to avoid circularly requiring commissioning
results before commissioning. Later release requires all frozen mandatory cases,
genuine owner binding and current live verification; template booleans do not
stand for observed native behavior. Hosted capture truth remains an explicit
owner acceptance responsibility, not cryptographically fabricated by a fixture.

## Real publishers, durable state and rejection

One process accepts one role and one App private key only; B additionally accepts
its distinct health-signing key. Validate actual `/app`, installation account,
permissions, selected repo/token scope before writes. Reuse existing JWT/OIDC
primitives safely; never accept a callback asserting token/control/assurance truth.
Only HTTP boundary injection is allowed for test fixtures.

Before first success A verifies exact current source jobs/OIDC receipt attempts,
mechanical scope/results and independently current B PASS. B verifies current
semantic evidence/provider state. Require actual closed native custody and valid
commission control. A persists immutable assessment BEFORE creating four pending
checks; all four pending checks must exist before any success. B similarly creates
pending before PASS. Persist every returned check ID and transition before further
publication. Public summaries bind exact PR/head/base/source/config/registry,
semantic transcript and admission digests; actual App integration source is read
independently. Same-SHA cross-PR or duplicate own check ambiguity denies release.

`NativeJournal` is bounded versioned canonical durable disk state, outside Git/
OneDrive with exclusive lock, atomic temp+fsync+rename, directory fsync where
supported. It stores source/config/role, source OIDC proofs, immutable admissions,
check IDs/publication phase, provider sequence high-water and latched holds. No
credentials/private keys/tokens are persisted. Cold/missing/corrupt/ambiguous/
partial-write state cannot resume success from memory: enumerate and invalidate
all owned configured candidate contexts; recovery requires exact closed custody,
fresh owner commission grant and full genuine reassessment. Unknown API state
never counts as invalidation completed. Keep source/counter history; no resets.

On fresh REJECTION/revocation, wrong state, expiry, unavailable provider, failed
workflow or uncertain write, persist hold then mark all affected owned check IDs
completed failure where GitHub is reachable. B independently updates its same
owned required check after PASS, so cached A successes cannot defeat its failure.
Duplicates are all invalidated, never selected by unproved provider ordering.
Latched negative cannot resurrect from old PASS/replayed sequence: new owner
commission grant and genuine fresh closed reassessment required. During an owner
window publishers may retain an existing unchanged admission under exact current
release control; they cannot make a new admission. Any change/failure blocks and
requires owner to close custody before new assessment.

## Read-only B health and release guard

B health GET signs domain `APGI-G1N/v1/health\0` over exact payload:

```text
nonce:ID,subjectDigest,configDigest,appId,installationId,checkId,
checkDigest,semanticDigest,providerSequence,journalDigest,
state:"PASS"|"HELD"|"UNKNOWN",issuedAt,expiresAt
```

Max30s, distinct fresh challenge. It reads actual current native owned check,
fresh provider checkpoint and durable journal; no check publication, settings,
window or merge mutation in health GET. Pending negative/unknown means not PASS.
Key is enrolled separate B-host signer, not semantic IAA or owner key. Guard
independently verifies health, current provider state, actual B record and all five
App-bound checks; a cached native PASS alone cannot prove the host is available.

Guard `prepare-window` requires held custody and exact prepare control; returns
only `eligible_for_owner_window_review`, never opens it. Owner separately approves
and opens PR-only window, then `inspect-open` requires actual window and exact
release control. Both require two stable authenticated native/check/provider/
health snapshots, full actual CodeQL workflow/jobs/analyses/open alerts, exact
synthetic merge parents/ref/categories, unchanged CodeQL source/rules and every
current unresolved diagnostic outcome passing. Reuse old exported read-only
CodeQL helper without importing old User/CODEOWNERS eligibility requirements.

Successful brief binds exact candidate/config/source/admissions/current state,
expires no later than60s or any input/control expiry, and always has
`merge_authorized:false`, `activation_authorized:false`, `live_authority:false`.
Owner makes a separate exact-head conditional merge decision. No module exposes
merge, ruleset update, window-open or bypass operations.

## Operational contract and mandatory tests

This changed final-G1 contract is PROPOSED, not approved for activation. Native B
failure is an actual required-check hold after observation/publication. Delivery
and API access are asynchronous: outage may leave old PASS until observed; no
zero-delay unobserved-failure guarantee. Before opening, fresh guard/B health must
pass. During window any outage/counterevidence/uncertainty requires owner to close
and verify custody immediately; if GitHub itself is unreachable, do not merge.
Human-protocol window is not a GitHub atomic custom predicate or native TTL.

QA must exercise real signatures/JWT/OIDC/default HTTP/native Git/check state,
not approved/proof callbacks: five-check AND/source spoofing; PASS->REJECTION;
stale/replayed/changed head/base/config/issuer; key/instance/custody overlaps;
missing/corrupt/restarted journal; duplicate checks, partial creates/PATCH failures;
expired/replayed grant and hold resurrection; B/provider/API outage before/during
window; native policy drift; unknown/incomplete credentials; actual CodeQL alerts,
failed analysis/jobs/diagnostics/synthetic merge mismatch; host/health transport
deadline/SSRF/no forwarding; null enrollment; read-only guard capability audit.
Hosted native ordering/source/rejection/duplicate/outage cases must later run
against real providers. No fixture fills that operational acceptance hold.

## Exact acyclic routing and proof clarification before RED

Pipeline order is B semantic/native PASS first; source router verifies independent
B/current semantic data and genuine objective mechanics; A verifies those jobs,
signed OIDC and B; guard verifies all five plus CodeQL/health. The router NEVER
requires A checks or the jobs it is helping produce. B first PASS never requires
A success. Native policy observation checks rules, not a pre-existing all-green
status set, so commissioning has no publication cycle.

Protected selector exact schema is
`{schema:"apgi-g1n-selector-v1",mode:null|"native-v1",enrollment:null|ConfigTemplate}`.
Null/null is the sole legacy state; absence also delegates legacy. Unknown/partial
configured state fails. ConfigTemplate is the exact Config above EXCEPT it omits
`selectorSha256` and omits `core.sourceSha`. The router derives source from the
authenticated real target-event base/OIDC source, verifies actual protected checkout,
and inserts the exact protected selector blob SHA256. It never reads selector
from candidate head or environment, never takes a mode argument and never falls
back after a configured-native validation error. External runtime Config must
equal the resulting protected-source derived enrollment, including exact App/
key/root/workflow identities. No selector stores a hash of itself, its containing
commit, the whole materialized Config or a later control packet. Workflow hashes
may be in the template because YAML does not embed its selector hash.

Inventory and hosted proof are NOT part of Config or selector. Detached owner
controls refer to them only after their separate immutable Git objects exist.
Inventory sourceDigest is H(canonical `{identities,automation,unknowns}`), excluding
the wrapper's own digest/commit and all Config/control references. Its row evidence
references are separately captured collector records, never this inventory blob.
Hosted proof record exact schema:
`{schema:"apgi-g1n-hosted-v1",repositoryId,sourceSha,configDigest,apps:{formalApp,assuranceApp},cases:[{id,subjectDigest,observedAt,evidence:[{commit,path,sha256}]}]}`.
It binds the already materialized Config, which contains no hosted proof pointer;
later owner prepare/release controls bind both, so there is no self-hash/Git cycle.
Commission hostedProofRef must be null; prepare/release require the actual complete
record. All references are regular bounded immutable Git data, not arbitrary URLs.

Frozen mandatory hosted case IDs (exactly one captured case each):

1. `five-check-app-source-conjunction`
2. `same-head-pass-to-rejection`
3. `missing-b-and-wrong-source-denial`
4. `duplicate-owned-check-denial`
5. `partial-publication-recovery`
6. `cold-corrupt-state-denial`
7. `head-base-policy-epoch-advance`
8. `same-sha-cross-pr-denial`
9. `provider-revocation-and-replay`
10. `b-health-outage-before-window`
11. `outage-during-window-owner-close`
12. `held-custody-no-bypass`
13. `owner-pr-window-no-direct-push`
14. `codeql-analysis-alert-diagnostic-block`
15. `owner-credential-quarantine`
16. `protected-router-legacy-native`
17. `oidc-source-run-attempt-replay`
18. `conditional-head-owner-protocol`
19. `actual-check-update-ordering`
20. `health-origin-and-deadline`
21. `public-billing-codeql-preserved`

This is a required observed-evidence inventory, not a Boolean admission shortcut.
Actual source/API/current-state checks still execute and reject independently.

Pure packet API byte fields are canonical detached inputs. `inventoryBytes` and
`hostedProofBytes` come from the independently immutable-read owner-control refs;
hash and schema must match those refs before data is accepted. Hosted bytes are
null only for commission. `admittedAt` is null for fresh closed admission; historic
verification may supply only the immutable already-published admission timestamp
independently authenticated by the default guard, never request-selected age.
The pure verifier returns transcript data; actual native/API truth belongs to the
default adapters. Current G1-N owner grant and registry/key validity use `now` even
when the core semantic packet is rechecked at historical `admittedAt`.

Core phase binding is historical and explicit: a core G1-R semantic bundle signs
its actual admitted HELD nativeDigest. New admission verifies that against the
actual held snapshot and records it immutably before publication. Open-window
inspection re-verifies the original packet at its recorded admission timestamp,
retains that historical held digest, and independently verifies current registry/
key/revocation state, current provider/B health, exact current window payload and
G1-N owner release control. Derive expected held counterpart from the current
validated policy/subject by substituting only the exact held custody template and
effective rules; it must match the recorded admission digest. Never call the
historic held digest current window state; never create fresh admission while a
window is open. Current-state/provider/release-control expiry is checked now, not
at the historical timestamp. No local flag bypasses any layer.
