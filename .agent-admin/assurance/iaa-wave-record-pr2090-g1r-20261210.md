# IAA Wave Record — PR2090-G1R-20261210

## PRE-BRIEF

**Producer**: `/root/g2_implementation_independent_review`, separate non-producing source/design reviewer applying the existing independent-assurance-agent prebrief requirements.
**Wave / work item**: PR2090-G1R-20261210.
**PR**: 2090, branch `codex/isms-gates-bootstrap-20261209`, target `main`.
**Date**: 2026-12-10, Africa/Johannesburg.
**Submitted pre-build head**: `35c0679d6cd8f8a6ccb7a5e6e25cd1ce1aca3859`.
**Historical starting reviewed head**: `cd00c379ded1c1cf11a5580ad3ed56a14162a507`; not the current pre-build submission.
**Wave task list**: `.agent-admin/prs/pr-2090/wave-current-tasks.md` (authoritative).
**Architecture**: `.agent-admin/prs/pr-2090/g1r/implementation-plan.md`.
**Authority**: direct owner G1-R implementation/review instruction, recorded in `docs/security/activation/pr2090/owner-g1r-decision.json`; bounded authoring appointment in `g1r-work-record.json`; `IAA_PRE_BRIEF_PROTOCOL.md` and existing IAA contract.
**Status**: PRE-BUILD REQUIREMENTS ISSUED; source/design prebrief only.
**Ceremony admin appointed**: not specified in the resolved current task record; no appointment inferred.

This record grants no live/runtime/native IAA authority and is not an ASSURANCE-TOKEN, final acceptance, merge approval, runtime-isolation attestation or chronology waiver. Parent CS2 explicitly authorized this review-only canonical artifact; Foreman may commit it verbatim before QA-builder appointment. No implementation, test, agent-contract or canon artifact was produced by this reviewer.

### Scope and architecture assessment

The additive candidate verifies signed role/runtime/verdict and owner-control evidence, then performs a CLOSED-ONLY READ-ONLY assessment. Existing G2 native-User routes and all their refusals remain unchanged. A1a is deferred; only APGI-cmy is an authorized GitHub user. No App registration, credential creation, provider enrollment, host, native-policy change, check publication, owner window, deployment, merge or activation belongs to this wave.

The proposed architecture is suitable for bounded QA-to-RED and implementation against the proof requirements below. It is not a viable release mechanism yet: actual trusted provider enrollment, signing custody/isolation, current native independent rejection and outage handling remain unprovisioned or unresolved. The candidate must express those gaps as typed refusals and must never expose a release-capable switch. Existing role Markdown, a bot account, COMMENT_ONLY agent configuration, GitHub OIDC without a semantic role claim, and `MATURION_BOT_TOKEN` references cannot establish authenticated role or isolation.

### Per-task assurance declaration

| Task | Trigger and overlays | Required delivery evidence / phases |
| --- | --- | --- |
| G1R-IDENTITY | Gate-control security; ambiguity treated as mandatory CI_WORKFLOW. PRE_BRIEF_ASSURANCE, CI_WORKFLOW substance, GOVERNANCE_EVIDENCE, SIMPLIFIED_ADMIN_ASSURANCE, STRICT_MERGE_POSTURE | Preflight/governance/source/test/handover evidence; frozen exact envelope, registry, attestation, verdict schemas and API; QA-to-RED before production source; real-signature positive and negative tests; independent source/risk review |
| G1R-CONTROL | Same gate-control classification and overlays | Exact owner-custodied signed closed-purpose grant verifier; schema and binding matrix; independent tests for wrong signer, custody overlap, purpose, subject, inventory, config and time; no self-review or actor-login substitute |
| G1R-CLOSED | Same gate-control classification and overlays | Default integration path exercising immutable source and authenticated held-native reads; race/error/transport tests; output and executable authority audit proving no publication/window/release/merge/activation; byte comparison of preserved old routes |
| G1R-REVIEW | Source/design assurance and evidence-integrity review | Frozen candidate Git/blob hashes; independently recomputed scope; producer RED/GREEN and Foreman QP evidence; independent adversarial/default integration logs and acceptance matrix; exact remaining external proofs and approvals |

The wave changes gate/admin code, not product UI/database behavior. No app learner-journey or deployment completion is claimed. UI cache/session/RLS patterns do not substitute for relevant gate anti-regression tests. If scope touches products, contracts, canon, workflows, policy or shared knowledge, stop for classification and prebrief amendment before that work. Existing whole-PR requirements and unresolved failures remain outstanding; this record classifies the new wave, not all earlier PR2090 changes.

### Mandatory proof and negative-test matrix

1. **Protected trust and canonical bytes.** Freeze schemas and domain labels before RED tests. Trust root fingerprint, protected registry digest/source and expected repository/subject come from independent deployment enrollment, never the request/PR/evidence being evaluated. Reject self-selected or accompanying roots, unauthenticated registry revisions, unknown/revoked keys/providers/roles, duplicate/unknown fields, non-canonical/ambiguous JSON, unsupported Unicode/number values, oversized/deep/invalid encodings and non-Ed25519 or malformed keys/signatures. Test cross-domain, cross-artifact and cross-version signature substitution. Canonicalization must be independently specified and exercised, not implementation-mirroring fixtures.
2. **Semantic identity and complete producer closure.** Registry authenticates exact role contract, canon and source digests, provider identity, public signing keys and custody boundaries. Provider-signed attestation binds exact runtime, invocation, session, role, repository, PR/head/base, workflow/job/run/attempt and evidence/subject nonce as applicable. Require complete known producer provenance, including all builders, author/committer/creator/pusher or other contributors admitted by the model; reject unknown/omitted producers. IAA signer, runtime/session and credential custody must be independent of every producer and owner-control/publisher custody. Different public keys alone do not prove this. Reject shared custody, self-attestation, unsigned flags and attacker-selected provider callbacks. A provider's genuine attested semantics must support the claimed role/isolation; otherwise refuse enrollment.
3. **Verdict freshness and anti-replay.** Independent IAA signature covers the full exact candidate/evidence/producer closure, verdict, identity and issuance/expiry. Reject wrong PR even with identical SHA, wrong base epoch/head/source/config/registry, run or attempt, future/stale/overlong/ill-ordered timestamps, wrong nonce/grant and duplicate/conflicting identities. Define whether identical read-only reinspection is allowed; it cannot consume/renew an admission or create authority. Provider/key revocation, newer rejection, unknown latest state or outage must defeat any historical PASS. Test reordered responses and PASS-before-rejection, not only a direct REJECTION fixture. A historical signed PASS must never prove current absence of rejection.
4. **Owner control is distinct authority.** Owner-enrolled signature must bind purpose `closed-commissioning`, owner/repository/PR/head/base/source, exact registry/config/credential-inventory/evidence digests, issuance/expiry and unique grant identity; bind any relevant run/attempt/nonce or state epoch unambiguously. Grant signer/custody cannot overlap runtime producers, reviewer or publisher. Reject owner signature used as IAA verdict, automation/account-login assertion used as owner intent, unsigned inventory/host-proof flags, extra permissions/purposes, stale grant or grant for different normalized bytes. A future owner key is not created by this source implementation.
5. **Real immutable source and held state.** Production default path must derive exact immutable Git blob bytes/mode/ancestor paths and current native held state from bounded authenticated provider reads, not `held: true`, supplied observation objects, fixture dependency injection or payload callback success. Verify repository and PR identity, actual head/base, branch target and complete relevant effective ruleset/policy/bypass/custody state. Reject missing/duplicate/incomplete/paginated-unfinished/error/malformed data; symlinks, mutable branch-path substitutions and changed policy/source bytes. Compare head/base and held state around the assessment to catch races; bound duration and freshness from trusted observation time. Unknown current native rejection/outage proof remains an explicit unresolved refusal, never an implicit successful release condition.
6. **Transport confinement and failure behavior.** Only fixed allowlisted HTTPS provider routes and methods, bounded request/response/pagination/time, no cross-host redirect/token disclosure, no arbitrary URL/configured mutation client, no local private signing-key read or shell/CLI execution. Secrets must not appear in evidence/logs. Tests must inspect actual default transport requests and error returns, not replace the verifier with a stub. Network denial, partial data, timeout, rate limit and state change fail closed. A typed source-only diagnostic is allowed only if visibly unauthenticated and cannot be consumed as a trusted passing assessment.
7. **No authority capability.** No check publication, write-method transport, admission journal mutation, owner-window creation, release route, generic mode/enable flag, merge endpoint or automatic callback into old G2. All outputs, including valid-fixture assessment, keep publication/merge/activation/release authority false and identify unprovisioned runtime/native proof. If output is called authenticated, specify which input signatures/provider observations authenticate it; a plain JSON digest is not a runtime signature. No code path can convert closed assessment into old native approval or formal check success.
8. **Independent integration and anti-regression.** Exercise real signatures through exported default entry point and real fixed-route reader adapter with provider fixtures; separately verify default unprovisioned deployment refuses. Preserve exact old G2/runtime/issuer-policy/workflow/contract/CodeQL bytes. Show no new key/token/App/host/grant/branch-rule action occurred. Positive local tests prove verifier behavior only. Freeze source and evidence hashes before independent final review; changes require targeted re-review. No green local fixture or static review substitutes for actual hosted runtime isolation/native enforcement.

