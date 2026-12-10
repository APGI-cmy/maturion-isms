# Current eligibility expiry correction

Independent review of frozen dc7053ce found four genuine signed/default-path
failures: B health and guard advice can outlive an earlier current inventory or
global registry expiry. The original 111 tests pass; initial failed adversarial
logs remain preserved under g1n-source-review-20261210. This is an ordinary source
defect under the existing all-current-input deadline contract.

Finite internal API correction: verifyPacket returns currentExpiresAt, computed
only from authenticated current inventory, global registry, enrolled provider,
control and all role keys, configured health key, and current G1-N owner control
deadlines. No caller Boolean, new trust root, signed schema or configuration field
is introduced. Historical core runtime/verdict/control expiry bounds first
admission as already documented and is not silently made an ongoing deadline.

B health clips its signed receipt to currentExpiresAt and its existing current
checkpoint/token/health-key bounds. Guard clips both snapshot currentExpiresAt
values plus existing current checkpoint/health/grant bounds and refuses an elapsed
minimum at final return. No fresh advice remains usable beyond an earlier current
eligibility input. Publishers still use exact current revalidation before success.

Independent integration also reproduced three token metadata failures: absent,
empty and malformed access.expires_at parse as NaN and evade both comparisons.
Before retaining a token or publishing, runtime must validate a finite genuine UTC
ISO expiry strictly future and within its existing approved lifetime. Preserve
GitHub's actual whole-second Z representation as well as valid millisecond UTC;
do not incorrectly require the signed-envelope-only .sssZ format for this API.
The same validated numeric expiry drives tokenExpires and health bounds.

Independent integration also confirmed the explicit external-file contract is
not enforced for Git checkouts: a valid public config in a real temporary Git
checkout proceeds to a dummy key read rather than early G1N_HOST_FILE. The probe
read/wrote no private key and opened no listener. Resolve paths and reject inputs
whose ancestor contains a .git directory or worktree metadata file before key
handling; preserve existing symlink, OneDrive and byte bounds. Apply the same
externality boundary to the configured state directory. Public config/bundle/
control and private key inputs remain outside source checkouts even when ignored.

QA adds bounded meaningful regressions for these eight actual findings and
records RED before source corrections. Core producer owns the evidence output;
native producer owns runtime/guard deadline consumption, token parsing and host
external-path enforcement within its already appointed host path. No
test edits by producers. Preserve earlier freezes/logs, record new exact hashes,
then rerun full regression and independent delta review. No merge, activation,
App/key/host, public visibility, billing or CodeQL setting authority changes.

Pre-production QA is now frozen: new formal-g1n-regressions.test.cjs SHA256
9d8f8b8f5d32814ffda2b12f036dd2906c397a5695a21755eb4910c566a64a70,
eight real failures plus one passing whole-second UTC compatibility case. Raw
prepatch log SHA256
e765b607aa7f89142d752225a92a66903ce32728d11ffce8e6bb8ec4346f15cc.
The host case includes .git directory, .git metadata file and Git-contained state
subcases before a nonexistent dummy key is touched. No old111 assertions changed.

Bounded producer appointment: core integration-builder owns only
formal-g1n-evidence.cjs internal deadline derivation. Native integration-builder
owns only formal-g1n-runtime.cjs, formal-g1n-guard.cjs, formal-g1n-host.cjs and the
factual G1N_IMPLEMENTATION.md correction. Source router/workflows/selector and
all old modules remain frozen. Feature builders never edit QA. Exact new hashes,
unique GREEN/lint logs and independent delta reviews are required afterward.
