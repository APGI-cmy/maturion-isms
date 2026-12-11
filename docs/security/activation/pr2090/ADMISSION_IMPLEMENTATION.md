# G2 immutable admission implementation candidate

This implements the approved supervised lifecycle for source review. It is not an
App grant, live commission, merge or release. The previous probe publisher remains
unchanged and its legacy `enforce` mode still rejects. The new engine accepts only
the explicit `supervised-commissioning` configuration and the one selected canary.
No real App, token, source proof, host, native rule or key was provisioned here.

## Real admission path and authority boundaries

`formal-admission.cjs` exports `AdmissionEngine`, `AdmissionJournal`, certificate
validation and a bounded public immutable-Git reader. The separate G2 host adapter
supplies the explicit protected manifest, App key, journal and HTTPS ingress after
future approval. There is no direct admission/merge command in this module.

Default execution uses the new G2-specific scoped installation-token routine. It verifies
the actual App/installation permission identities and requests a token scoped to the
one ISMS repository. Its exact proposed permission set is Checks write, Actions read,
Pull requests read, Contents read, Issues read and automatic Metadata read. Contents
read is needed for authenticated native control/CODEOWNERS/protected Git blobs;
Issues read corroborates the canonical owner layer-down issue. These extra read
scopes are a later A1 proposal, not a grant made during implementation. The old
probe publisher keeps its original permission contract. The G2 routine does not
fall back to a user token or generic Actions App.
The installed App must not be any baseline bypass integration.

Before any formal-name check publication, the real shared control verifier requires
an exact current owner-authenticated `closed-commissioning` grant for the protected
manifest and actual native **held** custody/overlay/baseline state. A release grant,
local approval Boolean or dependency-injected test fixture is not an operating
control grant. Native mismatch, stale authority or API denial prevents publication.
The exact credentials/read permissions for native Git/control/issue reads must be
commissioned under the later access proposal; no permission is silently assumed
or added by this code. Insufficient access fails closed.

First admission independently reads the live PR, complete commit and changed-file
lists, current assurance reviews, and all three trusted workflow runs/jobs. It
requires exact repository/PR/head/base/source epoch and source OIDC receipts bound
to PR/head/base/run/attempt. It uses the last applicable run and explicit success
for required jobs; only protected conditional jobs can be skipped. It never executes
or imports candidate code or accepts an artifact's conclusion as workflow success.

The designated single IAA must not overlap the authenticated PR creator or known
GitHub author/committer account IDs. Unknown author/committer mappings fail closed.
Those IDs are conservative producer exclusions, not proof of hidden human identity.
Real role independence and appointment remain governance prerequisites.

Policy/canon bytes come from the exact protected base. Candidate assurance and
canonical inventory are bounded regular Git blobs from the exact head. The public
Git reader fixes the API host, rejects redirects, bounds responses and rechecks
Git commit/tree/blob identities, regular modes, ancestors, case collisions, sizes
and SHA-1 object bytes. It reads public data without credentials and never imports
its contents. The shared control verifier separately authenticates control records.

General gate and stop-and-fix assurance must be genuine current submitted reviews
by the selected IAA. Changed contracts also require the existing conditional CS2,
IAA and actor checks, including exact owner issue scope and self-modification rules.
Existing direct-CS2 contract exemptions do not waive general independent gate
assurance. Every consumed review is exact PR/head/base/canon/artifact bound; latest
submission chronology, dismissal, stale identity, expiry or malformed scope rejects.
All required reviews must still be unexpired and no older than 24 hours at the
**final admission timestamp** obtained from an authenticated API clock. Slow reads
cannot extend admission freshness.

## Immutable certificate and publication recovery

The `apgi-g2-admission-v1` certificate records the exact repository/PR/head/base,
full base/source epoch, protected canon digest, publisher and installation IDs,
designated IAA ID/login, known producer IDs, genuine admission/review/expiry times,
each consumed review's role/issuer/digest/artifact provenance, all three source/run/
job proof digests and a complete assessment digest. Validation checks aggregate
freshness against its individual consumed roles. This is a historical admitted
assessment, not a perpetual assertion that no future defect can exist.

The journal's key includes repository, PR, head, base and epoch. Certificate and
assessment are persisted before creating checks. Every formal check receives the
same bounded output summary:

```text
{schema: "apgi-g2-check-v1", certificate: CERTIFICATE,
 certificate_sha256: SHA256_OF_CANONICAL_CERTIFICATE}
```

Its immutable external identity is `g2:CERTIFICATE_SHA256:CHECK_CONTEXT`.
The certificate does not contain its check IDs, which would introduce a digest
cycle; the durable journal records those publication IDs separately.

The engine creates all four `in_progress` placeholders first and fsyncs each ID.
Only then does it complete fixed check names as success, with identity/provenance
readback after each write and complete-set readback at the end. No settings or
merge endpoint is used. A partial API failure cannot create a complete passing set
without all four proper checks. Restart/retry recovers a POST whose response was
lost by its exact external identity instead of inventing another certificate.
Duplicate or conflicting publication identity creates a preserved hold.

Journal files live outside OneDrive and any Git checkout, with exclusive process
locking, bounded canonical state, fsynced temporary-write/atomic replacement and
directory fsync on supporting systems. Loading validates exact record/proof schema,
assessment and certificate hashes, identity keys, check IDs, statuses and holds.
Malformed data is not upgraded or erased. An interrupted `.next` file or stale
lock requires evidence-preserving operator recovery; no automatic deletion occurs.
Host ACLs, backups and secret-store protection remain separately verified controls.

## Approved lifecycle semantics

Once admitted, the certificate and its admission time are never renewed merely
because elapsed time, an edited/expired old review or a same-SHA diagnostic rerun
changes. A resumed partial publication retains that first admitted certificate.
Current native approval and the real read-only release guard remain separate
authorities. Existing admission success is not itself permission to merge.

Known counterevidence may be recorded as an append-only journal hold through
`recordCounterevidence`; it is never silently cleared. The caller must also obtain
the native stop/hold required by G2. The engine cannot create native review states
and does not claim zero-delay remote revocation. A genuine corrected assessment
needs the governed new-head/base/epoch path; it does not mutate historical proof.

The authenticated release guard must additionally inspect current native aggregate
review state, actual CodeQL success, unresolved diagnostic outcomes, exact current
head/base/epoch, control-plane custody and the certificate's PR reference. Checks
are SHA-scoped; the certificate prevents a head-sharing PR from borrowing admission
in the supervised release brief. Publisher outage does not replace native rejection
or the owner's fresh exact-candidate decision.

## Validation and limitations

The dedicated synthetic suite currently passes 87 tests, including fresh admission,
wrong source/candidate/role/producer identities, expired or dismissed first reviews,
candidate evidence deletion, all-role freshness, cancelled/failed/skipped jobs,
OIDC attempt binding, actual-control failure, partial publication, lost POST
response, immutable retry, durable counterevidence and journal corruption. It also
checks the public Git object's exact bytes and rejects symlink objects. Existing
no-inline-config lint passes. Independent review is separate and may add cases.

These tests use injected local API/control fixtures. They are not hosted proof,
genuine IAA acceptance, evidence of live API entitlement, or permission for A1/G1/
A2/A3/A4. Actual source claims, native rules, permissions, custody, failure behavior,
unattended owner-token quarantine, formal-name commissioning and recovery still need
the later exact approvals and recorded hosted observations. ISMS stays public;
billing and CodeQL settings remain unchanged; no merge or activation occurred.