### Stage-readiness and builder appointment

This is a bounded gate/admin preparation phase, not a claim that a product Stage1–10 package is complete. Owner scope, current task context, architecture and independent risk/prebrief requirements are documented. Product UX/DB/wiring stages are not applicable to the unchanged product. Exact executable schemas/API and acceptance-to-test matrix still require freezing before test authoring; QA-to-RED, production implementation, Foreman QP, final independent review and all live acceptance are pending.

Foreman may appoint the bounded QA-builder only after this prebrief is committed and after freezing the schema/API/test matrix; that appointment permits test planning/RED within the explicit task-specific path grant, not production implementation. Production builder appointment follows evidenced RED and the same frozen architecture. The `g1r-work-record.json` is the direct task-specific script authoring scope; missing historical generic appointment references or existing contract scope do not authorize broader changes. No new appointment is backdated.

Required handover artifacts: current task/checklist and append-only wave record, frozen architecture/schema/test matrix, recorded builder appointments and exact changed-path list, raw pre-source RED and post-source GREEN logs, Foreman QP, independent frozen-source/negative/default integration review, acceptance-criteria matrix, preserved old-file hashes, credential/provider/native-proof gap inventory and remaining approvals. Paths for new test/source evidence must be declared by Foreman before appointment and remain in the authorized wave scope.

### Independent risk challenge

- Largest failure: a source-only PASS is treated as native release authority. Prevent through closed-only API/output and complete absence of publication/window/merge transports.
- Most likely compromise: caller chooses root/registry/provider or omits a producer. Prevent through independently enrolled protected inputs, exact provenance closure and adversarial substitution tests.
- Most likely temporal failure: cached PASS survives rejection/revocation or racing head/base/custody changes. Require current signed/provider state and before/after observation checks; otherwise refuse.
- Proof gap tests cannot solve: actual hosted identity, key custody and independent outage/rejection semantics. Keep separately typed and unprovisioned; no activation approval is inferred.
- Whole-PR risk: new preparatory chronology is mistaken for remediation of earlier gates. Preserve historic failures/holds and require formal current-head checks separately.

### Governance loading and provenance

IAA contract was read first. Required Tier2 index, core invariants, trigger/overlay tables, functional registry, contract audit standard and relevant FAIL-ONLY-ONCE/niggle rules were loaded. IAA, prebrief, three-tier and handover Tier1 Git-blob SHA256 values matched their current CANON_INVENTORY entries; all 220 inventory hashes have valid non-placeholder SHA256 shape. This checks the four loaded Tier1 blob bindings, not an assertion that every canon's content was rehashed.

CORE020/021/026/027, A016/022/033/036/037/039/040/041/042, prebrief chronology, evidence-type integrity and strict merge posture apply. Current contract and prebrief canon require the wave-record-only carrier; older Tier2 example standalone filenames are not used. No formal contract-integrity/full required-check verdict is issued by Phase0. Formal/native IAA acceptance, ADMIN_PASS/JOB_PASS for the whole PR and MERGE_READY remain unclaimed and held.

## Declaration

These are the source/design handover acceptance requirements for the scoped new wave. Meeting them is necessary but does not grant an assurance token or owner/live release approval. The reviewer retains independent intelligence-led assessment and may identify further defects in the actual implementation. Material scope or authority changes require an append-only prebrief amendment and independent review before implementation.

**Reviewer record identifier**: PR2090-G1R-20261210-PREBRIEF-SOURCE-REVIEW (not a formal IAA token).

### Reviewed artifact LF SHA256 bindings

- `.agent-admin/prs/pr-2090/wave-current-tasks.md`: `78f597cb509a3f4dba2f03d73a73b633fbd3138585fc8214d17d287c8a95152e`.
- `.agent-admin/prs/pr-2090/g1r/implementation-plan.md`: `1e31c03d69ffba8788e64cd29e56bff259c984c59cd905877c2b94a7d766eb21`.
- `docs/security/activation/pr2090/owner-g1r-decision.json`: `1265083b9b5a507d6a8af0be6875f1068f7f12a4bf0a162828721635460e902d`.
- `docs/security/activation/pr2090/g1r-work-record.json`: `7f68f3705554035aebd876939ee8fee87dbcb0b57c7e7de933566f0c24949e3d`.
- `docs/security/activation/pr2090/SINGLE_ACCOUNT_ASSURANCE_DESIGN.md`: `2620d38a913fc88bf375b4db0d0636c1ada8b8b10e92f1207ff86a31a7419f5a`.

### PRE-BRIEF Amendment 1 — interface binding before builder appointment

Date: 2026-12-10. Current pre-build HEAD remains `35c0679d6cd8f8a6ccb7a5e6e25cd1ce1aca3859`.
Foreman expanded the reviewed architecture after the initial binding with `Frozen public interface and encoding`; current architecture LF SHA256 is `1e31c03d69ffba8788e64cd29e56bff259c984c59cd905877c2b94a7d766eb21` (supersedes only its initial hash, not the initial prebrief requirements).

Reviewed proposed additive `formal-g1r-evidence.cjs` and `formal-g1r-closed.cjs` interface: pure `verifyClosedEvidence(...)` never claims authenticated native truth; default `inspectClosed({manifest, token, fetchImpl})` constructs the existing bounded read-only provider API, with only HTTP-boundary test injection. The external manifest pins trust/source; registry and bundle are immutable regular Git blobs; exact full authenticated native commits and effective held custody are derived by the inspector. No registry-containing-commit SHA self-reference. No durable global latest-verdict/anti-replay claim in an ephemeral inspector; those missing capabilities stay typed holds and release remains impossible. This bounded observational limitation is consistent with the closed-only scope, not a waiver for future release.

