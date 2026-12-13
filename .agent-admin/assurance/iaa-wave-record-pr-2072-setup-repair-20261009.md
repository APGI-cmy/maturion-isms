# IAA Wave Record — pr-2072-setup-repair — 2026-10-13

**Record Version**: 1.5.0
**Wave**: pr-2072-setup-repair
**PR**: #2072 — Align Copilot setup with scoped agent implementation authority
**Review assignment**: issue #2073
**Parent**: issue #2068
**Job**: `job-CS2-AUTOMATION-W1-W2-20261008` — retain existing job, history, and counters
**Branch**: `codex/clarify-copilot-setup-authority-20261008`
**Stable substantive source**: `f0d4209541ce0addfef72753314cb1fbc459111e`
**Published administrative head**: `6e40d59502cdc8f4667d85658fd3b5e222a1c946`
**Date created/authored by IAA**: 2026-10-13
**Filename date segment**: `20261009` identifies the existing task/wave only; it is not this record’s creation or invocation date.
**CS2 authority**: Human-CS2 continuation comment #6144318439 on PR #2074, posted 2026-10-13.

## PRE-BRIEF

**Producer**: independent-assurance-agent  
**Wave task list**: `.agent-admin/prs/pr-2072/wave-current-tasks.md`  
**Status**: Current-dated applicability/chronology record only; not a formal wave-start or retrospective pre-build pre-brief.

**Wave summary**: This PR-bound task concerns the existing Copilot setup repair. Its actual changed paths include CI/workflow files, making the substantive task T4. The task record binds it to PR #2072, issue #2073, the existing parent job, stable source `f0d4209541ce0addfef72753314cb1fbc459111e`, and published administrative head `6e40d59502cdc8f4667d85658fd3b5e222a1c946`.

**Qualifying tasks**: None qualify for the canon’s T1/T2 wave-start Pre-Brief trigger. The task `pr-2072-setup-repair` is identified here as the current T4 CI/workflow task; it is not a T1/T2 task.

**Applicable overlay**: `CI_WORKFLOW`; risk tier `T4`. This classification is based on the actual changed workflow files. The canon’s T4 risk-tier route is CS2 Direct Review or Two-Phase (1, 4), with IAA not required by tier alone. The separate final IAA obligation for this assignment is expressly retained by issue #2073 and CS2 comment #6144318439.

**Anti-regression obligations**: No BUILD/AAWP functional-behaviour-registry checks are triggered for this T4 task. The prior reported OVL-CI-005 finding is preserved below; this limited record makes no formal disposition of it.

### Current-dated applicability and chronology

The IAA Pre-Brief Trigger in `INDEPENDENT_ASSURANCE_AGENT_CANON.md` requires, among its conditions, a wave containing at least one T1 or T2 qualifying task. This task is T4. No pre-implementation or wave-start pre-brief occurred; none is claimed or backdated here.

This section records current-dated T4 applicability and chronology only, under the explicit CS2 direction cited above. It is not a retrospective pre-build pre-brief, not an ECAP acceptance or final-parity PASS, and not final independent assurance. The final IAA assessment and any token remain pending; only IAA may issue them later.

The existing ceremony-admin appointment is recorded in the PR-bound task record as effective `2026-10-09T07:06:23Z`, reconciled `2026-10-13T10:38:46Z`. This record does not create or replace that appointment.

The three substantive YAML files were independently obtained at both the stable source and current PR head; the returned blob hashes match at both refs:

- `.github/copilot-setup-steps.yml` — `43a51ba9cd22b0cb4db218db9538088e3470855e`
- `.github/workflows/copilot-setup-steps.yml` — `957cf51573af82ce0339dcc7ec8da60b0edee27e`
- `.github/workflows/maturion-bot-writer.yml` — `fe4926ae9db87facfc5c6bbf46f7cd53bab4005b`

The exact-source setup run `37775683802`, job `113305806192`, completed successfully on `f0d4209541ce0addfef72753314cb1fbc459111e`. This is recorded as source-bound evidence only, not as an IAA disposition of the historical finding or a final gate-parity result.

### Amendment 1 — 2026-12-13 — prospective affected review scope (gate/test delta)

