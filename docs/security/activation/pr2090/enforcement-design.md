> Current status: the owner approved G2 implementation and independent review on 10 December.
> [Decision](owner-g2-decision.json); [implementation checkpoint](G2_IMPLEMENTATION.md).
> The following original design/wording remains historical context, not a new approval request.

# G2 safe enforcement design: supervised admission and native release

**Proposal for independent design review. Not approved, implemented or activated.**
The existing runtime remains probe-only and rejects `enforce`. Nothing in this
proposal enables it. The already approved protected-base trigger exception remains
valid; G2 is a separate, prospective lifecycle decision for ISMS only.

## Recommendation and the decision it requires

Use two distinct authorities: an immutable App-authenticated assessment of admitted
work, and GitHub-native approval of the particular PR by one designated independent
release IAA. Allow only the owner to perform an ordinary, supervised PR merge.
Keep unattended merging disabled. This is a supervised release model, not an
unattended continuous-revocation service.

G2 **changes the earlier contract**. Evidence must be no older than 24 hours and
unexpired when first admitted. After admission, that historical assessment does
not expire merely because time passes. A same-head diagnostic rerun is not itself
an authority-revocation event. Native rejection/dismissal and an explicit hold are
the release controls. If continuous 24-hour expiry or automatic instantaneous
revocation after every arbitrary rerun remains mandatory, **do not approve G2**:
the current App approach stays blocked. No local test, polling interval, backdated
timestamp or approval-shaped flag supplies the missing atomic GitHub primitive.

```mermaid
flowchart LR
    A[App: immutable assessment] --> D[No-bypass native admission rules]
    B[Native designated IAA approval of this PR] --> D
    D --> E[Owner-only PR custody]
    C[Fresh per-PR release brief and exact head] --> E
    E --> F[Owner supervised merge]
```

The release brief and owner protocol are not an atomic provider-side custom hook.
They are explicit human-supervision controls. GitHub enforces native review and
custody rules; the owner remains responsible for the exact release decision.

## Why more asynchronous invalidation is insufficient

The previous broker correctly authenticates source and events, but it cannot
change a cached passing check before a notification reaches it or during a failed
API update. Also, native approval is not a custom wall-clock lease. Requiring a
native Actions mirror alongside an App result does not establish continuous
expiry, and same-name requirements from two Apps are not assumed to form a proven
AND gate. Native required-workflow and merge-queue alternatives need ownership/
capability changes beyond this User-owned repository; none is proposed here.

The new design does not hide those limits. An assessment is an immutable historical
fact; current permission to release is a separate, native, PR-specific decision.

## Native controls proposed for main

Two new additive rulesets are proposed. The offline renderer emits review-only
payloads; it has no HTTP, apply or merge operation. Server acceptance and behavior
must be commissioned before release.

1. **No-bypass admission overlay**, exactly `refs/heads/main`, with no bypass actors.
   Require the four existing check names from the verified dedicated publisher App
   AND a required code-owner approval. Require one approval, dismiss stale reviewable
   changes, require approval by someone other than the last pusher, resolve review
   threads and preserve the extra-approval behavior for unattributed Copilot work.
   Include creation/deletion/force-update protection. Restrict review dismissal to
   owner user ID `253484265` using the current ruleset `dismissal_restriction`
   field. Do not substitute the organization-only classic branch-protection shape.
2. **Merge custody**, exactly main, with an update restriction. Its closed state
   has no bypass actors. Its supervised window permits only repository role 5
   (the sole personal-repository owner/admin), and only through PRs. It grants no
   bypass in the admission overlay. Verify actual ownership/permissions and reject
   unknown additional administrators or ownership drift before opening a window.

A review-only overlay is insufficient: existing baseline bypass actors could skip
App checks once review passed. Therefore the overlay itself contains both native
review and all four App-source requirements. The baseline's four source IDs would
also be rebound to the same verified App. Its CodeQL, code-quality, strictness,
other rules and existing bypass list remain byte-equivalent. This does not claim
that existing baseline CodeQL bypass powers have been removed. No new CodeQL bypass,
setting change or failed-CodeQL waiver is authorized.

Role 5 proves an account/role, **not human presence**. A workflow or bot with an
owner PAT/OAuth credential can act as the owner; an Administration-capable App can
edit/remove the rules. Before commissioning, inventory effective control-plane
and main-write/PR-merge credential authority, installed-App scopes and automation
paths using owner credentials, without exporting token values. Quarantine all
unattended owner-credential merge paths or prepare a separately reviewed, exact
owner-per-PR delegation. Any remaining unknown authority keeps custody closed.
The current role-count observation is not that inventory; credential isolation
is unverified. The connected credential could not use the App-user-token
installation-list endpoint (HTTP403); no new token was requested. Privileged owner/delegate compliance is a trust boundary, not a
capability the native role filter can establish.