Before RED source, freeze exact payload field/type/limit schemas and canonical domains in the QA plan. Define acyclic transcript layers: a verdict/control signature cannot hash a bundle including its own eventual signature or containing commit identity. Define native digest over stable security state with provider observation times bound separately, so two genuinely identical security snapshots can compare while clock readings differ. Do not normalize away actor permissions, PR commits/head/base, effective rules, bypasses or custody. Check default unprovisioned null trust fields, manifest symlink/reparse/source-control location rejection at the CLI, strict dedicated read-token handling, no fallthrough to a writable old transport, all before/after observation failures and actual transport allowlist behavior.

No blocker to bounded schema/test planning under these obligations; test authoring starts only after Foreman freezes the exact schemas/API and commits this wave record. No final source/test result or native acceptance is asserted.

### PRE-BRIEF Amendment 2 — frozen detached transcript and challenged current state

Date: 2026-12-10. Actual current pre-build HEAD: `35c0679d6cd8f8a6ccb7a5e6e25cd1ce1aca3859`.
The following finite contract and architecture supersede the old interface and bundle-location descriptions in the initial prebrief/Amendment1. They do not supersede the closed-only authority boundary or the remaining live-proof holds.

- Architecture LF SHA256: `d00f62924116cdd230f1205f39831b92df8708f0bc6f7a1efd863114954138c2` — `.agent-admin/prs/pr-2090/g1r/implementation-plan.md`.
- Finite wire contract LF SHA256: `e434644cc62033529cdf51bbca49b9b6a2117f62768d7adf84f228fd395ae2e3` — `.agent-admin/prs/pr-2090/g1r/wire-contract.md`.

**Acyclic transcript confirmed.** `inspectClosed({manifest,bundleBytes,token,fetchImpl})` receives a separate canonical untrusted detached bundle; CLI is `--manifest-file PATH --bundle-file PATH`. The protected manifest has no bundle selector/path/commit/hash. A bundle naming exact candidate head is never stored in that head, eliminating the impossible own-head hash dependency. Source registry is read at exact sourceSha and excludes its own containing SHA/self-digest. Transcript order is immutable source/registry and subject; provider-signed runtime/provenance plus supporting head-bound evidence; evidenceDigest; distinct IAA verdict including the actual stable nativeDigest; owner grant over prior digests/config/nativeDigest; then fresh provider checkpoints over subject/control/verdict. No downstream envelope/signature is an input to its own digest. The finite verdict schema now explicitly includes nativeDigest; both IAA and owner assertions must equal independently observed native state.

**Latest-state proof is concrete but bounded.** The default inspector performs two independently freshly challenged GETs to the exact externally enrolled HTTPS provider origin/fixed path. A cryptographic fresh nonce per request, exact subjectDigest/controlDigest, enrolled provider signature, ledgerId/stateStoreId, owner/manifest minimum sequence, currentVerdictDigest, status, revocations and validity are all checked. Both reads must report the same logical latest state and sequence around two complete native snapshots. Unknown/latest REJECTION/REVOKED, revoked used signer, wrong nonce/verdict/control/ledger/store, stale/future or overlong checkpoint, lower sequence, changed second state and outage refuse. A challenge signature authenticates that provider's current statement; it does not prove the external ledger's honesty, durability, anti-rollback custody or genuine runtime isolation. Those external capabilities remain unprovisioned mandatory evidence; a process-local cache cannot substitute.

**Default transport and immutable inputs.** GitHub uses the bounded fixed-route GET reader; provider production requests use built-in HTTPS with normal certificate/SNI verification, no proxy, redirect, authentication, GitHub token or custom headers. Resolve all public IPv4 addresses, reject private/reserved/mixed answers, pin selected address to prevent DNS rebinding, and refuse IPv6-only until separately reviewed. Bound response/timeout/inspection, canonical fatal-UTF8 parsing and strict schema. Before first await, deep-snapshot manifest and detached bytes; test caller mutation at real HTTP boundary. Both external input files must be regular, resolved outside source Git and OneDrive. Fixed baseline retains all CodeQL/code-quality/check and bypass fields; exact G1-R unconditional-update/deletion/non-fast-forward custody has no bypass actor or fictitious IAA/App identity. Unknown/additional/unmatched effective native state refuses. Native digest excludes changing clock metadata, never security fields; trusted times remain separately checked.

**Finite-schema tests now required before implementation.** QA-to-RED must exercise exact schemas/domains/limits through genuine generated Ed25519 signatures and default inspection, not mocked verdict/custody booleans. Include detached bundle/head/config cycle avoidance, every prior-layer digest substitution, same-SHA cross-PR/base/run/session provenance, complete real commit actor closure, current checkpoint nonce/rejection/revocation/sequence/outage behavior, before/after native races, DNS/redirect/token/method confinement and pre-await mutation. Real production network adapter confinement needs source inspection as well as HTTP fixture tests. A valid fixture returns only an observed closed assessment with all authority fields false and `G1R_NATIVE_REJECTION_OUTAGE_UNPROVISIONED`; no mode/flag/transport enables publication, owner window, release or merge. Default unprovisioned proposal must refuse.

**Inventory claim explicitly narrowed.** This closed-only wave does not implement or attest complete credential-authority inventory or quarantine. The earlier prebrief language requiring an inventory-specific signed acceptance field is not an implemented capability of this finite candidate. Full consumer/credential inventory, actual provider enrollment/isolation, native rejection/outage replacement and every final G1/A1/native acceptance gate remain hard external holds. This clarification authorizes no weakening of future operational requirements.

The two concrete prose/schema discrepancies found in review were reconciled before this binding: nativeDigest is now explicit in the IAA verdict; the plan no longer claims inventory-complete signed acceptance. No remaining pre-build blocker to Foreman's bounded QA-to-RED appointment after this record is committed. This is a source/design prebrief amendment, not final code approval, a formal IAA token, runtime proof or live authority.

### PRE-BRIEF Amendment 3 — exact native normalization and partial build fingerprint

Date: 2026-12-10. Current reviewed pre-production head: `72b7a652f80e75f639a2e2e15793a08a1fdf3599`.
Reviewed `.agent-admin/prs/pr-2090/g1r/native-digest-clarification.md`, LF SHA256 `48769e77713716863df10a9dba0fd3c9f44d837041be3384b678648dd6f53956`. Frozen architecture/prebrief commit is `70cc9b4034e144f69e53a021b525aa641cd34a99`; QA appointment commit is `72b7a652f80e75f639a2e2e15793a08a1fdf3599`. This records the actual new clarification; it does not backdate its availability to the earlier freeze or assert RED tests are already complete.

The explicit map covers repo identity/public/default/auto-merge, exact main source, PR number/head/base/creator/auto-merge, complete commit actor closure, full writable ruleset payloads and effective rules with their authenticated source ruleset identities. Commit order is actual complete API order; rulesets sort numeric ID; effective rows sort numeric source ID then canonical rule JSON while retaining every source row; payload arrays retain frozen order. Actual strict authentication, complete enumeration, repository/user/PR/open/unmerged/actor checks and exact held-custody/baseline/effective-rule validation must run for both snapshots before normalization. Omitted validity flags cannot bypass those validations because the normalized digest happens to match. Observation clocks, validity and elapsed-time bounds stay separately authenticated and checked; changing transport times cannot create a false native-state mismatch or hide a security-state change.