```yaml
IAA_PREFLIGHT_BRIEF:
  schema_version: "1.0.0"
  wave: "pr-2072-setup-repair"
  pr: 2072
  issue: "#2073 — Review routing for setup repair PR #2072"
  branch: "codex/clarify-copilot-setup-authority-20261008"
  current_head_sha: "6670fd01568245fe620f2e1de4ffe4747a897477"
  work_item_id: "pr-2072-setup-repair"
  qualifying_tasks: []
  required_build_gates:
    - "Affected T4 CI_WORKFLOW lane-gate review: bind the predicate to the complete PR #2072 base-to-head diff and PR-bound control."
    - "Verify fail-closed behavior for missing control with unresolved base, truncated CHANGED_FILES, and missing control with the complete range."
    - "Reconcile only applicable current-head workflow-backed controls; skipped or absent evidence is not a pass and does not establish final parity."
  expected_qa_scope:
    - "Affected delta only: .github/scripts/foreman-prehandover-lane-gate.js (SHA-256 b9f5481f53dc04306a5890b7b379196a91dadb4442240f21cb81fccf13fa06b5)."
    - "Affected delta only: .github/scripts/foreman-prehandover-lane-gate.test.sh (SHA-256 4171f880fa35e8fcdfac9bec0252b3604d03332985abc8fd6cc5a2e72d173edd)."
    - "Do not rerun or reinterpret the unchanged setup source; retain its original source-bound setup evidence at its original scope."
  high_risk_failure_modes:
    - "Incomplete, truncated, unresolved, or unbound diff inputs permit scope fallback or conceal changed paths."
    - "Negative gate cases fail open, or lane-intent files are mistaken for positive completion claims."
    - "An administrative-checkpoint-only success, skipped duplicate, historical failure, or absent mapped control is represented as final CI parity."
  required_builder_evidence:
    - "Exact current-head gate and test source with the two SHA-256 digests above."
    - "Gate-revision QP evidence: shell suite 9/9, administrative checkpoint fixtures 37/37, and ancestry tests 4/4; do not extend these results to setup source or final parity."
    - "Complete base d725c685c732f0fc2252230be3bffbc8252a8881 to head 6670fd01568245fe620f2e1de4ffe4747a897477 path comparison: 16 paths exactly equal to the PR scope declaration and .admin/prs/pr-2072.json."
    - "Current-head run 49142122179/job 151169240074 is identified as the ECAP administrative checkpoint only; distinguish it from the historical failed job 115282309275 and do not count skipped or absent evidence as passing."
  required_foreman_qp_checks:
    - "Independently verify the gate/test QP is limited to this revision and the reported fixture outcomes, including the fail-closed missing-control, unresolved-base, truncated-list, and full-range cases."
    - "Verify exact 16-path full-diff equality against both the PR scope declaration and PR manifest."
    - "Reconcile the six manifest workflow-backed controls to current successful evidence; record legacy/external names and missing/skipped evidence as unresolved, without substitution."
    - "Preserve the historical T4 applicability/chronology and unavailable original rejection provenance; do not create a retrospective wave-start pre-brief or alter prior findings."
  ecap_required: true
  ecap_expected_artifacts:
    - "Existing appointment return: .agent-workspace/execution-ceremony-admin-agent/bundles/PREHANDOVER-pr-2072-setup-repair-20261009.md"
    - "Existing appointment return: .agent-workspace/execution-ceremony-admin-agent/bundles/session-pr-2072-setup-repair-20261009.md"
  final_iaa_focus:
    - "Independently assess the affected lane-gate and test delta at the submitted head under the CI_WORKFLOW overlay; preserve the original T4 classification."
    - "Confirm the gate revision does not replace, broaden, or rerun the original setup-source QP."
    - "Keep final IAA, ECAP post-publication reconciliation, and final parity as separate pending obligations; this amendment grants none of them."
  result: PREFLIGHT_BRIEF_COMPLETE
```

## 4. Rejection History

### 4.1 Attributed prior rejection — preserved, not reissued

The prior IAA `REJECTION-PACKAGE` is reported in PR #2074 comment #6057903034 and referenced again in comment #6143910595. The reported findings were OVL-CI-005 and missing PR-2072 scope/admin parity.

The original private IAA response, session, and token provenance could not be recovered. They are unavailable and are not reconstructed or replaced here. The later exact-source setup run and published PR-specific administrative inputs are new evidence; this limited invocation makes no formal disposition of the earlier OVL-CI-005 finding.

## Record Metadata

- Created by: `independent-assurance-agent`
- Authorship date: `2026-10-13`
- Current purpose: T4 applicability and chronology preparation only
- Final IAA assessment/token: pending
- ECAP acceptance/final parity: not established by this record
