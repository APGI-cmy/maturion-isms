# API cadence and quota assessment

Separate from the journal reliability correction. Source-only assessment,
2026-12-10; no real provider request, quota, host, spending or permission change.

## Measured candidate workload

Root's synthetic retained B measurement on99231646 is recorded outside Git in
g1n-root-validation-20261210/retained-assurance-api-count-99231646.json:
68 initial calls,66 retained calls,62 retained REST calls, zero GraphQL calls.
Actual installation quota/latency and aggregate hosted traffic are not measured.

| Unchanged retained network interval | B trigger REST/hour | A trigger REST/hour |
| --- | --- | --- |
| Current10 seconds | 22,320 | 68,040 |
| Intermediate180 seconds | 1,240 | 3,780 |
| Proposed300 seconds | 744 | 2,268 |

GitHub documents a minimum5,000/hour installation budget and instructs clients to
honor rate response headers: exhausted primary budgets wait for reset; secondary
limits use Retry-After when present and bounded exponential delay otherwise.
Actual headers govern; higher quotas are not assumed.
[GitHub REST rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).

Root also measured a formal retained trigger at189 REST calls in
retained-two-role-api-count-99231646.json. Its projection is2,268/hour at300 seconds
versus68,040/hour at10 seconds. Trigger counts can include cross-service work;
actual per-installation charging remains a commissioning measurement.

The current10-second full network poll is therefore not a defensible conservative
default for the proposed one-repository installation. A/B use separate budgets,
but the guard, source jobs, commissioning, health and concurrent callers still
need actual per-credential measurements and reserved headroom.

## Finite source/host recommendation

Do not merely change the only timer to300 seconds: release controls live at most
60 seconds, so that would break sequential file staging before a supervised
window. Retain a bounded10-second LOCAL file/digest check, without GitHub calls.
Run unchanged-background network reconciliation no more often than300 seconds.
An actual detached input change can request a serialized reassessment, subject
to the same quota cooldown/budget; it never bypasses signed input validation.
No new public reload endpoint or caller-selected authority flag is needed.

Current provider/B-health/owner guard inspection remains fresh on demand. Do not
cache a healthy verdict, increase its TTL, skip current observations or weaken a
deadline to solve quota. If quota prevents a fresh decision, return a hold; restage
a fresh control later rather than use an expired control or old healthy result.

Use one non-overlapping scheduler and bounded failure backoff. Observe rate status
only from the actual fixed GitHub transport; preserve public challenge DNS/TLS/
origin/deadline validation and never forward GitHub credentials to those origins.
Input changes must not override an authenticated rate cooldown. Define a finite
attempt/backoff limit and an explicit operator-held outcome; no tight retries,
new token/account fallback or spending. Preserve journal history/counters.

Before coding, freeze the exact timer/state/metadata rules and QA boundaries:
background call budget, local-only unchanged ticks, timely staged input handling,
single-flight behavior, rate reset/Retry-After, bounded repeated failures, retained
hold/negative recording and unchanged fresh guard refusal. Test using actual
transport/timer boundaries and in-process fixtures, without provider queries or
listeners. Raw first failures and exact source versions must remain inspectable.

## Commissioning remains held

The300-second figure leaves synthetic headroom; it is not actual capacity proof.
Measure formal A, assurance B, guard, protected jobs and provider/health traffic
under the real least-privilege identities before A1/A3/A4 acceptance. Include
native bypass visibility, hosted latency/deadlines, limits/reset behavior, active
window usage and restart/operator procedures. No access increase or cached-PASS
substitute is approved by this recommendation.
