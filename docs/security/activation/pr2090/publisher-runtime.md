# External probe broker candidate — 10 December 2026

This is runnable **probe-only engineering**, not an installed GitHub App, a hosted
acceptance result or restored merge authority. `mode: enforce` is rejected in code,
even when an approval-shaped object is supplied. The runtime can create successful
`formal-gate-probe/…` checks only. It may invalidate its own older checks, including
formal names, but never creates or restores successful formal requirements.

## Why this candidate stops at probes

A workflow-only publisher cannot invalidate an older success if a rerun is cancelled
before its key-bearing job starts. An external signed-webhook broker plus periodic
reconciliation improves that lifecycle, but **cannot atomically revoke a native
required check before notification delivery or during an API/network outage**.
Native Checks success does not expire automatically when a review expires. A local
test or owner approval cannot remove those facts. E1 therefore remains enforcement-
incomplete, and A4 is not actionable. A separately reviewed authority mechanism must
solve the actual merge-time stale-success condition before enforcing code is added.

No App, installation, private key, webhook secret, host, TLS ingress, environment,
repository variable or event policy has been created/applied by this implementation.

## Components and trust boundaries

- `.github/scripts/formal-publisher.cjs`: authenticated App API client, bounded
  webhook/JWKS verification, serialized durable queue, current review/run/job
  reconciliation, invalidation and probe publication. Never executes or imports
  candidate files, conclusions, artifacts or dependency configuration.
- `formal-publisher-identity.cjs`: the **protected-base** identity job's emitter.
  Only this isolated job receives `id-token: write`; it has no App key. Its broker
  origin is a separately approved repository variable, `FORMAL_GATE_BROKER_URL`.
- `formal-publisher-host.cjs`: explicit generic host adapter, loopback only. It is
  not started by importing the module, candidate checks, or the normal script CLI.
  A separately approved external host and TLS ingress are required.
- `formal-evidence.cjs` and `prepare-formal-gate-data.cjs`: reviewed pure verifier
  dependencies bundled from the same frozen source. The broker revalidates native
  review identity/lifetime without checking out PR code.

The App proposal now needs Checks **write**, Actions **read**, Pull requests **read**
and GitHub's automatic Metadata read, selected only for repository `1108482416`.
Actions read is necessary to read actual runs/jobs and receive `workflow_run` events;
Pull requests read is necessary to refresh head/base/current native reviews. It has
no Contents/Actions/Admin write, bypass role, OAuth user flow or PAT fallback.
Signed subscriptions: `workflow_run`, `pull_request`, `pull_request_review`,
`check_run`, `check_suite`. The App key and webhook secret belong in the approved
external host's protected secret store, **never in an Actions job**. This supersedes
the earlier workflow-key storage proposal; no live access grant is implied.
The host rejects secret files beneath any Git checkout after resolving aliases;
Windows NTFS ACL protection still requires explicit host provisioning evidence.

## Exact source and PR binding

GitHub's Actions run `head_sha` identifies the PR head for the observed target runs;
it is **not** proof of the workflow source. API `pull_requests` associations can be
mutable. Neither is used alone to authenticate a source or historical triggering PR.

The protected identity job reads `GITHUB_EVENT_PATH` as bounded data and asks GitHub
for an OIDC token with a canonical audience:

```text
https://APPROVED_HOST/github/identity?pr=NUMBER&head=HEAD_SHA&base=BASE_SHA&run=RUN_ID&attempt=ATTEMPT
```

The receiver verifies RS256 against only
`https://token.actions.githubusercontent.com/.well-known/jwks`, fixed issuer,
bounded lifetime, audience endpoint and canonical query, repository/owner immutable
IDs, exact workflow path/ref, `workflow_sha`, `run_id` and `run_attempt`. The
audience cryptographically binds the triggering PR/head/base/run/attempt; the
receiver does not accept those values as unsigned POST fields. This also rejects
cross-PR reuse when two PRs share a head SHA. Both GitHub's legacy and immutable-ID
subject formats are accepted only for the same exact repository and owner IDs.

The host manifest pins one independently reviewed protected-base commit and exactly
three numeric workflow IDs. API run `head_sha` must match the current PR head;
OIDC `workflow_sha` and PR `base.sha` must match the pinned protected source. A
base advance **stops eligibility** until a new source manifest is reviewed. API
metadata is refreshed just before publication; an old attempt never supersedes a
newer attempt. Missing OIDC proof blocks even otherwise successful jobs.

No real Actions OIDC token was minted in these tests. Actual claim shape, source
SHA semantics, trusted issuer key rotation and hosted canary behavior still need
verification before any approved probe deployment is accepted.

## Evidence freshness and job acceptance

Every required named job in all three workflows must be explicit success. Only the
fixed conditional audit/format jobs may be skipped; their always-running protected
aggregators must pass. Unknown/duplicate/missing/cancelled jobs fail. No PR label,
branch name, body, artifact or upstream blanket success is accepted as authority.

