# Approved G2 implementation checkpoint — 10 December 2026

The owner approved **implementation and independent review only** in
[owner-g2-decision.json](owner-g2-decision.json), against reviewed design commit
`d7082a3ec59dad9c1321fd70dc711fa732df31ed`. That decision does not approve access,
keys, hosting, any future source SHA, merge, native settings or activation.

## Review checkpoint

[Two separate independent reviews](g2-implementation-review-summary.json) found no
remaining blocking source/integration finding after corrections. The full local
suite passes 582 tests. The reviewers independently ran the 178 new component
tests and added 46 security and 13 default-integration probes. These results are
synthetic/source evidence, not live native acceptance, genuine IAA assurance or
release authorization. Published-commit applicability is verified separately.

## Delivered components

- `formal-admission.cjs`: actual authenticated first admission and immutable
  certificate/journal publication, with a separate G2 installation-token routine.
  [Admission implementation](ADMISSION_IMPLEMENTATION.md) explains source receipts,
  fresh genuine assurance, issuer/producer separation, scope and recovery.
- `formal-g2-controls.cjs`: actual native-control reads and owner-authenticated
  immutable evidence verification. It checks the complete effective ruleset
  inventory, public User identity, exact source epoch, eligible single IAA and
  CODEOWNERS/policy/canon bytes. It never applies a ruleset or grants access.
- `formal-g2-host.cjs`: explicit isolated loopback **closed-commissioning** adapter,
  not started on import or by a workflow. It authenticates the closed native grant
  before listening. Only signed source identity is accepted; the single configured
  candidate is evaluated by a coalesced timer, not by an arbitrary POST conclusion.
- `formal-release-guard.cjs`: real read-only inspection, using canonical GETs and
  a fixed GraphQL query. [Release guard implementation](RELEASE_GUARD_IMPLEMENTATION.md)
  describes the exact certificate/native approval/producer/protection/CodeQL/race
  checks. A successful brief still says `merge_authorized: false`.

The old probe publisher and its legacy `enforce` rejection remain unchanged. New
G2 code does not turn that switch on. The example
[g2-runtime.example.json](g2-runtime.example.json) deliberately has null actual
source, App, IAA, host and control IDs; both real entry points reject it. No real
host, native OIDC exchange, App token or commissioning operation was run.

## Control grants are not local flags

A future provisioned host needs the exact reviewed manifest. Its digest includes
all manifest fields except the circular `controlRecord` reference. The reference
points to a **separate control PR created by another authorized account**, because
GitHub does not let an owner approve the owner's own PR. The owner reviews that
control PR on the exact current head and protected base using a complete JSON
`apgi-g2-controls-v1` native APPROVED review. A new dismissal, rejection, changed
head/base, config mismatch, expired grant or incomplete API observation blocks.
PR2090 itself is owner-created and is not a self-approvable control grant.

The signed-by-account review body binds `repository_id`, `control_pr`,
`control_head`, `base_sha`, `config_sha256`, `evidence_path`, `evidence_sha256`,
`purpose` and `expires_at` (at most 24 hours after actual submission). The immutable
control artifact uses schema `apgi-g2-control-evidence-v1`, matching `phase`, source
and config digest, and digest-bound evidence artifacts. Each observed artifact is
an immutable JSON record with its case ID, source/config digest, observation time
and provider HTTPS provenance URL. Credential inventory is always required.

These are authenticated **owner attestations about hosted records**, not independent
cryptographic authentication of every provider action, hidden credential or human
identity. The actual current native controls are read independently too. Neither a
local `approved:true` flag nor a fixture can supply an operating grant.

The phases deliberately differ:

- `closed-commissioning` grants have `phase: closed-commissioning`, `cases: []` and
  a genuine owner-reviewed credential-isolation artifact. Real native custody must
  be held with no bypass. This permits the later A3 positive/native tests without
  falsely requiring their completed results before tests can begin. It can publish
  real formal check names only after that separately approved commissioning grant.
- `supervised-release` grants require every mandatory hosted case in the approved
  design, plus credential inventory, with exact immutable observation hashes.
  The guard also requires the actual owner PR-only custody window, current native
  aggregate approval, current trusted CodeQL and no unresolved workflow outcomes.
  A4 must separately authorize and the owner must open the named PR-only window
  before this owner-window inspection. A failed guard requires the owner to close
  custody again. The guard still cannot merge, open the window or grant release.

Each phase needs its own owner review and evidence reference. Changing only a local
purpose field cannot reuse the other phase. Admission time and historical assurance
are never renewed to satisfy freshness. A consumed certificate may outlive its
assurance's old expiry, as G2 approved; the current native release controls remain
separate.

## Credentials and actual unresolved prerequisites

The [G2 access proposal](g2-implementation-profile.json) adds **Contents read and
Issues read** to the G2 App's prior Actions read, Pull requests read and Checks
write (+ automatic Metadata read). Contents reads authenticate immutable control,
CODEOWNERS and protected-source blobs; Issues reads corroborate canon-required
owner layer-down records. This is an explicit **new A1 proposal**, not an access
grant made by G2. The old probe App permission validator is not broadened.

The guard uses a separate read-only credential that also permits the required
Code scanning/security-events read endpoints. It never obtains the publisher key
or installation token. Values belong only in the approved protected secret store,
never chat, Git, command arguments or log output. The host validates regular secret
files outside Git/OneDrive; actual NTFS ACLs/TLS/operator custody require A1 proof.

The [read-only authority inventory](g2-authority-inventory-20261210.json) is explicitly
partial: it records 46 repository secret names, credential references in 18 workflow
sources, zero deploy-key metadata records and the accessible connector installation.
It does not identify hidden PAT/OAuth issuers, every installed App or owner-token
holders. `complete`, isolation and quarantine flags remain false. No secret values,
key material or credential digests were exported. Owner-role filters do not prove
human presence. Unknown privilege paths keep the future release hold in place.

No independent IAA has been selected or invited. Genuine human/role independence,
exact numeric identity/login, write eligibility, source epoch, native rule IDs,
control PR/operator, App/host/key/TLS and commissioning evidence remain unresolved.
No coding-agent review is formal IAA acceptance or a historical chronology repair.

The guard conservatively blocks all current unresolved failure/cancellation/skip/
pending diagnostic outcomes. It does not issue a Boolean waiver or automatically
dispose of legacy failures. Current actual formal-policy startup failures and other
legacy failures remain real blockers. A future disposition mechanism or genuine
source correction must be independently reviewed; passing fixture tests does not
claim the live repository can release.

## Entry points for later approved provisioning only

```text
node .github/scripts/formal-g2-host.cjs --config PROTECTED_CONFIG --state EXTERNAL_JOURNAL --private-key-file PROTECTED_KEY_FILE --port APPROVED_LOOPBACK_PORT
node .github/scripts/formal-release-guard.cjs --inspect --config PROTECTED_CONFIG --pr EXACT_NUMBER
```

The second command obtains `G2_RELEASE_READ_TOKEN` only through the separately
approved credential mechanism, never a CLI argument. These are implementation
entry points, not instructions or authority to run them now. The current examples
cannot start. Tests use fake keys, isolated temporary fixture files and transient
loopback test ingress only; no real service was started.

[Exact remaining approval package](G2_APPROVAL_PACKAGE.md) separates A1/G1/A2/A3/A4.
Keep ISMS public, billing/CodeQL settings unchanged and all merge/activation held.