QA must compute this map/hash independently and test security-state mutations, ordering, duplicate/unknown or missing rules, incomplete commits, PR closure/merge and typed before/after failures. Do not import the production normalization helper into the expected-value fixture. This serialization clarification does not change the signed schema, enrollment assumptions or read-only closed scope, and introduces no additional authority.

`buildSha256` is explicitly only the ordered two-production-module byte fingerprint. It cannot attest the full loaded dependency graph, runtime, deployment image or actual signing custody. Full-image integrity, provider ledger durability, credential isolation/inventory and native independent rejection/outage enforcement remain unprovisioned external proof/approval holds. No runtime-complete output, successful publication, owner window or release claim is allowed.

No concrete pre-production blocker was found in this finite clarification. Its acknowledgment permits continuing the already bounded QA-to-RED sequence; production still follows evidenced RED, exact builder appointment and the frozen contract. Final source/integration review remains pending. This is review-only prebrief evidence, not a formal IAA token or operational acceptance.


### PRE-BRIEF AMENDMENT 4 — current PR2090 carrier consolidation — 2026-12-10

Recorded now: 2026-12-10 18:10:08 +02:00 (Africa/Johannesburg); UTC 2026-12-10T16:10:08+00:00.
Actual source/document head before this administrative repair: `6ca6d4c104f4a66ddd7e38b7b1f8a631da53fef8`.
This amendment is a CURRENT evidence-layout correction after implementation and
published CI. It was not created before G1-N QA or production and does not claim
retrospective pre-build chronology, a formal/native IAA token, acceptance of this
reviewer's own record repair, a gate waiver, merge, installation or activation.

The genuine published `WAVE-RECORD-COUNT-001` failure reported two newly added
wave-record carriers in PR2090. `IAA_PRE_BRIEF_PROTOCOL.md` Storage Location and
Pre-Brief Amendment require the original PRE-BRIEF to remain immutable and
amendments to stay in the sole canonical carrier. The existing G1-R record above
therefore remains byte-for-byte as this file's original prefix. The entire G1-N
record is reproduced verbatim below; its duplicate active carrier is removed
only after preservation. There is no separate standalone active prebrief appendix.

#### Phase index and preserved chronology

- G1-R: the immutable original declaration and Amendments 1–3 above remain the
  historical closed-only phase requirements, not current G1-N release capability.
- G1-N: the preserved declaration and all four amendments below retain their
  original scope, dates, source bindings, pre-build acknowledgments and subsequent
  review obligations. Its latest Amendment 4 supplies the previously reviewed
  G1-N cadence requirements. This consolidation changes no substantive requirement.
- Original G1-R carrier: `.agent-admin/assurance/iaa-wave-record-pr2090-g1r-20261210.md`; LF SHA256 `ade0b4eaddb9919c62fa580e1a466e846ccdf27af1259d14e0b13019dde7dc9e`;
  original disk-byte SHA256 `ade0b4eaddb9919c62fa580e1a466e846ccdf27af1259d14e0b13019dde7dc9e`.
- Original G1-N carrier: `.agent-admin/assurance/iaa-wave-record-pr2090-g1n-20261210.md`; LF SHA256 `25fe86b47d786574d6a25fb2c85a8f94374aa109434bf15f889debac4df68984`;
  original disk-byte SHA256 `25fe86b47d786574d6a25fb2c85a8f94374aa109434bf15f889debac4df68984`. Original bytes and failed CI log
  are also archived privately outside Git/OneDrive under
  `g1n-source-review-20261210/wave-record-consolidation-20261210`; original
  commits remain in Git history. Historical old-path references are provenance,
  not a second current carrier.
- Current wave task/checklist: `.agent-admin/prs/pr-2090/wave-current-tasks.md`.
  This existing file is the single current PR2090 assurance carrier for both phases.

Original G1-N path commit chronology (recorded author timestamps, not new claims):

```text
7d673d997424059272e9fe45d04aeebd99761bb0 2026-12-10T17:26:14+02:00 Freeze reviewed API cadence and cooldown plan before QA
29cebabd2f952dbf29b2ebd37b3680e9ec34643c 2026-12-10T16:33:34+02:00 Preserve clock checkout and supervised staging regression evidence
222bc99309213c3511d32f1fdb15490818c453be 2026-12-10T15:48:39+02:00 Freeze reviewed G1N serialization and protected source transport
0e0b57a2edd7d35dff6b6801fb8c4aa7207684ff 2026-12-10T15:36:38+02:00 Record bounded G1N native integration prebrief before QA
```

The owner's source implementation/review instruction and root's bounded
review-artifact appointment permit this reversible administrative preservation
repair. They do not authorize changing governance/canon, source, tests, checks,
settings, credentials, runtime authority, or substantive earlier evidence. All
unresolved G1/A1/A2/A3/A4, inventory/custody/hosted and whole-PR ceremony holds
remain unchanged. Actual re-run CI is separate subsequent evidence. ISMS stays
public; billing and CodeQL settings are unchanged; A1a remains deferred.

#### Complete verbatim historical G1-N declaration and Amendments 1–4

The fenced transcript starts immediately below. Its complete original disk bytes
are preserved between the fence markers (including its existing final newline).

