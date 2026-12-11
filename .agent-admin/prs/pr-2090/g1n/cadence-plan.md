# Bounded host cadence contract

Defensive source-only reliability work, separate from the completed journal
repair. Root appointed existing runtime/host source paths for a conservative
quota-aware default. No privilege, token/account fallback, host activation,
spending, trust-root, signed wire or caller-controlled verification flag changes.
Freeze this contract with an independent prebrief before QA/build.

## Exact finite interface and values

Changes are limited to formal-g1n-runtime.cjs, formal-g1n-host.cjs and factual
G1N_IMPLEMENTATION.md/G1N_APPROVALS.md notes; new QA owns formal-g1n-cadence.test.cjs.
Core, guard, source router, workflows, selector and all old modules stay frozen.

Host exports HostLoop, constructed with exact
`{publisher,bundleFile,controlFile}`. Publisher must be an actual NativePublisher;
files are fixed external public inputs. Methods are async tick(), start(), stop().
tick() can be exercised without a listener or waiting; start() uses real timers
only in the separately approved host. No callback may assert verification success.
Returned scheduling status is data, never release eligibility.
Exact status is `{action,nextNetworkAt,failures,stopped}`, with action one of
LOCAL, ASSESS, NEGATIVE, HELD or BUSY. HostLoop also exposes inputsCurrent(), a
local fixed-file digest check that can only restrict serving a healthy receipt.

Constants: LOCAL_TICK_MS=10000, NETWORK_INTERVAL_MS=300000,
MAX_FAILURE_DELAY_MS=1800000, MAX_FAILURES=6. No CLI/environment interval override.
One non-overlapping network assessment runs at a time. An unchanged local tick
performs bounded file/digest/deadline checks and makes no GitHub request until the
network interval is due. Actual detached input changes request an earlier complete
assessment, subject to every rate/hold/deadline restriction; no cached PASS.

Only a fully verified packet may establish the known current eligibility deadline
from currentExpiresAt. This deadline excludes historical core evidence and short
checkpoint receipts. Local ticks detect its expiry within10 seconds, durably latch
a negative state and schedule negative recording when allowed. They do not grant
freshness, renew a certificate, clear a hold or replace on-demand verification.
An invalid/partial changed input also remains fail-closed under existing rules.

Runtime exposes read-only lastCurrentExpiresAt and validatedInputDigest snapshots
established only by full successful verification, plus observeLocalDeadline()
and async retryNegative(). The first only records a known local negative; the
second requires an already-held journal, verifies current role credentials and
retries owned negative results without admitting or reopening anything. Known
pending negative recording has priority at the next local tick once its quota
cooldown/backoff permits; it does not wait for the next unchanged-positive poll.

The actual default host checks fixed input digests before and after on-demand
health. A changed input not yet fully assessed cannot return an old healthy
receipt; it refuses pending verification, without running a check publisher from
that read-only handler. startHost binds its real HostLoop instance to serverFor;
no callback or caller Boolean can assert that inputs are current.

## Actual GitHub rate metadata and durable restrictions

Runtime wraps only its fixed GitHub transport used by the existing writer and
read API. The original optional HTTP boundary remains available for fixtures.
Provider/health public HTTPS transport retains its original DNS/TLS/origin/deadline
path; never replace it with the GitHub wrapper or forward a GitHub credential.

Journal gains exact restrictive scheduling metadata
`rate:{notBefore:nonnegative-safe-integer,failures:0..6,stopped:boolean}`.
Accept the previous exact journal shape only by adding these conservative default
metadata fields while retaining every old row/counter/hold. Restart still cannot
resume authority. Persist observed restrictions atomically before another request;
malformed/partial scheduling state refuses, never resets a known cooldown.

Before each GitHub request, a persisted future notBefore or stopped state refuses
without calling transport. Observe actual response headers on that fixed origin.
On remaining=0, require a valid reset timestamp; on403/429 honor valid Retry-After
seconds and reset, taking the later restriction and at least300 seconds from the
observation. Add1 second to reset safety.
Canonical integer bounds: seconds/reset must be finite, nonnegative and no more
than24 hours ahead. Missing/malformed required exhaustion metadata stops automatic
network work rather than guessing a successful quota window. Other403/429 failures
wait at least the normal300-second failed-cycle delay. No immediate internal retry.
Known cooldown cannot be overridden by file changes, health or guard requests.
The publisher wrapper covers all A/B-owned GitHub calls, including B health
triggered by a guard request and formal identity handling. The guard's separate
read credential is outside this per-publisher wrapper and remains an independently
measured, fail-closed read-only consumer; no claim of globally pooled enforcement.

Failed/held network cycles increase the persisted failure count once per cycle
and use300s,600s,1200s then capped1800s delay, additionally bounded below by the
observed notBefore. At6 failed cycles stop automatic network work and retain a
durable operator-held outcome. A changed file cannot clear it. Genuine healthy
full reassessment may reset the counter only before a hold has latched; no negative
state is reopened. Confirmed negative recording need not be repeated indefinitely;
uncertain negative results retain bounded retries and explicit operator escalation.
Local ticks blocked by cooldown, a busy publisher or operator stop do not consume
failed network attempts. Only an actual attempted network cycle increments the
counter. A rate restriction observed by health persists before another request.

## Freshness, QA and acceptance

On-demand health/guard remain complete, read-only and current; no longer TTL,
stored healthy result or skipped native/semantic/CodeQL observation solves quota.
If quota blocks freshness, return a hold. Expired release controls are restaged
later, never reused. Local reads are not hosted capacity or permission proof.

QA-to-RED covers unchanged-local/no-request behavior,300-second background timing,
changed60-second staging, known deadline latching, single flight, rate reset/
Retry-After and malformed metadata, persisted restart restrictions, bounded repeated
failure/operator stop, public transport separation, and unchanged real fresh guard
refusal. Use real publisher/signatures/HTTP and timer/filesystem boundaries, with
no provider calls, listener, private-key file or success-proof callback.

Retain every previous failing log and122 assertions. Root runs the complete suite
and lint; two independent reviewers recheck actual frozen source and initial
findings. Actual per-installation quota, aggregate load, latency, native visibility,
runtime custody and commissioning remain A1b/A1c/A3/A4 holds. No deployment follows.
