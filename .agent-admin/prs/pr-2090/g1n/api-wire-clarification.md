# G1-N literal API/fixture clarification

This fixes serialization and constructor names for the already approved finite
architecture; it adds no authority. QA may compute all expected hashes independently.

`NativePublisher({role,config,bundleBytes,controlBytes,stateDirectory,privateKey,healthPrivateKey,fetchImpl})`;
role is formal or assurance. `NativeJournal({directory,role,configDigest,sourceSha})`
uses native-journal.json, native-journal.lock, native-journal.next, exposes validated
`.value`, `save()` and `close()`. Publisher `.journal` exposes that journal for
owned state tests. No credentials or private keys appear in journal data.

`nativePlan(config)` returns exact keys baseline, overlay, custodyHeld,
custodyOwnerWindow. Baseline clones frozen baseline.ruleset_payload and changes
only four formal integration IDs to A. Every new ruleset is branch/active with
conditions `{ref_name:{include:["refs/heads/main"],exclude:[]}}`.
Overlay name is `APGI G1N assurance overlay`, bypass[], rules in this order:
creation, deletion, non_fast_forward, required_status_checks. Last parameters:
strict_required_status_checks_policy true, do_not_enforce_on_create false,
required_status_checks in existing four-context order bound A then independent
context bound B. Custody name `APGI G1N owner custody`, rules `[{type:"update"}]`;
held bypass[], window bypass exactly owner role5/pull_request. NativePlanDigest is
H(canonical full plan). Current native normalized state otherwise uses the prior
finite G1-R snapshot map and ordering, with these exact G1-N payloads.

Native check output.summary is canonical JSON with exact keys:

```text
{schema:"apgi-g1n-check-v1",role,certificate,certificateSha256:H}
```

Certificate exact fields:

```text
schema:"apgi-g1n-admission-v1",role,subject:G1RSubject,
configDigest:H,bundleDigest:H,heldNativeDigest:H,inventoryDigest:H,
commissionControl:G1NEnvelope,admittedAt:TIME,providerSequence:N,
verdictDigest:H,runs:[{workflowId,path,runId,attempt,runNumber,proofSha256,jobsSha256}],
admissionId:H
```

AdmissionId is H(canonical certificate with admissionId omitted). Therefore no
self-hash. CertificateSha256 hashes full certificate. External ID is
`g1n:<admissionId>:<context>`. Formal runs has exactly the three verified workflow
records; assurance runs is empty. All four A checks carry the same certificate;
B has its own role certificate. Guard requires same subject/config/bundle/held
digest/inventory/commission grant/verdict cohort, not identical A/B role hashes.
Historical commissionControl is embedded to reverify its genuine signature at
admission time; prepare/release control is separate and current. New admission
requires current-time unexpired packet/control and actual held custody. Existing
unchanged admission may be rechecked historically only as specified in architecture;
current key/provider/revocation/owner release controls remain current-time checks.

CheckDigest for health is H(canonical exact public map
`{id,name,head_sha,appId,status,conclusion,external_id,summary,started_at,completed_at}`).
AppId comes from actual check.app.id; summary is raw output.summary. No opaque API
metadata is silently hashed or substituted. Only actual matching source records
can supply this map; duplicate/unknown/current mismatch refuses.

Health GET fixed query keys: nonce, subject (H subject), config (H config).
`health(nonce)` returns `{schema:"apgi-g1n-health-v1",payload,signature}` using
the fixed health domain and B-host key. For PASS, checkId and providerSequence are
positive and all digest fields non-null. HELD/UNKNOWN may use null checkId,
checkDigest, semanticDigest and providerSequence, never PASS with unknown values.
SemanticDigest is H(canonical detached core bundle), equal to certificate bundleDigest.
Health may durably record observed sequence/negative hold to prevent rollback;
it must not create admission, publish checks or mutate GitHub/native controls.
JournalDigest covers stable security state, excluding nonce/transport observation
timestamps. Fresh negative/unknown cannot disappear through a read-only shortcut.

`routeSource({role,environment,fetchImpl})` defaults environment to process.env.
CLI only `--role` one of gate, stop-and-fix, cs2, actor, iaa, self-modification.
Actual protected Git selector and authenticated target-event/base derive config;
no caller config/mode selection. Source fetches detached signed packet from fixed
formal-host-origin GET `/v1/g1n/evidence?subject=<H subject>`, no token forwarded.
Formal evidence origin is strictly `new URL(config.identityAudience).origin`
from the exact owner-enrolled protected selector/config, after canonical HTTPS,
no userinfo/port/fragment and public-address transport validation. It is never
derived from candidate/request/environment/response data or B's healthOrigin.
Response exact `{schema:"apgi-g1n-source-packet-v1",bundle,control}` canonical JSON.
It exposes only that canonical signed packet, never journal/private config/keys,
read tokens, raw account-wide inventory or owner screenshot/collection metadata.
Control inventory refs target a separately approved sanitized repository-scoped
public Git record; private root collection artifacts are not published by this API.
Formal host can serve packet/identity before formal checks succeed; no cycle.
Default legacy invokes existing fixed evaluator path/role, preserving credential
handling; configured-native invalidity never falls back. Genuine mechanical jobs
and artifact/scope/format checks remain; only inapplicable native User semantic
verification is replaced. Unsupported protected-contract authority is refused,
not inferred from owner or IAA role names.

Inventory identity scope/consumers are nonempty bounded string arrays, issuer and
custody bounded strings or null (null always unresolved), evidence nonempty arrays
of immutable `{commit,path,sha256}` refs. Automation operation is merge/admin/write/
read; state quarantined/not-applicable/unknown/active. Unknown issuer/scope/custody,
unknown list entries or active unattended owner merge/admin means no admission.
No Boolean complete/quarantine flag establishes truth. Hosted case evidence uses
the same reference arrays and exact case IDs from architecture.

Prepare-window expects native aggregate BLOCKED under unconditional held custody;
that stage is only owner-window-review advice, not release eligibility. It still
verifies all known checks, CodeQL analyses/alerts and diagnostics. Inspect-open
requires actual window and native CLEAN/MERGEABLE, reviewDecision null or APPROVED
(no human reviewer required); changes-requested/review-required/unknown refuse.
Every final brief still has no merge/activation/live authority and is bounded by
current controls, health/provider validity and at most60 seconds.
