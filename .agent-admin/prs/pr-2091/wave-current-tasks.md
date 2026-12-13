# PR #2091 — prospective protected-base gate reconciliation

- Wave/work item: `pr-2091-protected-base-reconciliation`
- PR: #2091; issue: PENDING; branch: `copilot/create-separate-draft-planning-evidence`
- Authorised planning starting head: `fe50b802f7d454d8842b4be8f659f1dfd0061415`
- Task-record submission binding: `CURRENT_HEAD` at independent pre-brief invocation.
- Authority: Maturion adjudication under Johan's explicit approval as supplied in the task; planning and independent pre-brief only.
- Status: HALTED at Foreman preflight because FAIL-ONLY-ONCE.md has inconsistent active version metadata: its header, index and history say 4.9.0, while its preflight attestation template and footer say 4.4.0; no appointment, dispatch, construction, final assurance, activation, merge or release is authorised here.
- Scope declaration: `.agent-admin/scope-declarations/pr-2091.md`

## Foreman preflight and session evidence

The Foreman contract was obtained through agent bootstrap. Required Tier 2 and wave-control files were checked present; canon inventory has 220 valid SHA-256 entries, all matching their local files. The FAIL-ONLY-ONCE incident statuses were reviewed; listed incidents are remediated, though improvement items remain open. Session memories and the required-check manifest were reviewed. This is planning evidence, not proof of deployment or final gate readiness.

The attached authoring branch and starting head were verified. PR #2089 remained at `9281e4f56cab354bde7234ca8243d2c2d258b589` and PR #2090 at `bb6baf919b47e4d9c024d9b113725bbf9d68a15b` when inspected. Their immutable objects were fetched for hashing only; neither candidate was executed. Trusted main is `ea356ca6a4f75324b14a57bbe9fbe2632d2ef5ee`. Its detached HEAD requirement applies only to the future gate runtime, not this authoring checkout; no ref rewrites are permitted in that runtime.

## Prospective ordered tasks

| ID | Task | Prospective owner | Status |
|---|---|---|---|
| P2091-01 | Commit this PR-scoped task list before IAA invocation. | Foreman | Complete (clarification committed in `ee6b75242619aa76f3d69ddb6cc281f52090d279`) |
| P2091-02 | Independently classify tasks and provide canonical `IAA_PREFLIGHT_BRIEF` under `## PRE-BRIEF` in the matching IAA wave record; bind PR, work item and submitted head. | independent-assurance-agent | Blocked — Foreman preflight HALT; resolve the FAIL-ONLY-ONCE active version-metadata inconsistency before invocation |
| P2091-03 | Complete separate ordered pre-build controls, secure necessary authorisation, and appoint and dispatch appropriate builders only after the committed pre-brief. | Foreman / CS2 | Blocked; not authorised in this planning session |
| P2091-04 | Obtain and verify frozen offline QA inputs, add D7/D8 tests and demonstrate actual failing evidence before construction; preserve original negative tests. | Prospective qa-builder, subject to appointment | Pending |
| P2091-05 | Reconcile D1–D6 and D7/D8 as needed within the controls below; retain immutable input provenance and preserve G1-R and G1-N records. | Prospective implementation builder, subject to appointment | Pending |
| P2091-06 | Verify exact-head evidence, regressions, Foreman QP, applicable ECAP, required checks and independent final assurance under separate authority. | Foreman / ECAP / IAA | Pending; no final assurance in this session |

Pre-brief, appointment and first implementation must be distinct ordered commits with ancestor evidence; no retrospective approval or self-certification. Appointment and dispatch are not performed by this task list.

## Candidate paths and immutable input hashes

SHA-256 of Git blob contents at each indicated immutable candidate head; `D7` and `D8` are identical across candidates. These are input identities, not correctness or deployment evidence.

