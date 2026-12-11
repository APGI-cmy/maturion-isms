# Authenticated evidence engineering — PR2090

This is a proposed implementation for independent coding review. It grants no
authority, appoints no agent, creates no assurance token and changes no live
repository policy. The protected-base policy has **empty CodexAdvisor and IAA
issuer lists**. Their numeric GitHub identities need explicit owner selection,
verification and approval against the final source before installation. Empty
lists deliberately prevent a positive authority result.

## Changes and remaining acceptance boundaries

The three formal workflows retain their existing job IDs and display names.
`governance-alignment` now runs for every PR. Labels, branch names, arbitrary issue
numbers, PREHANDOVER keywords and historical token files cannot waive executable
checks. Scope, candidate YAML and tracker validators always execute. Agent-contract
format detection no longer skips automated-looking PRs. A deleted contract fails
pending a separately governed retirement path; it is not silently classified as
valid format.

`formal-evidence.cjs` reads issuer policy and CANON_INVENTORY from **exact protected
base Git blobs**, never candidate policy or Windows working-copy bytes. It verifies
the live PR's numeric repository identity, number, open state, head SHA, base SHA
and base branch. Candidate artifacts must be regular bounded Git blobs at the
exact head. Deleted artifacts cannot inherit base evidence. Candidate canonical
inventory must exist as nonempty JSON data; candidate canon never defines issuer
authority. The verifier does not pretend JSON syntax proves semantic alignment.
That finding must be explicitly assessed in authenticated independent assurance.

An authority review is a submitted GitHub **APPROVED review** on the exact current
head. Its numeric `user.id` must belong to the independently approved protected
issuer list. The latest submitted review by each issuer supersedes older ones,
regardless of API ordering. A later dismissal, rejection, comment, malformed
envelope or stale identity blocks. One trusted issuer cannot hide another trusted
issuer's rejection. Approval expires at the stated time, at most 24 hours after
submission. HTTPS GitHub API `Date` supplies runtime freshness time. The external
publisher must invalidate results on review events and expire old results even
when no webhook arrives; evaluator success is not perpetual authority.

IAA issuer IDs must be distinct from CS2, configured CodexAdvisor identities, the
server-authenticated PR creator and every returned GitHub commit-author identity.
The last exclusion is conservative: Git author metadata is not authenticated
signer identity. The mechanical self-modification check rejects an authenticated CodexAdvisor
changing its own contract, independently of Git names or a CS2 scope review.
Actor authority itself uses only the server-authenticated PR
creator ID and the protected authority matrix; neither Git display names nor a
`verification.verified` flag establishes another account as the signer.

The existing canon's CS2 direct-action exemption applies only to conditional
agent-contract CS2/IAA checks, using authenticated PR-creator ID. It does not waive
general gate, stop-and-fix or governance-alignment assurance. A CodexAdvisor PR
requires the explicit CS2 scope review and independent IAA review.

## Proposed review envelope

Submit the complete JSON object as the review body, not a prose keyword or fenced
fragment. Values below are descriptive examples, not issued evidence:

```json
{
  "schema": "apgi-formal-evidence-v1",
  "repository": "APGI-cmy/maturion-isms",
  "pr_number": 2090,
  "head_sha": "EXACT_40_HEX_HEAD_SHA",
  "base_sha": "EXACT_40_HEX_BASE_SHA",
  "canon_sha256": "SHA256_OF_EXACT_PROTECTED_CANON_INVENTORY_BLOB",
  "roles": ["gate", "stop-and-fix", "iaa"],
  "conclusion": "ASSURANCE-TOKEN",
  "expires_at": "ACTUAL_UTC_EXPIRY_WITHIN_24_HOURS_OF_SUBMISSION",
  "evidence_path": ".agent-admin/assurance/iaa-token-session-ACTUAL.md",
  "evidence_sha256": "SHA256_OF_EXACT_HEAD_ARTIFACT_BLOB",
  "checks": {
    "prehandover": true,
    "stop_and_fix": true,
    "governance_alignment": true
  }
}
```

The artifact and review must represent real completed assurance under canon. This
schema cannot make a separate coding review into an IAA appointment or retrospectively
repair missing delegation/prebrief/POLC chronology. Unknown or incomplete reviews
stay blocked. A human cannot approve a failed mechanical test into success.

For `roles: ["cs2"]`, the envelope also contains `layer_down_issue`,
`layer_down_issue_sha256`, `authorized_actor_id` and `authorized_files`. The file
list is the exact sorted agent-contract diff, each item `{ "path": "...",
"sha256": "..." }`. The supporting owner-created issue body is a JSON scope
record containing the same repo/PR/head/base/canon identities, `role: "layer-down"`,
`policy: "AGENT_CONTRACT_FILE_PROTECTION_POLICY.md"`, `authorized_actor_id` and
the identical `files` list. The native review binds the exact UTF-8 issue-body
SHA256 and the complete authorized file list. An arbitrary issue reference fails.

The **current CS2 native review is the authoritative grant and revocation channel**.
The issue corroborates canonical provenance. Canon §3 Step 2 requires that issue
with exact scope; it does not make ordinary issue closure a revocation mechanism.
Closure alone therefore does not invalidate an otherwise valid current review.
Issue edits cannot expand the immutable review-bound scope, and a new evaluator
fails when its supporting snapshot differs. To revoke the actual grant, dismiss
or replace the native review. No new broker Issues permission is needed for this
model; the audit job uses only `issues: read` to corroborate the supporting record.

## Required owner decisions before use

- Approve the final evidence-policy schema and verified **numeric** CodexAdvisor
  and independent IAA issuer identities. None are provisioned or assumed here.
- Approve the explicitly bounded current-head native review channel, its 24-hour
  maximum lifetime, the supporting issue snapshot and fail-closed handling above.
- Obtain actual formal review/acceptance or a scoped bootstrap disposition for
  the exact installation SHA. This source work does not grant that disposition.

GitHub review events do not directly rerun these target workflows. After changing
or issuing evidence, an authorized operator must rerun the protected evaluations;
the external publisher must reject pre-change runs. No Actions-write App permission
or unattended rerun authority is introduced here.

## Local verification

74 dedicated evidence tests cover authenticated positive fixtures, wrong identities,
stale head/base/canon, self-assurance, missing/expired/dismissed approvals, later
rejections, arbitrary issues, scope mismatch, deleted/symlink evidence, inherited
label/narrative bypass removal and Git-failure handling. Existing gate/data suites
remain separate. These are synthetic tests, not real IAA issuance, hosted acceptance
or production enforcement proof. Independent review remains required.
