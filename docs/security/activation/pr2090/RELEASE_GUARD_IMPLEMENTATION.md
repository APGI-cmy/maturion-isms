# G2 read-only release guard implementation

This source implements the authenticated release-brief guard required by approved
G2. It has not been run against live controls, and it does not merge or activate
anything. Current ISMS controls/identities are unprovisioned, so the live baseline
must remain blocked. G2 implementation approval is not a release grant.

## Operator entry point and credential scope

The only CLI operation is:

```text
node .github/scripts/formal-release-guard.cjs --inspect --config REVIEWED_CONFIG --pr EXACT_NUMBER
```

`G2_RELEASE_READ_TOKEN` must be supplied through an owner-approved protected
credential mechanism. Never paste it into chat or a command argument. It is
removed from the environment after capture and never printed. This is a separate
**read-only inspection credential**, not the publisher App private key. Metadata,
Contents read, Actions read, Pull requests read and code-scanning/security-events
read are needed for the selected ISMS repository. Actual supported fine-grained
scope names/entitlement must be verified before provisioning. This implementation
does not create that credential or broaden the publisher App's permissions.

The transport permits canonical GET requests to the fixed GitHub API host and one
constant GraphQL `query` for aggregate native PR state. Its credential-bearing
low-level transport is a private class method. There is no exported arbitrary-URL
POST escape, mutation document, merge endpoint, settings operation, token creation,
App installation or activation option. Redirects fail, requests have timeouts,
JSON streams/pages have bounds, enumeration count mismatches fail, and upstream
error details are discarded. Immutable Git objects are cached only by exact SHA
within one inspection to reduce latency; current PR/rule/review/check observations
are never cached.

## Authenticated checks

The guard uses actual read responses, not a local `approved:true` object. It:

- Verifies public User-owned repository identity, the exact main/base epoch, one
  configured candidate, open/non-draft state and disabled auto-merge/no intent.
- Uses the shared control verifier to re-read the complete effective native rule
  inventory, exact baseline/overlay/custody payloads, no-bypass review-plus-App
  conjunction, owner-account custody, actual collaborators, protected CODEOWNERS
  bytes/native parser errors and protected issuer/canon policy.
- Requires a separate, current, authenticated **owner APPROVED review** for
  `purpose: supervised-release`, pinned to the complete configuration digest and
  immutable evidence/control PR. Closed-commissioning authority is rejected.
  Every mandatory hosted observation and credential-authority inventory artifact
  is digest-bound to immutable Git bytes and a provider provenance record. These
  are authenticated owner attestations about hosted records, not independent proof
  that hidden credentials or human independence are safe.
- Requires exactly one explicit successful App check for each of the four formal
  contexts. All checks must carry the same canonical immutable admission
  certificate, exact publisher identity and external publication ID. The admission
  validator checks historical evidence freshness at its actual admission time;
  the certificate does not expire just because time later passes.
- Rejects another PR sharing the head, any changed head/base/policy epoch, wrong
  certificate scope, duplicate App checks or missing provenance. A native check's
  SHA alone is never a PR-specific release decision.
- Requires the designated IAA's effective exact-head APPROVED review, numeric
  ID/login/write eligibility, native aggregate `reviewDecision: APPROVED`,
  `mergeable: MERGEABLE` and `mergeStateStatus: CLEAN`. It rejects other native
  blocking review state through the aggregate decision. GitHub enforces approval
  by someone other than the last pusher via the verified native rule and aggregate
  decision; REST Git author metadata is not misrepresented as push identity.
- Completely enumerates known PR creator/commit author/committer identities and
  rejects unknown identities, changed producer provenance or IAA overlap. It
  cannot prove undisclosed human participation or genuine reviewer competence.

## CodeQL and diagnostics

Successful CodeQL Actions execution alone does not prove that code-scanning rules
passed. The guard also requires the provider's aggregate clean merge state and
reads current CodeQL scanning analyses/open alerts under the unchanged rule's
thresholds. The guard credential needs read permission for these endpoints; an
authorization failure or unknown analysis/severity shape blocks.

The existing CodeQL workflow uses default `pull_request` checkout, which analyzes
GitHub's synthetic merge commit. Actions run `head_sha` must match the PR head;
scanning analyses must instead match the current `refs/pull/N/merge` SHA, whose
Git commit parents are verified as the exact base and head. The PR merge SHA,
live merge ref, each required language category and latest analysis must agree.
The latest analysis must also carry `.github/workflows/codeql.yml:analyze`, the
expected language environment and merge ref, with creation inside the actual
trusted run interval. These metadata shapes were checked read-only against the
existing PR2090 analyses; that lookup is not hosted G2 acceptance. Existing
security-events-write/upload credentials must be included in the control-plane
inventory: a metadata origin field is not a cryptographic defense against a
privileged writer able to falsify uploads or change the controls.
The source CodeQL workflow must match the protected source bytes. It is not edited.

The guard enumerates the latest actual run/attempt for each workflow on the head.
Any failure, cancellation, unexpected skip, pending or unknown outcome blocks.
It does **not** implement automatic disposition of legacy/diagnostic failures.
That conservative hold is intentional: a future authenticated exact-run disposition
mechanism would require separate engineering and review; no prose or Boolean can
waive a genuine failed mechanical check. Current real repository failures are not
declared clean by the passing synthetic tests.

## Freshness and output

Two complete snapshots must agree. Changing reviews, checks, rules, native authority,
control grant, CodeQL/diagnostic state, head or base makes inspection fail. Immutable
blob bytes may be reused within the inspection; all mutable reads are repeated.
Authenticated API timestamps and a 45-second inspection budget bound observations.

A successful result is `eligible_for_owner_review: true`, **never** merge authority.
The brief contains exact PR/head/base/epoch/certificate and snapshot digests,
actual observed review/run IDs, API observation time and an expiry no later than
60 seconds or the owner control grant's expiry, whichever comes first.
`merge_authorized`, `activation_authorized` and `live_authority` remain false.

The owner still must separately approve that exact candidate, use a conditional-head
merge and avoid concurrent owner main/configuration operations. This is not an
atomic custom GitHub predicate or proof of human presence. Native custody and a
genuine designated IAA are mandatory in addition to the briefing protocol.

## Local validation limits

The synthetic test suite exercises the real certificate/control/native validators
with bounded API fixtures, regular Git trees/blobs and exact review grants. It
tests cross-PR reuse, producer/IAA overlap, missing/ambiguous controls, wrong App,
review races/revocation, base/head drift, CodeQL merge-ref provenance and findings,
diagnostic cancellation, transport mutations, partial pagination, secret-error
redaction and historical certificate retention. Local tests are not hosted
commissioning, formal IAA acceptance, credential isolation or release authorization.