| ID / path | PR #2089 | PR #2090 |
|---|---|---|
| D1 `.github/scripts/formal-merge-gates.test.cjs` | `ba14a45c4dbd821ee6aa046bd7440691c299b852efdd1914d90bcef9b0961dc8` | `9078b3a95020d194c4d7d5b1c883caf12385b1273ad725ef9c3469861233257f` |
| D2 `.github/workflows/agent-contract-audit.yml` | `328c5fb27bb7fdaab5f38768b8321090bff33d6d26eade81b75838ef77a96813` | `7b404f2f537a2d6b632d1afe6195fb7ea0e23459d41cd95de0dd578c220c29de` |
| D3 `.github/workflows/agent-contract-format-gate.yml` | `8689a9d3a34399a9958ca441c2141ff4ff26ffc9f59c80a397b000ff02b6821a` | `0635f1f33ad6b9a96278a971b82e92f7079e0d852a2e9c14f090b6a75bbfbfca` |
| D4 `.github/workflows/formal-gate-candidate-preview.yml` | `9fa02b0966dcf696ad0736e613a137511c24f9e7c18455fdd174d8435620a8eb` | `b7d9fdaac1d42ebfc8fe377414872fabd93ed715d513a63c4414d7549342693a` |
| D5 `.github/workflows/merge-gate-interface.yml` | `b02144055780a68d5832fb467f0fa7197150a2fbdb707f3d33e1fbda121455c5` | `cbe70181c56badc8ca79f1bbe4d7c007f262d3bd7f58ca8e2ad069559b20da95` |
| D6 `docs/security/PR2089_GATE_REPAIR_20261209.md` | `35f959248499b9c655f3dd75c9f15bb0de54d8a222f2d422480d0f04ac0d47c1` | `17d04262d52fc04d7790d4e140b0985e01f285ba072bf859b5f02b9f04c49030` |
| D7 `.github/scripts/prepare-formal-gate-data.cjs` | `7bd347c1fb505c30628c150901cdc652e88c8c02a5e31e4e21e54b57b6c6e02d` | `7bd347c1fb505c30628c150901cdc652e88c8c02a5e31e4e21e54b57b6c6e02d` |
| D8 `.github/scripts/formal-gate-data.test.cjs` | `5e261f90f87fe42705241f423a21644440a57c265397cfebc736aab87f97b600` | `5e261f90f87fe42705241f423a21644440a57c265397cfebc736aab87f97b600` |

## Required prospective invariants and evidence

- Pin executables and policy to trusted base; submitted head is data only. Preserve guard identity for all seven role calls and identity-job isolation.
- Compare explicit trusted base and submission, never implicit HEAD. D2 and D5 must use explicit comparisons; BL-027 must distinguish comparison failure from a valid empty result. Preserve both old and new paths for renames and deletions and count a rename once for scope.
- Cover fixtures for all 19 jobs, including 13 data consumers and seven role calls. D8 lines 52–53 require a prospective change preserving the original evidence. Require additive D7/D8 tests, retained negative tests and actual failing evidence before construction.
- **Job-count clarification before IAA pre-brief:** 19 is the total number of stand-alone job IDs, qualified by file. The 13 data consumers are a subset: D2 has four, D3 has three, and D5 has six. The seven role call sites are inside those 13 (D2: `cs2`, `actor`, `iaa`; D5: `merge-gate-verdict`, `governance-alignment`, `agent-contract-protection`, `stop-and-fix-enforcement`), not additional jobs. The remaining six jobs are the three formal-source-identity jobs, D2 `authority-check`, D3 `verdict` without projection, and D4 candidate-tests preview. No extra role jobs are in scope.
- No scanner or enforcement waiver. Preserve G1-R and G1-N records. PIT and AIMC are excluded. Planning or offline checks do not prove future deployment.
- The owner reports 461+61 proposed offline QA definitions, unexecuted and not evidence of Red; reported freezes: `83888aac5df1de9c4c462105d3a6d2d5e344e51874eba8fed04a6408db69a007` and additive `ad8e0837bfedaf3a474174d6b099c9a592195fc4d94993bc5937dc88c8d427ed`. No local packet access is claimed.
- Owner-reported D7/D8 planning inputs, not independently accessed: `Amendment-v1.md` SHA-256 `ebebed45378546c9eb14e3536549126e6579da47407046315cbed18086af4c7f`; `Trace-v1.md` SHA-256 `7f4a8c9e1418c51425a1cf21b4ab9d2409bc028468ab703687ba8c720c1b700c`.
- No operational test, candidate execution, manual workflow dispatch, suppression, CodeQL workflow/settings or policy changes, credential or permission changes, visibility or billing changes, activation, additional sessions outside the named review, or changes to #2089/#2090.

## Open dependencies

Independent pre-brief and its canonical record, both role session evidence, access to and verification of the offline QA packet, pre-build checks, prospective appointments and dispatch, actual red evidence, construction, QP, applicable ECAP and final assurance are pending. Existing automatic draft checks are permitted but do not grant any of those authorities.