The host pins the reviewed issuer policy and canonical inventory hash. It reads
current native reviews twice, checks latest-per-issuer state, exact PR/head/base/canon
and expiry, including current CS2 grants. It conservatively blocks malformed or
expired privileged reviews rather than reviving an older approval. The immutable-
head artifact and author-independence checks execute in the protected evaluator;
the broker does not re-fetch executable candidate content.

Any native review digest change, review webhook, explicit rerequest or interrupted
recovery invalidates the previous evaluation and requires **newly started** matching
runs after the barrier. Initial observation is also a barrier. Operators must rerun
the three target evaluations after a new approval/dismissal or cold bootstrap;
the broker has no Actions write permission to do so. Current review lifetime is
checked again at final refresh with a conservative two-minute publication margin.
Periodic reconciliation detects expiry or dismissal even when no webhook arrives.

## Durable receipt and recovery

Webhook HMAC authenticates exact raw bytes, with constant-time comparison, body
bounds and repository/installation checks. Routing metadata is fsynced to a bounded
external queue **before** HTTP acknowledgment; arbitrary PR bodies are not retained.
The endpoint does not wait for the many GitHub API operations. A serialized worker
replays pending events at startup and each polling cycle. It does not depend on
GitHub automatically redelivering failed notifications. Completed delivery IDs are
idempotent; pending failures remain retryable. Out-of-order deliveries cause a fresh
API reconciliation, not acceptance of an old webhook conclusion.

State uses an exclusive process lock, atomic replacement and fsync. An interrupted
process leaves a dirty marker; the next permitted recovery invalidates tracked
evaluations. A stale lock or interrupted `.next` file requires an operator to inspect
the prior process and preserve evidence before recovery, never an automatic lock
deletion. State is bounded and needs reviewed archival/maintenance before the limits
are reached. It belongs outside the source checkout and OneDrive. Filesystem ACLs,
secret-store access, backups and host trust remain part of hosting acceptance.

This candidate is restricted to **one explicit canary PR** in configuration. Other
PRs cannot populate the broker or reuse its source proofs. Polling defaults to 60
seconds and coalesces overlapping ticks; API reads are bounded/paginated and filtered
by current head SHA. Startup and periodic reconciliation also discover that exact
approved canary if its first webhook never arrived; they do not enumerate other PRs.
This remains a relatively costly reconciler: real API quota,
latency, failure alerting and load tests are required. It is not a production-wide
rollout, and no cancellation, expiry or network-outage atomicity is claimed.

## Host adapter and proposed configuration

`publisher-runtime.example.json` deliberately contains null identities/source/host
values and cannot start. A reviewed host manifest needs the actual verified App ID,
installation ID, three workflow IDs, pinned source SHA/canon/issuer policy, exactly
one canary PR number and the approved HTTPS identity endpoint. No default IDs,
fallback tokens or enforcing approval flag are provided.

After the separate owner access/hosting approval and provisioning, the generic
adapter can be invoked with explicit local **paths**, not secret values:

```text
node .github/scripts/formal-publisher-host.cjs --config PROTECTED_CONFIG --state EXTERNAL_STATE_DIRECTORY --private-key-file PROTECTED_KEY_FILE --webhook-secret-file PROTECTED_WEBHOOK_SECRET_FILE --port APPROVED_UNPRIVILEGED_PORT
```

It validates inputs before serving, binds `127.0.0.1` only, performs pending-event
and tracked-PR recovery, then starts reconciliation. TLS termination, authenticated
operator access and ingress rate/size controls belong to the separately approved
host. Shutdown stops ingress and the timer, drains queued work, then releases the
state lock. The adapter is delivered but was not launched against any live project.

App identity and installation permissions are reverified before scoped short-lived
tokens are requested for this single repository. API hosts are fixed, redirects
rejected, requests timed out, responses/pages bounded, and secrets/error bodies are
not logged. OIDC proof storage contains validated claims and a token digest, never
the raw JWT. Keys must be entered directly into the owner-approved protected host.

## Acceptance still held

1. Owner selects and approves exact host/TLS/storage/key access and one probe PR.
2. Actual App/installation/workflow IDs and protected manifest are independently
   checked; no baseline bypass App or generic Actions identity can be substituted.
3. Hosted source identity, fresh/expired/dismissed review, same-SHA rerun cancellation,
   head/base race, wrong-App, cross-PR proof reuse, restart/redelivery, rate-limit and
   network-outage cases must be recorded against the installed source.
4. Probe success can never satisfy the four current formal requirement names.
5. Enforcing authority remains technically unavailable until the native merge-time
   stale-success issue has a separately implemented and independently reviewed
   solution. A4 approval alone cannot enable this candidate.

Independent coding review is separate from formal IAA acceptance, a bootstrap merge
disposition, a production release or repository privacy/billing/CodeQL changes.