The main-branch CODEOWNERS proposal has one designated IAA for `*` and for the
CODEOWNERS file itself, with no later exceptions. The base version controls native
review. The chosen account needs write access; this is **not** a review-only grant.
Its genuine human/role independence and numeric ID must be verified separately.
Two accounts must not be presumed independent merely because their IDs differ.
At present no independent IAA is selected and no CODEOWNERS file is installed.
For unattributed Copilot work, the preserved extra-approval setting can require
more than the one designated IAA approval. Verify actual counts and appoint any
additional eligible independent reviewers prospectively; do not disable the rule.

Invalid syntax, an ineligible owner or lost write access can remove owner assignment
rather than give a safe failure. Commission that behavior and verify syntax,
catchall coverage, assigned owner and eligibility in every release brief. Identity,
login/access or CODEOWNERS changes require a closed native hold first. An ordinary
writer's approval must never be accepted as a substitute. Do not add fallback
owners casually: any-one-owner semantics and surviving approvals change revocation.

Repository auto-merge is currently **enabled**. A later exact A3 proposal must set
`allow_auto_merge: false`, remove/verify existing queued auto-merge intentions,
and check other unattended update paths. This setting has not been changed.
The publisher keeps Checks write plus Actions/PR read and automatic Metadata read;
it gets no Contents/Admin write, merge permission or custody bypass. Existing
Apps and the other write collaborator must be denied ordinary main updates by the
new custody rule, even if they bypass a baseline rule.

## Immutable admission, native revocation and source epochs

At first admission, independently verify actual repository/PR/head/base, protected
workflow source and run attempt, all required job results, complete scope and
canonical evidence, real issuer/producer separation, and fresh unexpired assurance.
Use real provider timestamps; never backdate or repeatedly renew a success to
manufacture freshness. Preserve the authenticated assessment and its source/run/
review provenance. Current labels, prose or diagnostic artifacts cannot mint it.

One designated IAA is the native release owner for a policy epoch. The authentic
native approval must be on this PR/current head. GitHub's author/last-pusher checks
are useful but do not prove all coauthor or human independence: admission must also
reject known producer overlap, and real governance appointments remain necessary.
An IAA changing its review to REQUEST_CHANGES, or the owner dismissing the counted approval
must block release natively, including while the broker is offline. Do not rely on
IAA self-dismissal bypassing the owner-only dismissal restriction. A comment or
an edit to the text of an already consumed review is not defined as revocation.
Review-dismissal restrictions and all approval/rejection/reapproval transitions
must be tested. The owner must not dismiss a rejection to evade genuine findings.

On discovering counterevidence, the designated IAA may submit native
REQUEST_CHANGES immediately; it is a PR hold and must not wait for an available
owner. The owner stops release and verifies the rejection. Before an authoritative
reevaluation or any policy/identity change, the owner also closes global native
custody and verifies that hold, then rotates the head/changes the fenced state
before the new evaluation. A failed/cancelled new head has no old success
for that head. Arbitrary same-SHA reruns remain diagnostic; known counterevidence
requires an immediate stop/hold, not an ignored failure. There is no promise of
zero human-response latency to a previously unobserved defect. This boundary must
be accepted explicitly in G2, never described as the old guarantee passing.

Pin the full approved base commit as the source/policy epoch initially. Every main
advance, policy/evaluator/CODEOWNERS/issuer change requires renewed source admission
and a fresh release brief before a subsequent release. Do not infer exact base
identity from strict up-to-date checks: a base advance already in the PR ancestry
or an empty/same-tree change may not invalidate those checks or native approval.
No automatic content-equivalence epoch migration is included.

## Owner release brief and custody protocol

Every release is a separately supervised, single-candidate decision. A future
read-only authenticated guard must prepare a fresh brief; the model delivered here
is only a fixture simulator, **not that guard**. The brief must verify:

- Exact repository, PR, current head/base/epoch, publisher identity and the
  certificate's PR reference. Native Checks are SHA-scoped: a cached App result
  from another PR sharing the head must fail the brief even if GitHub displays it.
- Genuine designated native approval AND the provider's aggregate review decision,
  current eligibility/assignment, all blocking reviews, known role separation and
  actual approval counts (including unattributed-work extras). Review text alone
  is never native authorization.
