# PR2090 safe activation plan — 10 December 2026

**Status: preparation independently reviewed; activation is not authorised or ready.**

The separate plan review found no remaining blocking preparation defect. Its
[summary](review-summary.json) records 50 plan tests, 94 independent negative probes
and additional ordering checks; the unchanged core gate suite adds 60 tests. This
is plan/coding review, not formal IAA acceptance or permission for live actions.

The owner has approved the narrow protected-base **design exception**. The exact
instruction and its limits are recorded in [owner-design-decision.json](owner-design-decision.json).
This records a decision in this chat, not a GitHub approval, IAA token, historical
appointment or permission to merge. The original gate implementation reviewed at
`af2a51477dc27bc109c0f07022ec5b15209a496f` remains the design baseline.

## What still needs the owner's approval

| ID | Approval still needed | Exact scope and exclusions |
| --- | --- | --- |
| A1 | Publisher and access | Approve a dedicated **checks-only** GitHub App for repository ID `1108482416` (`APGI-cmy/maturion-isms`), or an independently verified equivalent existing publisher. Proposed App permission: Checks **write**, plus GitHub's automatic Metadata read. No Contents/Actions/Admin write, repository bypass, webhook, OAuth or other repository access. Approve a new protected key environment restricted specifically to the `main` **branch**, initially owner-reviewed. App registration, installation and key entry are not approved by the design exception. |
| A2 | Controlled bootstrap installation | Approve the **final reviewed gate-only commit SHA** and installation window, after publisher implementation/review and deployment interlocks are complete. If broken gates prevent an ordinary merge, approve a transparent, one-PR bootstrap disposition through the repository's governance process. This does not waive CodeQL, approve PR2089 or invent historical evidence. No future unreviewed SHA is pre-approved. |
| A3 | Exact live activation settings, in probe mode | After actual App/installation IDs and source are verified, approve the two workflow-scoped event policies and the four existing required-check **source App IDs**. Preserve all names, strictness, bypass actors, CodeQL/code-quality rules and unrelated settings. This is a separate live configuration decision, not already approved. |
| A4 | Final promotion to enforcing authority | Approve promotion from `probe` to `enforce` only after the required positive and adversarial hosted tests have passed on the installed source. Probe runs cannot emit successful required check names. Cancellation or a stale result cannot retain a misleading formal pass. |

These approvals can be assembled into a controlled execution window once the exact
IDs and reviewed SHAs exist. Until then, A2/A3/A4 are **not actionable approvals**:
they name what must be resolved, not a request to approve unknown code or access.
Billing, CodeQL changes, privacy change, PR2089 merge, PIT commissioning and exposed-key
retirement remain outside this package. The already granted design exception does
not need to be requested again.

## Non-approval work still required

**E1 — publisher implementation and review.** The current PR2090 code evaluates
from protected base, but it does not yet implement the dedicated App publisher.
The [publisher profile](publisher-profile.json) is a configuration proposal, not a
registered App or executable publisher. Implementation must be completed and
independently reviewed before bootstrap approval is requested against a final SHA.
No current preparation result claims that this engineering work is finished.

The publisher contract must enforce all of the following:

- Evaluator, publisher code and workflow graph come from the reviewed protected
  base. PR files, strings and artifacts remain bounded data. No head-code execution,
  PR-controlled dependency/configuration loading, artifact-supplied conclusion,
  or implicit trust in an upstream workflow's success.
- Read current PR and workflow-run identity with the workflow's **read-only** token.
  Verify canonical repository, PR number, open state, exact head/base SHA, permitted
  target event, workflow path, protected workflow source SHA and run attempt. Refresh
  current PR identity before publication. A stale head/base publishes no success.
- Use an App installation token limited to the single selected repository and
  Checks write. Verify actual App and installation identities; no PAT, user-token
  or generic Actions fallback. The App is never a ruleset bypass actor.
- Only trusted workflow `needs` results determine the fixed check names. Success
  requires every applicable result to be explicit success. Missing, failed,
  cancelled or unexpectedly skipped checks block. Neutral/skipped is not a substitute
  for failure. Include PR/head/base/source/run/attempt provenance in the evidence.
- Start or invalidate the App's evaluation before reviewing. A cancelled, failed
  or superseding rerun of the same SHA must not leave an accepted older success.
  Verify the real Checks API lifecycle and native ruleset behavior; do not assume
  duplicate-name ordering or a local fixture proves this.