`````markdown
# IAA Wave Record — PR2090-G1N-20261210

## PRE-BRIEF

**Reviewer**: `/root/g2_implementation_independent_review`, independent non-producing source/engineering review instance applying the existing IAA prebrief contract.
**Invocation**: Foreman `/root/g1r_foreman`, PRE-BRIEF for PR2090-G1N-20261210.
**Date**: 2026-12-10, Africa/Johannesburg.
**Current submitted head**: `baa94f37813b8fde5b77d80c77d81e1b7d826cbf`.
**Authoritative task record**: `.agent-admin/prs/pr-2090/wave-current-tasks.md`, active G1N phase; appended old G1R task record is historical only.
**Architecture**: `.agent-admin/prs/pr-2090/g1n/architecture.md`.
**Direct owner decision / bounded path appointment**: `docs/security/activation/pr2090/g1n-owner-decision.json`.
**Ceremony-admin appointment**: not specified in current task record; none inferred.
**Status**: finite source/engineering acceptance requirements issued before QA/build; not final assurance or an operational appointment.

The IAA contract was read first for this invocation. Existing loaded Tier1/Tier2 independence, prebrief, core evidence/zero-partial-pass, evidence-type, trigger and CI/admin overlay requirements remain applicable. This reviewer produces no implementation, tests, workflow or policy edits. Only the canonical prebrief and external review evidence are produced. No formal ASSURANCE-TOKEN, native IAA acceptance, source-installation approval, live grant, merge or activation is issued.

### Scope and approval boundary

The new objective is an actual prospective native publication/rejection/release-brief integration, plus truthful credential inventory. It is not another closed-only foundation and cannot reinterpret G1R's all-false outputs as release authority. Six additive G1N modules, their QA fixtures/tests, G1N documents/proposals, a new protected selector and exactly three named protected workflow routing changes are authorized for source implementation/review. G1R/G2 modules, existing role contracts, all other existing runtimes/policies/canon and CodeQL workflow/settings remain unchanged.

Only APGI-cmy and existing AI roles are proposed. A1a is deferred. No actual App/key/token/grant/host, paid service, quarantine/revocation execution, native setting, privacy/billing change, merge or activation is authorized. Unknown existing credential metadata remains a live admission hold. The planned asynchronous owner-supervised liveness/rejection contract differs from instant native rejection/TTL assumptions and needs separate exact final-G1 operational approval and hosted proof. This prebrief does not approve those future semantics for activation.

### Qualifying tasks and evidence model

| Task | Classification and overlays | Required handover evidence |
| --- | --- | --- |
| G1N-EVIDENCE-CONTROLS | CI_WORKFLOW / gate security; PRE_BRIEF_ASSURANCE, GOVERNANCE_EVIDENCE, SIMPLIFIED_ADMIN_ASSURANCE, STRICT_MERGE_POSTURE | Frozen exact schemas/transcript DAG; canonical domain/key/identity/purpose/time tests; immutable registry/inventory/hosted-record bindings; explicit partial image-integrity limits |
| G1N-TWO-PUBLISHERS-JOURNAL | Same | Real App JWT/token/identity and GET/POST/PATCH paths through HTTP-boundary fixtures; A/B separation; durable serialized journal; pending-before-success and failure-after-PASS/restart/partial-write probes |
| G1N-SOURCE-ROUTER | CI_WORKFLOW, same overlays | Exact three workflow diffs; protected-base selector/evaluator/source trust; no circular job dependency; default legacy behavior; unchanged genuine mechanical checks; YAML and runnable workflow/router tests; no PR code execution |
| G1N-HEALTH-GUARD | Same | Default real read-only native/check/provider/health/CodeQL integration; both stages; exact same-App/per-PR record conjunction; freshness/races/outage/expiry tests; absence of merge/window/update mutation capability |
| G1N-INVENTORY | Gate/security evidence, same integrity/admin overlays | Root read-only issuer/consumer inventory with immutable evidence references, unresolved unknown rows and explicit collection boundaries; separate inventory reviewer; no completeness/quarantine claim without actual metadata |
| G1N-INDEPENDENT-REVIEW | Source/engineering assurance only | Producer RED before implementation, GREEN raw logs, Foreman QP, frozen exact source/workflow/policy hashes, separate non-producing source/integration and inventory reviews, acceptance-to-evidence matrix, remaining exact operational decisions |

This is gate/admin work. Product UI/cache/RLS/learner-journey tests are not substitutes for the actual gate behavior under review. Every genuine current required mechanical check and unresolved whole-PR chronology/CodeQL/PIT/key obligation remains in force. No historical first-implementation or delegation chronology is repaired by this new wave.

### Finite pre-RED exactness requirements

1. **Acyclic execution pipeline.** Protected router verifies semantic/owner commissioning/current held policy/source identity and genuine mechanical results without depending on the A checks or completed job it helps create. B independently verifies semantic/current held evidence without depending on A success. A requires completed actual source jobs/OIDC plus current B PASS. Guard requires all five exact App records, CodeQL, fresh B health/provider state and stage-specific owner control. Test successful first commissioning from no checks to B then A; source routing must not deadlock or bless itself.
2. **Acyclic protected selector and record binding.** Freeze the exact protected-selector schema and trust/lookup path before QA derives signed fixture bytes. Config contains selectorSha256, so the selector cannot also require its own whole-config digest or embed a config containing its own commit identity. Expected source comes from authenticated protected event/OIDC, not a self-declared containing SHA. Selector must independently establish the enrolled root/App expectations; candidate config cannot select its own root, Apps or protocol. Define inventory sourceDigest and hosted-record subject without a digest of a config that contains that record's own hash/commit. Later detached owner control joins exact config/record digests. No backfilled self-hash refresh loop.
3. **Held-to-window semantic binding.** The unchanged G1R semantic packet signs an admitted HELD native digest. Current owner-window native bytes differ. Preserve and reverify that immutable held admission as historical semantic evidence, then separately prove current held/window phase through G1N native plan, purpose/control and admission bindings. Never feed the window digest into a verifier requiring the historical held digest; never present historical held bytes as current window proof. No new admission or renewal in a window; changed candidate/config/evidence requires closing and fresh commissioning.
4. **Frozen exact readiness proof.** Before test source, define finite hosted-case IDs/schema, scalar/array bounds and selector bindings in the architecture or its referenced QA contract. Case evidence must bind actual source/App/installation/native record/API identity/time/bytes, not `passed:true` or an approved callback. Commission may omit later hosted results; prepare/release cannot. Test missing/duplicate/wrong-source/stale/future/partial cases. QA may complete the finite exact test contract under Foreman before RED; no production implementation precedes committed prebrief, frozen contract and evidenced RED.

These are bounded wiring/provenance obligations within the six-module design, not a request for additional systems or authority. Foreman/root must reconcile the concrete pipeline, selector/record and phase rules in the frozen architecture before fixture authors encode contrary behavior. No other pre-build scope expansion is requested.

### Required adversarial and integration checks

- **Cryptography and authority:** reuse G1R DATA validation without altering its closed outcome; use genuine in-process ephemeral Ed25519 and App JWT signatures. Exact domains/schemas and canonical raw UTF8 reject BOM, duplicate keys, unknown fields, wrong key/type/role, root self-selection, producer/reviewer/provider/owner/health signer or custody overlap, altered head/base/source/contract/canon/transcript, replay/future/stale/overlong controls and unauthorized purposes. One owner signature is not semantic IAA or hidden credential proof.
- **Actual App grant and source:** independently query `/app`, installation owner/repository selection/permissions and exact single-repository token scope before writes. A/B IDs and custody differ and cannot be baseline bypass identities. Fail on unexpected/overbroad/missing grants, token expiry or ambiguous App/check producer; no owner token or scope expansion fallback. App private keys stay outside Actions/agents/journals/logs. Source OIDC binds actual protected workflow SHA, job/run/attempt, exact PR/head/base and complete job conclusions; optional-job declarations cannot hide a genuine failed required job.
- **Publication transaction:** each admission binds exact PR/head/base/source/config/registry/transcript/issuer and immutable initial time. Persist before pending-check creation; persist every returned ID/phase before proceeding; A creates all four pending before any success. B owns its separate required check. Check summaries/external IDs and actual provider app/run/head/context records must match; same-SHA different PR and duplicate/check-source ambiguity fail guard. No crash/retry changes historical admission identity or time.
- **Durable rejection and recovery:** serialized exclusive canonical journal, durable write/fsync/atomic replacement and explicit platform durability limits. No credentials persisted. Cold/missing/corrupt/truncated/rollback/wrong-role/config/source state cannot resume success from memory. Discover and invalidate all owned candidate duplicates; uncertain API write/read is not successful invalidation. Persist hold before failure publication. Genuine later rejection/revocation/expiry/outage/workflow failure must latch and update already successful B/A owned checks where reachable. Old PASS or replayed sequence cannot resurrect a hold; new distinct owner grant, real closed custody and full reassessment are required.
- **Independent latest state and health:** fresh random challenges, exact B health key/App/installation/check/journal/semantic/config/provider-sequence bindings, max30s/current validity, no credentials forwarded, strict public DNS/IP/TLS/redirect/deadline bounds. Two independent stable snapshots must be current, not cached PASS. Health must derive from durable unheld journal, actual current B check and fresh provider state; it cannot hide pending failure or create a new admission. Higher observed sequence cannot later regress through restart or a read-only health shortcut.
- **Native conjunction and phase:** exact baseline preserves CodeQL/code-quality, thresholds, bypasses and genuine restrictions apart from named formal integration IDs. No-bypass overlay requires four A contexts AND B; actual source identities/effective rules are independently read. Held custody has no bypass; window only the exact owner PR-only bypass, with overlay still no-bypass. No unknown/incomplete/extra or drifted effective payload is silently accepted. Both snapshots validate before normalization; actual current head/base/config/native phase/check state must agree.
- **Guard/CodeQL:** prepare requires exact held state/control; inspect-open requires actual window plus new exact release control. Read current genuine trusted workflow/jobs/analyses/open alerts, synthetic merge parents/ref/categories and all current unresolved diagnostics; workflow completion alone is insufficient. Same-head B failure, source spoof, old/stale/ambiguous A record or failed CodeQL always blocks. Brief expires by earliest input/control expiry or60s and cannot merge, open/update custody, grant bypass or activate. No generic callback/mode flag can supply proof or cause a mutation.
- **Inventory and hosted claims:** actual known broad owner/OAuth/agent secrets, token-bearing writer/unattended merge paths and unknown issuer/scope/custody/consumers remain explicit. No omission or candidate Boolean turns unknown into isolated/quarantined; no live quarantine is authorized. Owner-attested immutable inventory/capture is identified as attestation, not fabricated provider or physical-isolation proof. Current incomplete inventory must prevent real positive admission. Full loaded G1N/G1R/helper/dependency/image/key custody remains an external deployment proof beyond the partial G1R two-module fingerprint.
- **Workflow and legacy regression:** only the named three router sources plus new selector change; absent/null selector calls the unchanged legacy evaluator, configured invalid/unsigned/untrusted data fails. PR/env/CLI changes cannot switch trust. Preserve actual scope/authority/format/audit/artifact/stop checks and fail exit codes. Protected-base checkout/imports/selector cannot be replaced through head content, symlink, shell injection, network artifact, token leakage or mutable ref. Prove exact old G1R/G2/role/policy/CodeQL bytes unchanged. Existing true positives must remain detectable; no broad scanner suppression or threshold change.

### Stage readiness, risk and handover

Owner source scope/current context and prospective architecture exist. New formal runtime/native operational authority is not commissioned. Exact finite selector/record/phase rules above, committed prebrief, QA appointment/RED, production appointment/build, Foreman QP and independent final review are separate ordered milestones. Product pre-build UX/database stages are not claimed complete or invoked for this gate/admin wave.

The largest integration risks are a source-job publication dependency loop, self-referential config/proof hashes, historical held evidence confused with current window truth, a partial crash leaving green records or a replay reviving a rejection. Required tests directly challenge each before handover. The largest unsolved live risk is an unseen B/provider/API outage during an owner window: the protocol is explicitly asynchronous, requires fresh guard and supervised closure/no merge on uncertainty, and supplies neither automatic native TTL nor a zero-delay global revocation predicate. Those changed trust/liveness limits must be independently reviewed and explicitly approved before activation.

Handover must include the current task/checklist and immutable prebrief/amendments, exact schema/pipeline/QA matrix, actual appointment/RED/build chronology, full raw GREEN/lint/workflow evidence, preserved failed exploratory/negative records, frozen exact source/workflow/policy hashes, independent source/integration/inventory reports, actual inventory gaps and exact remaining final-G1/A1/A2/A3/A4 decisions. Source/offline delivery must not be named hosted acceptance, live credential quarantine, formal IAA or MERGE_READY while any current real gate/whole-PR obligation is unresolved.

## Declaration

This PRE-BRIEF defines finite source/engineering review obligations for the new G1N phase. It does not review its own prebrief as a formal IAA submission and grants no live or merge authority. Material scope/trust changes require append-only prebrief amendment before implementation. Final source review follows the frozen built candidate separately.

**Review record**: PR2090-G1N-20261210-PREBRIEF-SOURCE-ENGINEERING (not an assurance token).

### Reviewed LF SHA256 bindings

- `.agent-admin/prs/pr-2090/wave-current-tasks.md`: `7e42bfacb44e221445b35f19d82f79cb4eca92f1310fed5fc3fa960c49da7fa9`.
- `.agent-admin/prs/pr-2090/g1n/architecture.md`: `a02c3d212c4f3114818e93dcd2951a4e8d7103ab8c9fc1a8d089bbe52d119d12`.
- `docs/security/activation/pr2090/g1n-owner-decision.json`: `be560621317956ffe22a8330af06cdd2487040facda5fab5364f00a359e45520`.

### PRE-BRIEF Amendment 1 — final finite wiring and record schema acknowledgment

Date: 2026-12-10. Current head remains `baa94f37813b8fde5b77d80c77d81e1b7d826cbf`. Final reviewed architecture LF SHA256 is `6243dff74cfa92a84de26ee9e55e12e4cac9e586689dc0930a5f21c04eb87f13`; this supersedes its initial binding where changed. The exact direct owner/path decision remains the source authority; no operational decision is inferred.

The final architecture now explicitly resolves the four finite pre-RED exactness points:

- B/current semantic/native policy first; protected router and genuine mechanics do not consume their own A/job success; A consumes actual source jobs/OIDC plus B; guard consumes all five plus CodeQL/health/current controls.
- Protected selector has exact schema/mode/enrollment. The embedded template omits core.sourceSha and selectorSha256; both are derived from authenticated target source and exact protected selector bytes. Materialized external config must match that protected enrollment. Inventory/hosted references are excluded from config/selector and moved to the later signed owner-control payload, eliminating config/proof self-reference. Inventory sourceDigest hashes only its declared identities/automation/unknown rows; hosted proof hashes no record that includes its own pointer. The owner-control schema explicitly names inventoryRef and nullable hostedProofRef.
- The verifyPacket API now explicitly receives controlBytes, inventoryBytes, hostedProofBytes and admittedAt in addition to core packet/source/native/commit/time inputs. Pure verification inputs are data, not proof of native observations or historical admission. Default runtime/guard must derive the immutable admittedAt and held digest from authenticated App/journal admission evidence, never accept a caller-selected timestamp as completed admission. Fresh first admission validates actual held state and current evidence before publication.
- Exactly21 named hosted cases are frozen in the architecture. Closed commission requires null hostedProofRef; prepare/release require the complete immutable captured record bound to source/config/App identities. Those records do not replace actual current API/check/source/state verification or prove hidden custody by a Boolean.

Historical core semantic verification at the recorded admission time is now expressly distinguished from current registry/key/revocation/provider/health/owner-control checks. Open-window validation reconstructs only the exact held-custody counterpart of separately verified current native security state and matches the immutable held admission digest; all current phase rules are independently enforced now. No new admission in an open window, no unverified historical timestamp and no revived rejected admission. This narrows earlier generic 'current evidence' wording for already admitted history only; it does not extend first-admission expiry or any current release/control/checkpoint validity.

No remaining concrete pre-build blocker was found in the final bounded contract. Foreman may commit this wave record and frozen architecture, then appoint the test-only QA agent for real RED work under the existing root path grant. Production follows recorded RED and its own bounded appointment. Source, default integration, durability/negative behavior, protected workflow wiring and actual inventory findings still require final independent review; every live grant/commissioning/native-liveness/final-G1/merge/activation hold remains intact. This is a prebrief acknowledgment, not a formal IAA token or guarantee that the future provider/native contract has been accepted.

### PRE-BRIEF Amendment 2 — literal API, certificate, health and source-wire clarification

Date: 2026-12-10. Actual current head: `cd810b4faee1542f6199ae5e81dbe613dd0e1507`. Reviewed `.agent-admin/prs/pr-2090/g1n/api-wire-clarification.md`, LF SHA256 `8790c485c69b0d877321ea4a56abfe17724f49c15b456ed06ce77e9a65bc5d93`. The architecture remains unchanged at LF SHA256 `6243dff74cfa92a84de26ee9e55e12e4cac9e586689dc0930a5f21c04eb87f13`. Existing prebrief/architecture were committed at `0e0b57a2edd7d35dff6b6801fb8c4aa7207684ff`; QA appointment `9a082a92f394f519655d7781d628892654de6660` preceded QA source. This amendment records literal formats while QA is active, before production; it does not backdate those formats or claim the RED/build milestones are complete.

The exact NativeJournal constructor/files/value/save/close interface, nativePlan payload order/names/conditions/bypasses, canonical check summary and certificate fields, admissionId construction, externalId, actual checkDigest map and B health envelope/query are consistent with the frozen protocol. AdmissionId excludes itself; certificateSha256 includes the resulting certificate. The embedded prior commission control does not reference its containing certificate. All four A checks bind one A certificate; B has a distinct role certificate with the same independently verified subject/config/bundle/held/inventory/commission/verdict cohort, not a falsely identical A/B hash. Actual provider App identity and current check records still establish the sources.

Health may durably record newly observed sequence/negative state to prevent rollback; this is a local durable security-state observation, not permission to create admission, publish checks or mutate GitHub/native controls. Health PASS requires all real non-null bindings; HELD/UNKNOWN cannot acquire PASS through nullable fields or a read-only shortcut. Journal digest excludes challenge and transport-time variation without dropping substantive admission, negative hold or high-water state. Concurrency with publication/recovery must preserve latched holds and cannot yield a PASS receipt for pending failure.

The formal evidence route is a fixed public read-only path derived strictly from the canonical HTTPS origin of protected `config.identityAudience`, not request/PR/environment/response data or B's health origin. Public-address pinning, TLS, bounds/deadlines, no redirect and no credential forwarding remain required. Response is only the exact canonical detached signed bundle/control. It must not expose keys/tokens, journal/private config, raw account-wide inventory or owner collection/screenshot material. Control references point only to a separately approved sanitized repository-scoped public record. Packet serving before A success preserves the source/B/A acyclic order.

Inventory rows and immutable references now have explicit literal types; null issuer/custody, unknown scope/list rows and active unattended owner merge/admin still prevent admission. The source router's legacy evaluator mapping remains fixed; configured native invalidity never falls back, and unsupported protected-contract authority is refused rather than inferred from role labels. All genuine mechanics and protected source loading remain mandatory.

Prepare-window may require native aggregate BLOCKED because custody is unconditionally held; its result is owner-window-review advice only. Inspect-open independently requires actual owner window, CLEAN/MERGEABLE and only null/APPROVED reviewDecision, with changes-requested/review-required/unknown refused. Both stages independently verify all actual checks, source/CodeQL diagnostics and current provider/health/control data; neither opens custody or authorizes merge. Brief validity ends at the earliest current evidence/control expiry or60seconds.

No remaining concrete pre-production blocker was found in this literal clarification. QA must compute the canonical certificate/check/native expected maps independently, then demonstrate RED before production. Final source/default integration/recovery/native negative and workflow review is still required. Real enrollment, credential quarantine, full runtime/image integrity, provider custody/liveness and hosted native behavior remain separately unproved/unapproved operational holds. This is an append-only source/engineering prebrief acknowledgment, not formal/native IAA acceptance, a live approval or permission to publish the private collection.

### PRE-BRIEF Amendment 3 — supervised release staging while custody remains held

Date: 2026-12-10. Actual current head: `09ee692ea35da9af58696ef8e2540c343c887e8c`.
The IAA contract was read first for this bounded PRE-BRIEF-AMEND invocation. Reviewed `.agent-admin/prs/pr-2090/g1n/supervised-transition-clarification.md`, LF SHA256 `c59100f6a343acb2a032439bc684e4375234e50531c2bf76773ea091e6a7d307`, under the existing active PR2090-G1N-20261210 task and root source-only path appointment.

The identified lifecycle defect is substantive: choosing the observed native phase from a newly staged control's purpose assumes a cross-system atomic update and incorrectly latches an otherwise valid existing admission while custody is still held. The finite correction is coherent with the already supervised handoff: a fresh valid supervised-release control may retain only a verified existing unchanged and unheld admission under actual exact held custody or actual exact owner-window custody. New admission remains current closed-commissioning control plus actual held state only. This is not a new-admission purpose or an expiry/hold reset.

Runtime and health must derive phase from the authenticated observed custody bytes, then validate every exact native-plan/baseline/overlay/effective-rule/subject binding for that phase. Phase cannot come from a control-purpose Boolean or guessed mode. A failed full held validation cannot be caught and treated as permission to ignore unrelated drift under a window fallback. Classify and validate the same observed security state; a mixed/unknown/partial/racing observation cannot supply affirmative proof. Both valid exact states may retain the same historical admission without changing its admittedAt, certificate, transcript, inventory cohort or provider high-water.

The supported sequence is staged files on the existing hosts while native custody remains held; verified current health and unchanged admission; separately approved owner window; fresh inspect-open guard. It assumes neither paused hosts nor atomic simultaneous manual edits. The prepare guard remains held-only, and inspect-open remains window-only; successful runtime retention under held custody must never become advice that the window is open or that merge is permitted. No runtime/health function opens or edits custody.

Required RED evidence before the source correction:

- A genuinely admitted unchanged cohort retains its exact IDs/certificate/initial admission time while valid fresh release control files are staged under actual held custody; health remains current and reports the real held state without new publication/admission.
- The same process/journal then observes the actual exact owner window and continues valid retention; only a fresh open guard in that real phase can produce its bounded owner-review brief. Test the sequential intermediate state, not a fixture that flips files and native rules together.
- Missing admission, preexisting latched hold, different subject/config/bundle/inventory/cohort, stale/revoked control or provider/health state, expired current authority and any unrelated native drift still refuse and preserve durable hold. Release-purpose control with no existing admission under held custody must not create pending/success records.
- Held/open guard cross-phase requests still refuse. A rejected admission cannot be revived merely by staging fresh release files; recovery still needs actual closed custody, a fresh owner commissioning grant and genuine full reassessment.

QA and Foreman must retain the earlier failed lifecycle observation, original frozen source/tests and new explicit RED evidence, then record the targeted source delta/new hashes/GREEN results for eventual independent final review. This prebrief acknowledgment does not assert the planned tests have passed, waive the two reported outstanding RED cases, or approve the not-yet-reviewed production correction.

No concrete blocker to this finite test-first correction was found. Root/Foreman may commit this review-only amendment before production and proceed through QA RED, the bounded builder correction and frozen independent source/integration review. Actual keys, App grants, hosts, settings, full inventory/quarantine, hosted behavior, final G1 and merge/activation remain unapproved or unproved as previously recorded. A1a is deferred; public visibility, billing and CodeQL stay unchanged. No formal/native IAA token or operational authority is issued.

### PRE-BRIEF Amendment 4 — bounded quota-aware host cadence

Date: 2026-12-10. Current reviewed history-correction head: `68bd240a32f7456bac04359b5c4c9f4c4cf0080d`.
The IAA contract was read first for this PRE-BRIEF-AMEND invocation. Reviewed the separate finite cadence plan and synthetic assessment at the LF bindings below; no cadence production implementation or native acceptance is claimed by this acknowledgment.

- `.agent-admin/prs/pr-2090/g1n/cadence-plan.md`: `c97d8a14a42ed9ca62845088278ccd43b84c96b9bab6567aade55c708f5fe09d`.
- `.agent-admin/prs/pr-2090/g1n/api-cadence-assessment.md`: `9116a675c645420943e5a0af61810572058f763365e568c9e33eb6f0d2b72487`.

The plan is a bounded defensive source correction to existing runtime/host paths and factual notes, with a separate QA-owned cadence test file. Core/guard/source-router/workflow/selector and all old paths stay frozen. The root's synthetic counts project62 B REST calls per retained trigger to744/hour at300seconds, and189 formal-trigger calls to2268/hour; the arithmetic is correct. These counts may include cross-service work, do not prove real per-installation charging/capacity and are not hosted quota acceptance. No increased access, token/account fallback, spending, host activation, signed-wire change or cached-PASS authority is authorized.

Exact HostLoop construction is actual NativePublisher plus fixed external bundle/control files. Its10second LOCAL ticks do bounded file/digest/known-deadline work; unchanged complete network assessment is no more frequent than300seconds. Changed detached inputs may trigger an earlier complete serialized assessment subject to the same cooldown, stop and negative-state restrictions. No CLI/environment cadence override or success-proof callback is accepted. Status LOCAL/ASSESS/NEGATIVE/HELD/BUSY is scheduling data, not release eligibility.

The runtime's read-only lastCurrentExpiresAt/validatedInputDigest values are established only by actual complete successful verification. observeLocalDeadline can record only a negative; it cannot renew a historical admission, clear a hold or grant a healthy state. A local expiry or invalid/partial changed file remains a durable hold. The actual default host compares fixed input digests before and after on-demand health through its real HostLoop instance. Pending changed bytes cannot be served as an old healthy receipt; config/request/CLI/callback booleans cannot assert current inputs. No GitHub mutation or hidden publisher runs in the public health handler.

The GitHub-only wrapper applies to all A/B-owned fixed-origin calls, including guard-triggered B health and formal identity work. Original provider/health/OIDC public origin, DNS/TLS/IP/deadline validation and raw HTTP test boundary remain separate; do not route them through the GitHub wrapper or forward GitHub credentials. The guard's separate read credential is outside this per-publisher journal policy and remains a separately measured fresh fail-closed consumer. No globally pooled guard/source/App quota enforcement is claimed.

Persist the exact restrictive rate metadata before another request. Previous exact journal shapes may acquire conservative rate fields without deleting/resetting any admission/history/high-water/hold; malformed or partial rate state refuses. Known notBefore/stopped state must be respected before transport, including after restart or file changes. Actual fixed-origin response metadata, not caller proof, determines restrictions. Exhausted remaining requires a genuine bounded reset;403/429 uses the later valid Retry-After/reset plus reset safety and at least300seconds. Invalid/missing required exhaustion data cannot be treated as a restored quota window. Include stale/past reset and unsafe/overflow numeric cases in QA; no immediate internal retry or broader credential fallback.

Count failed/held network attempts once per actual attempted cycle, with300/600/1200/capped1800second delays and a maximum of6 before durable operator stop. LOCAL/BUSY/cooldown/stopped ticks do not consume attempts. File changes cannot override cooldown or clear a latched stop. Known pending negative publication has priority at the next LOCAL tick once its actual cooldown/backoff permits; it does not wait for the unchanged-positive interval. retryNegative requires an already-held journal and current role credentials and can only retry exact owned failures. Confirmed negative recording need not repeat indefinitely. Unconfirmed negative records remain explicitly unconfirmed through bounded retries/operator stop; old native PASS may still exist in that case, so the accepted owner-close/no-merge-on-uncertainty protocol remains mandatory. No source field claims an automatic native TTL or zero-delay unseen revocation.

Required RED coverage before cadence production: unchanged local ticks make zero GitHub calls; exact background interval; real signed60second control staging before300seconds; pending changed-file health denial; known current deadline latching; concurrent single flight; actual GitHub remaining/reset/Retry-After and malformed metadata; durable restart cooldown/stop; exactly counted bounded failures; known negative priority/response bindings; public transport separation/no token forwarding; unchanged genuine fresh guard refusal. Use actual publisher/signatures/default HTTP/file/timer boundaries, no real provider/listener/private-key file or mock proof-return callback. Preserve all existing122 assertions and original failed logs.

The independent history-correction check now resolves G1N-SOURCE-02 in commit68bd240a: default repeated holds are idempotent; an actual legacy200-row journal generated by the old runtime reopens with all rows preserved and confirms reachable negative PATCH; wrong response identity remains unconfirmed; a fresh same-head grant cannot resurrect it. External resolution report SHA25621d0ec14f7de1d135f148fc554c9e236f563442e32e7cfe1ec59a2c2958551e2 binds that scoped result. The first unmodified old probe now stops at its obsolete history==200 intermediate assertion because dedup yields2; separate value-preservation/safety probes pass and raw failures remain intact. This is scoped finding closure, not the final overall source verdict.

No concrete pre-build blocker remains in the clarified finite cadence contract. Foreman/root may commit this amendment and frozen plan, appoint QA for RED and then the bounded eligible producer. Final source/delta/integration review follows the frozen cadence implementation. Actual quota/header/latency aggregate load, complete native bypass visibility for every credential, custody/image/provider enrollment, inventory/quarantine, real hosted cases and exact finalG1/A1/A2/A3/A4 decisions remain external holds. Public visibility, billing and CodeQL settings remain unchanged; A1a is deferred. No merge/activation or formal/native IAA authority is issued.

`````

End of preserved G1-N transcript. This is a layout-only amendment; no formal/native IAA acceptance or release approval is issued.

## 11 December 2026 — access and credential follow-up record

The owner requested remaining access/credential engineering and independent
review, while preserving public visibility, billing and CodeQL, no merge or
activation, and deferred A1a. The exact request and two prepared reader bindings
are recorded in `../prs/pr-2090/g1n/access-credential-followup-20261211.json`.
Only canonical_reader in the two Ripple callers changes from the shared writer
to the existing read alias. Callee/helper and all other source routing remain
unchanged. The new source delta requires separate independent review; no earlier
freeze/report is claimed to accept it.

This is an actually dated follow-up record after the two draft substitutions,
not a retrospective pre-build IAA appointment, formal verdict or gate waiver.
The earlier carrier prefix and complete transcript remain intact. Broader source
coverage, resolved access mappings, shared-setting observations and proposed
controls are collection/preparation only. Current issuer/runtime/custody,
effective managed grants, approved quarantine, historical/formal/bootstrap and
hosted commissioning holds remain. No live grant, credential, workflow state or
native control changed during this follow-up. A1a stays deferred; no merge or
activation authority is issued.