- Actual current CodeQL passage on the exact candidate and recent authenticated
  failure/cancellation outcomes, with any disposition genuinely reviewed. An
  unresolved cancelled/failed run stops release; a genuine mechanical failure
  requires correction and new assessment, not a Boolean or blanket diagnostic
  exemption. Cancellation of an unnecessary duplicate may be explicitly disposed
  without pretending it passed. This is supervised protocol, not instant native
  cancellation enforcement.
- Effective no-bypass overlay, custody identities, disabled auto-merge/no queued
  intent, unchanged baseline CodeQL/other fields, and no unexpected control-plane
  drift, plus completed credential-authority inventory and disabled unattended
  owner-token paths. If the API or verification fails, the owner does not release.
- Explicit owner decision for that one PR/head, conditional-head merge and no
  concurrent owner main/configuration operations. A subsequent candidate needs its
  own brief. Main/base drift is not silently accepted.

The owner is the only normal merge actor, so an invalid brief cannot be turned into
an unattended merge by a writer or publisher. The GitHub owner can still edit rules
and controls; preventing the ultimate owner from doing that is outside this model.
Trusted owner/IAA compliance, secret custody and semantic review quality are genuine
trust assumptions, not mechanically proven facts. A concurrent owner operation or
intentional disregard of the brief is outside the supervised release contract.

## Installation and commissioning contract

G2 authorizes design/implementation only. Implement the new immutable-admission and
authenticated brief guard, independently review a final SHA, then request actual
A1/G1 grants. Keep the old `enforce` switch unavailable. New mode/configuration
must be separately implemented and reviewed; a G2 Boolean cannot enable it.

A2 still needs an exact reviewed bootstrap SHA, main base, named operator/window,
deployment safeguards and genuine formal acceptance or prospective scoped
bootstrap disposition. A one-PR custody window is not technically scoped to a PR
by GitHub itself: only the owner may use it for the named conditional-head operation.
The exact installation mechanism needs later review. No historical evidence is
fabricated and PR2089 remains outside the grant.

A3 then configures native rules, source bindings and scoped event policies under
**closed custody**. An explicitly approved commissioning phase may emit real formal
check names only while no main update is permitted. This is separate from live
release, solves the circular positive-test requirement, and needs exact IDs/source.
Do not silently call such publication a harmless probe. Probes keep their prefix.
The test plan includes both successful assessment/native approval and each missing
side, wrong App, old baseline bypass actors, wrong release actor, direct/force push,
creation/deletion, disabled auto-merge, rejection/dismissal, last pusher, same head
across PRs, same-tree/new-head, base/policy drift and the broker-offline cases.

All hosted observations must come from the actual User-owned repository/config,
not the offline model. Test owner bypass interaction, code-owner ineligibility,
dismissal restriction acceptance and unattributed additional-approval cases. If
any prerequisite is unsupported or inconclusive, remain held. A4 authorizes the
owner-supervised release window only after those proofs; it authorizes no bot,
ordinary admin bypass, deployment, privacy change, key retirement or PR2089 merge.
Rollback closes custody first, verifies the native hold and preserves audit records;
keep no-bypass approval/App requirements and never restore generic Actions source
or compromised keys merely to make merges possible.

## Alternatives and explicit non-goals

- Strict continuous expiry/latest-arbitrary-rerun revocation: remains blocked; this
  design does not satisfy it. Keep the current hold if that contract is retained.
- Polling/webhooks alone, TTL claims, backdated completion times or auto-renewal:
  rejected as substitutes for provider-side authority.
- Native required workflows/merge queue after ownership/capability changes: a
  separately scoped future option, not a reason to change billing or ownership now.
- Fully unattended release or a merge-capable App: not proposed.

## Evidence and primary references

[enforcement-design.json](enforcement-design.json) records the unapproved contract.
[enforcement-design-approval.md](enforcement-design-approval.md) gives exact G2 wording
and later decision boundaries. The offline renderer/model has no apply/merge path;
its fixture tests establish consistency and expose changed semantics, not provider
behavior or live acceptance.

- [Native rules and review behavior](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [Ruleset API fields](https://docs.github.com/en/rest/repos/rules)
- [CODEOWNERS scope, eligibility and base selection](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
- [Native approval/rejection behavior](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)
- [Review dismissal](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/dismissing-a-pull-request-review)
- [Personal repository roles](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository)
- [Workflow-source ruleset capabilities](https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [Merge queue capabilities](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)