- The private key is entered directly by the owner into
  `isms-formal-gate-publisher`, secret `FORMAL_GATE_APP_PRIVATE_KEY`. Never put it in
  chat, Git, logs, artifacts, ordinary repository secrets or untrusted jobs. Use
  selected deployment branch `{name: main, type: branch}`; not `*`, a tag named
  main, `refs/pull/*/merge`, or the protected-branches fallback that allows all
  branches when no branch protection exists. Initially require the owner's approval
  before releasing the key. Any later relaxation needs explicit review/approval.

**E2 — deployment interlocks.** Refresh provider metadata before installation.
The 9 December inventory identifies three Render services deploying main on commit:
`srv-d6i47fk50q8c73aug28g`, `srv-d8e28mh9rddc73efl38g`, and
`srv-d8e279kp3tds73844kjg`. Four Vercel projects link to main: `maturion-pit`,
`maturion-isms-mmm`, `maturion-isms`, and `maturion-isms-portal`. Account for provider
Git integrations as well as GitHub deployment workflows; a gate-only source diff
does not itself prevent a production deployment. Record current deployment IDs,
commit SHAs, settings and an approved prevention/recovery method. If safe deployment
isolation cannot be established without changing an out-of-scope setting, stop
before merging and obtain that specific operational approval.

The checked main deployment workflows have path filters, but those do not prove
Vercel/Render Git integrations will skip a main commit. Do not use `[skip ci]` to
avoid security checks. The PIT workflow explicitly documents an integrated shell
using `isms-portal`; this plan does **not** classify that build target as erroneous
or propose changing it. The absent callback sender and live write-schema mismatch
remain separate PIT commissioning issues.

**E3 — current-head governance.** Obtain the repository's actual formal acceptance
or an explicit scoped bootstrap disposition. The owner-approved trigger-design
exception does not cure PR2089/PR2090 historical delegation/prebrief/POLC chronology,
or turn independent coding review into formal IAA acceptance. Do not edit timestamps,
appoint historical actors or manufacture tokens to make a check green.

**E4 — inherited evidence acceptance.** The existing narrative/label shortcuts and
current-PR/head/canonical binding gaps are not repaired merely by moving execution
to protected base or changing the publishing App. Constrain or replace them under
the governing policy and independent review. Forged, stale or unrelated evidence
must fail the real evaluator before it can publish authority. This is engineering
work, not another approval that can substitute for a failing test.

## Safe installation and activation order

1. Agree the publisher approach and proposed A1 scope, then implement and independently
   review E1/E4 **before** registration, installation or key provisioning. After that
   review and the exact A1 access approval, the owner provisions the App and protected
   environment directly. Capture the real App and installation IDs in a new reviewed
   record. The repo owner is currently a **User**;
   organization required-workflow features and an ownership/billing change are not
   assumed. A separately approved alternative must offer equivalent trusted-source
   enforcement.
2. Complete E1–E4 and freeze the final gate-only diff. Re-run CodeQL, candidate
   tests and plan checks. Confirm the application, lockfile and CodeQL workflow
   blobs are unchanged. Obtain A2 for that exact SHA and controlled window.
3. Install the reviewed evaluator **and publisher** on protected base. The old
   base cannot execute a helper present only in a PR. Keep target events blocked
   and the publisher in `probe` mode. Do not call this step live restoration.
4. After A3, change **only** the four existing required-check source IDs from
   Actions App `15368` to the verified distinct App. Do this before enabling target
   events. In probe mode the App must emit only `formal-gate-probe/<context>`, so the
   four required contexts stay unsatisfied and merging remains blocked. Never set
   source to `any`, remove a required context, weaken strictness or add a bypass.
5. Apply the complement policy first, then the explicit three-workflow allowance,
   using [event-policy-drafts.json](event-policy-drafts.json). The complement denies
   `pull_request_target` everywhere else, while preserving other documented events,
   including CodeQL's PR/push/manual/scheduled events. This avoids depending on
   uncertain fallback behavior for workflows not covered by a scoped allowance.
   Re-read actual policies and verify effective behavior; the drafts are not API
   acceptance or proof of inheritance semantics.
6. Run all hosted cases below. Keep normal required contexts unsatisfied throughout.
   Re-read ruleset and policy states and check exact installed source hashes.
