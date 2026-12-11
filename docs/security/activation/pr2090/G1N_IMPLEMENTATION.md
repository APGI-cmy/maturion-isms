# G1-N prospective implementation

This is source engineering for PR2090. It has not been commissioned, installed,
activated or accepted as a live release control. ISMS remains public and its
billing and CodeQL settings remain unchanged. A1a is deferred. No App, key, token,
host, native policy or owner window is provisioned by this candidate.

The additive evidence/controls modules verify exact signed packets, separately
referenced immutable inventory and hosted records, protected enrollment and actual
native state. NativePublisher accepts one formal or assurance role per process.
It verifies the actual App owner, installation, exact permissions, one-repository
token scope, immutable source, provider checkpoints and detached owner control.
The assurance publisher creates one required independent check. The formal
publisher additionally verifies B and three genuine protected workflow OIDC/run/
attempt/job records, then creates all four pending checks before any success.

The source router is selected exclusively by the regular immutable target-base
selector. Its CLI and exported routeSource require the actual checkout HEAD to
equal the authenticated event/workflow source. Null/absent enrollment delegates
the fixed legacy evaluator; invalid configured enrollment fails. Only native
User-review semantics are replaced. Existing scope, audit, format and artifact
checks remain in their protected workflows; changes to protected agent contracts
are refused by the new route pending their separately governed exact authority.

NativeJournal uses an exclusive external-directory lock and bounded canonical
atomic/fsynced state. Admissions precede check writes; returned IDs are persisted
before subsequent writes. An observed negative, rollback, invalid update, native
drift, outage or uncertain publication latches a durable hold. Reachable owned
checks are changed to failure; unreachable GitHub writes are explicitly unconfirmed.
The current conservative recovery contract is G1N_HELD_NEEDS_NEW_HEAD. A new
commission grant on the same head cannot erase the history or create duplicate
checks. Restarted or partial/corrupt state cannot resume cached authority.
Already-latched retries preserve the first hold and all existing history without
appending duplicate poll rows, including journals already at their 200-row bound.
They still retry invalidation of the original owned checks when GitHub becomes
reachable. The returned invalidation result is confirmed only after authenticated
negative responses match the exact check IDs, App, context, head and failure state;
missing or uncertain results remain explicitly unconfirmed. A retry never clears
the hold, replaces the admission or creates another check.

First admission verifies all core semantic/runtime/provenance/control signatures
and their validity at the then-current time. Existing unchanged admissions may
reverify the historical core transcript at the authenticated immutable admission
time; this does not claim those original core expiry times remain current. The
current registry, enrolled keys, inventory, health key, provider state/revocations,
native phase and detached G1-N owner control are rechecked now. During closed
operation the current commissioning control must remain valid. Prepare/release
uses a separately current purpose-specific owner control and hosted record; the
embedded original commission signature is verified at its admission time. There
is no new admission during an owner window. An existing unchanged cohort can
retain a fresh supervised-release control while that file is staged under exact
held custody and then under the exact owner window. The observer selects the
actual phase from its single authenticated custody read and validates the whole
native plan. The retained-existing observer mode is requested only after an
existing admission and absence of a latched hold are established. No check,
certificate, admission timestamp or grant is renewed by this transition; guard
stages remain held-only and window-only respectively. Final packet/native/current-time
validation is repeated before success publication, healthy retained admission,
health PASS and release advice. Current time cannot be backdated to HTTP Date.

B health signs fresh nonce-bound read-only observations and can persist a newly
observed local negative/high-water state. It never mints a token, publishes a
check or changes GitHub controls. An existing live scoped token is required;
the reconciler must renew it before expiry. The guard verifies all five actual
App-bound checks, exact certificates and source runs, current provider and B
health, two stable native/security observations and actual CodeQL jobs, analyses,
alerts and other current diagnostics. Prepare advice expects BLOCKED custody;
open advice requires the actual owner window and CLEAN/MERGEABLE. Advice always
has merge_authorized, activation_authorized and live_authority false and expires
at the earliest current proof/control expiry or 60 seconds.

The verified current deadline includes inventory, global registry, all enrolled
provider/control/role keys, configured health key and the current G1-N grant.
Both health receipts and both guard snapshots are clipped to that minimum plus
their existing checkpoint, token and health bounds. Missing, nonfinite or elapsed
deadlines cannot yield PASS or advice. Installation-token metadata uses a separate
strict UTC parser supporting GitHub whole-second Z and millisecond Z timestamps;
it rejects invalid calendars, missing/nonfinite expiries and excess lifetimes
before any check write, and retains the same validated numeric expiry.

The host is a prospective loopback-only HTTP service behind a separately approved
TLS boundary. Explicit external files supply configuration, detached inputs,
state and a single role's keys. All public input paths, key paths and state
resolve outside OneDrive and outside every Git checkout (.git directory or
worktree metadata file). Public inputs and state are preflighted before any
private key path is touched. The journal shares this external-directory check
rather than relying on inherited Git environment.

Formal ingress accepts signed OIDC at /github/identity and serves only the signed bundle/control packet from
/v1/g1n/evidence. Assurance ingress serves nonce-bound /v1/g1n/health. Imports do
not open listeners or read keys. Public challenge reads use the shared bounded
HTTPS transport with public-address pinning, TLS/SNI validation, absolute deadline,
no redirects, no proxy configuration and no credential forwarding.

HostLoop replaces the ten-second network poll with a ten-second local file/digest/
known-current-deadline check and a 300-second unchanged-input background interval.
A changed fixed input requests a complete early assessment, subject to every
persisted restriction; no cached healthy result grants freshness. Local deadline
expiry latches a negative without GitHub calls. Already-held negative recording
has priority once quota/backoff permits and does not create another admission.
Confirmed negative recording ends automatic repeated writes for that host process.
Default health ingress checks the real loop's fixed input digests before and after
full current verification; pending changes cannot return an old PASS.

Only publisher-owned fixed-origin GitHub calls use the rate observer, including
writer, current native reads, formal identity and guard-triggered B health. Actual
403/429, Retry-After and exhausted remaining/reset metadata persist restrictive
notBefore/stopped state before another request. Required malformed metadata stops
automatic work. Provider/health public HTTPS remains on its original transport
without GitHub credentials. The separate guard read credential is not claimed to
share this limiter. Exact legacy journals migrate only by adding restrictive rate
metadata; existing histories, holds and counters are retained. Automatic failed
network cycles back off 300, 600, 1200 then at most 1800 seconds and stop at six;
blocked local ticks consume no failure attempt. Generic transport errors do not
invent provider quota headers: HostLoop owns automatic-cycle backoff, while all
direct methods still obey observed quota restrictions and any existing persisted
automatic-cycle backoff. No direct/manual caller can override that restriction;
pending negative recording has priority once it permits work. Values are fixed,
with no caller/CLI/environment interval override. Actual aggregate capacity and
latency remain unproved commissioning holds.

Observed B rejection can establish an actual required-check failure when the
publisher reaches GitHub. Asynchronous outages can leave old native successes;
there is no native TTL, atomic custom merge predicate or zero-delay unobserved
failure guarantee. Fresh guard/health is required before a window; any outage or
counterevidence during it requires the owner to close and verify custody and not
merge while GitHub is unreachable. This changed operational contract, genuine
separate custody/runtime enrollment, complete/quarantined credential inventory,
full deployed image integrity and the 21 real hosted cases remain held for exact
owner approval and commissioning. Local signed fixtures do not fill those holds.
