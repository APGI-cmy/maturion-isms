> Current status: the owner approved G2 implementation and independent review on 10 December.
> [Decision](owner-g2-decision.json); [implementation checkpoint](G2_IMPLEMENTATION.md).
> The following original design/wording remains historical context, not a new approval request.

# Exact approval preparation for G2

**Unapproved draft. Only G2 design is ready to consider after independent review.**
This document is not an App grant, collaborator invitation, formal IAA appointment,
installation, rule change, merge, deployment or activation instruction. The user
has authorized preparation/review only. All currently selected identities remain
null and the current publisher still rejects enforcing mode.

## G2 — design/implementation decision only

Read the exact enforcement-design.md/json at the reviewed commit containing this
record. If the supervised lifecycle is acceptable, the proposed decision is:

> I approve PR2090 G2, design PR2090-G2-SUPERVISED-ADMISSION-v1, for implementation
> and independent source review only. I accept the explicit change from continuous
> 24-hour/latest-arbitrary-rerun revocation to fresh-at-admission immutable
> assessment plus GitHub-native designated IAA approval and owner-supervised
> release. Admission must use unexpired evidence at most 24 hours old. A consumed
> assessment does not automatically expire or get revoked by a same-SHA diagnostic
> rerun; known counterevidence requires a stop and native hold. Authoritative
> reevaluation, identity/policy changes and later base epochs require the documented
> hold/fresh-admission protocol. I accept that this is not a zero-delay guarantee
> for unobserved failures or a fully unattended release model.
>
> Native REQUEST_CHANGES may be used by the designated IAA immediately; it does
> not wait for owner/global hold. Genuine failures and unresolved diagnostic
> outcomes stop release, and current CodeQL must actually pass. Native owner-role
> custody does not prove a human is present: effective control-plane credentials
> and owner-impersonating automation must be inventoried and unattended merge paths
> quarantined before commissioning. These remain unverified prerequisites.
>
> The implementation must add a no-bypass native review-plus-App assessment
> overlay, owner-only PR custody, one genuinely independent designated IAA and
> a fresh authenticated per-PR release brief. Auto-merge must be disabled under a
> later separately approved configuration decision. This approval does not choose
> reviewer accounts, grant write access, provision an App/host/key, approve any
> future implementation SHA, alter live rules or permit a merge/activation.
>
> Keep ISMS public and billing/CodeQL settings unchanged. The previously granted
> protected-base trigger exception stays limited to its original scope. No
> historical chronology waiver, formal IAA token, PR2089 merge or key retirement
> is granted.

If the original continuous expiry/latest-rerun contract must remain unchanged,
do not grant G2; keep enforcement disabled. Do not approve this as an assertion
that the former contract was implemented or that a failed proof passed.

## Separate later approvals — not requested with G2

| Approval | Concrete facts required before the request is actionable |
| --- | --- |
| A1 publisher/host | Final reviewed new runtime, verified App/installation IDs, single repo1108482416, exact read/Checks-write scopes, host/TLS/ACL/state/keys, endpoint/audience and commissioning canary; effective existing control-plane/App/token authority and owner-credential automation inventory/quarantine. No merge/Admin/Contents write or bypass grant. |
| G1 evidence/native IAA | Actual numeric ID/login of the genuinely independent release IAA, producer/owner separation, explicit write-collaborator grant if needed, CODEOWNERS bytes/coverage, actual additional reviewers required by existing rules, and new admission/native review schema. A different account name is not proof of a different person. |
| A2 bootstrap | Exact reviewed implementation head/main SHA, true review evidence or prospective one-PR disposition, installation method/operator/window and deployment interlocks. No unknown future SHA or blanket bypass is approved. |
| A3 closed commissioning | Actual rule IDs and complete before/after payloads: no-bypass admission overlay, held custody, owner-only dismissal restriction, baseline four source IDs, scoped event policies and `allow_auto_merge:false`/queued-intent handling. Only explicitly authorized formal-name canary publication under closed custody; ordinary merging remains blocked. |
| A4 supervised release | Exact hosted proof/source/identity records, verified effective policies and fresh per-PR guard; owner PR-only custody window for a named candidate/head. No automatic merger, ordinary admin bypass, deployment or PR2089 permission. |

A1/G1/A2/A3/A4 remain unapproved and unresolved. Implementation, grants and hosted
proof cannot be supplied by editing a status Boolean in JSON. Current native
capability assumptions must be tested, including fallback/ineligible CODEOWNERS,
review dismissal/rejection, existing bypass actors and main/base/head races.
The published payload renderer is offline review material only; its IDs are
unverified inputs and its output cannot apply anything.