7. After A4, enable enforcing publication and test a fresh, genuinely eligible PR.
   Then test genuine failures and cancellation again. Required check App identity
   must be the selected publisher. Remaining genuine evidence/policy/product failures
   must still block. Never use PR2089's unresolved history as a fake positive case.

## Required hosted proof

| Case | Required observation |
| --- | --- |
| Valid eligible canary | Correct PR/head/base/source/run identity and the selected App ID; only probe names before A4. |
| Wrong App, same names | Actions App `15368` or another App reporting all four names does not satisfy protection. |
| Replaced PR-side workflow/helper | Cannot alter the protected evaluator, read its key, or create an accepted formal pass. |
| Head or base advances during evaluation | Old identity produces no success for the current candidate. |
| Failed, cancelled, skipped or missing review | Blocks; include cancellation of a rerun after an earlier success on the same SHA. |
| Forged/stale evidence and deleted proofs | No base fallback, keyword-only success, fabricated chronology or unbound assurance is accepted. Existing legacy narrative/label logic is a separate acceptance limitation to resolve before authority is promoted. |
| Untrusted branch/tag/fork requests key environment | Access denied. Test the main-named tag, fork branch main and PR merge ref too. |
| Unrelated target workflow | Still blocked; ordinary CodeQL/test events continue to run. |
| Runtime side effects | No application deploy, credential rotation, user-data write or billing/privacy change. |
| Final configuration comparison | Only approved event policies and four source IDs differ. CodeQL/code-quality rules, other protections, permissions and bypass actors remain identical. |

Local fixtures and a successful preview workflow do not establish these hosted facts.
Do not promote authority while any test is unimplemented, inconclusive or failing.

## Fail-closed rollback

If any activation proof fails, keep the four requirements bound to the selected App
and keep merging blocked. Stop enforcing publication/revert to probe. Explicitly
deny the three target events **before** reverting protected evaluator code; do not
reactivate the old head-executing workflow under an allowance. Preserve logs and
the exact before/after configuration. Do not restore generic Actions as a source,
remove checks, use admin bypass to resume ordinary merging, or restore compromised
keys. Restore deployment settings only through the approved operational procedure.
Emergency App-key revocation/replacement is an owner security action, not an
automatic attempt to keep checks green.

## Review tooling and current facts

The five JSON records are review material. The offline CLI has no HTTP client or
apply mode:

```text
node .github/scripts/formal-activation-plan.cjs
node --test .github/scripts/formal-activation-plan.test.cjs
node .github/scripts/formal-activation-plan.cjs --preview-ruleset VERIFIED_APP_ID
```

The last command only renders a candidate after a real, independently verified App
ID is known; its output is not approval. It refuses App `15368` and every Integration
already present in the baseline's bypass actors. The delta checker
requires every other writable ruleset field to remain byte-equivalent after
canonical JSON comparison, including CodeQL/code-quality rules and bypass actors.
Validation success means this preparation is consistent, **not** that live approval
or runtime identity is authenticated.

Source hashes in `baseline.json` are SHA-256 of the **exact Git blob bytes**: gate
files at `reviewed_gate_head`, and the CodeQL workflow at `main_sha`. Obtain bytes
with `git cat-file blob <commit>:<path>` through a binary-safe API. Do not hash a
Windows working copy, normalize line endings, or redirect through a text-encoding
shell pipeline. The recorded JSON-ruleset hash uses recursively sorted object keys
and compact UTF-8 JSON; array order is retained. File hashes are not secret digests.

At the 10 December planning-start refresh: public User-owned repository, main
`ea356ca6a4f75324b14a57bbe9fbe2632d2ef5ee`, PR2090 draft/blocked at the approved
design head, four required checks bound to App15368, zero explicit Actions policies,
and no `isms-formal-gate-publisher` among 17 deployment environments. Zero explicit
policies does not establish absence of GitHub built-in protections. Production
provider metadata remains dated 9 December and must be refreshed before A2.

This preparation does not make ISMS private. Future private-repository entitlement
and key-environment protection must be verified separately; no upgrade or billing
change is approved here.

## Primary references

- [Protected target execution and public-repository event policy](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)
- [Workflow-scoped Actions policy API](https://docs.github.com/en/rest/actions/policies)
- [Check runs require an App with Checks write](https://docs.github.com/en/rest/checks/runs#create-a-check-run)
- [Required checks and source integration](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [Environment branch restrictions and key access](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
- [Public/private environment availability](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
