# G1-R additive closed-only architecture and build plan

Status: root-approved bounded architecture for independent pre-brief. No release authority.
Work item PR2090-G1R-20261210, starting head cd00c379ded1c1cf11a5580ad3ed56a14162a507.

## Intended modules

Use additive `.github/scripts/formal-g1r-*` modules and tests. Preserve the existing
native-User G2 validators, source workflows, protected role contracts, issuer policy,
runtime examples and CodeQL source unchanged. There is no mode downgrade or fallback
from an old native-User failure to this candidate.

1. Strict cryptographic envelope verifier. Use domain-separated canonical JSON,
   Ed25519 signatures, bounded decoding and exact schemas. A protected enrolled
   owner trust anchor authenticates the registry bytes. The registry pins repository,
   owner APGI-cmy, existing role/contract/canon/source digests, external provider
   roots and separate producer/reviewer public keys. No key is trusted because it
   appears in a PR or accompanies its own signature.
2. Provider runtime attestation verification. Each role verdict binds an exact
   provider-signed invocation/session/run/attempt and credential isolation boundary.
   Different non-producing IAA instance, signer and protected custody are required;
   missing or unknown producer provenance refuses. Provider authenticity is a
   trust-enrollment obligation, not proved by a fixture or `isolated: true` flag.
3. Exact signed owner control grant. A separately enrolled owner-custodied signer
   binds purpose `closed-commissioning`, config/registry/evidence digests,
   repository, PR/head/base/source, issuance/expiry and unique grant identity.
   Native self-approval and actor-login-only dispatch are not substitutes. The
   signer cannot overlap any runtime producer/reviewer or publisher credential.
4. Closed-only assessment entry point. Verify trusted immutable source and actual
   held native custody through authenticated bounded reads at the production
   boundary. Reject any owner window or release purpose. Return an authenticated
   assessment binding the subject and evidence with live/publication/merge/
   activation/release authority false. No writable provider transport, App key,
   arbitrary callback proof Boolean or check publisher belongs to this path.

Root may refine exact filenames/API after pre-brief, but any material trust or
authority change requires independent re-evaluation before implementation.

## Wiring and trust inputs

Trusted external root is the explicit pinned owner public-key fingerprint and
protected registry/source digests from future independently reviewed deployment
configuration, never PR configuration. The runtime reads public trust material and
evidence; it contains no owner/IAA/publisher private signing key. Actual enrollment,
provider capability proof and hosting remain later A1b/G1 decisions. All current
deployment examples remain unprovisioned and refuse actual admission.

## Frozen public interface and encoding

Use `formal-g1r-evidence.cjs` for pure verification and
`formal-g1r-closed.cjs` for authenticated read-only inspection. New test/fixture
filenames share the `formal-g1r` prefix. The inspection CLI accepts an
explicit protected external manifest file and separate detached untrusted bundle
file; its token is read from a dedicated
read-only environment variable and is never printed or passed in command arguments.
No private signing key, publisher path or source-controlled request root is accepted.

The public inspection function is `inspectClosed({manifest, bundleBytes, token, fetchImpl})`,
where production uses global fetch for GitHub and pinned public-address built-in
HTTPS for the separate checkpoint provider, and always creates the existing
bounded GET-only `ReadOnlyGitHubApi` itself. Testing may replace the
HTTP fetch boundary, not the truth of custody or evidence validation. The pure
verifier is `verifyClosedEvidence({manifest, registryEnvelope, bundle, subject,
nativeDigest, producerCommitShas, now})`. Its output is verified evidence data,
never an authenticated-native-state claim by itself. Only the full inspector may
report the observed closed custody alongside that evidence result.

Signed envelopes have exact keys `schema`, `payload`, `signature`; signature is
strict base64 of an Ed25519 signature over a fixed domain prefix plus canonical
UTF-8 payload JSON. Public keys are canonical SPKI DER base64; key fingerprints
are SHA-256 over decoded canonical SPKI bytes. Use unique domains for registry,
runtime attestation, producer closure, IAA verdict and owner control. Unknown keys,
non-finite/non-JSON values, extra schema fields, oversized/deep data, invalid
UTF-8/base64 or unsupported key types refuse. Define exact field schemas and limits
in tests before implementation; do not accept optional arbitrary passthrough data.

The external manifest pins repository/owner IDs, exact main/source SHA, canary PR,
owner root fingerprint/public key, registry path/hash,
expected native payload identities and source/contract/canon digests. The signed
registry holds distinct provider/runtime/owner signer identities, role contracts
and key/custody validity windows; no self-contained envelope supplies its own trust
root. Do not put the containing commit SHA inside the registry itself: manifest,
subject and owner control bind installed source SHA separately, avoiding a
self-referential Git hash requirement. Registry bytes must come from exact immutable
source Git data, verified against the manifest hash and owner signature.

The bundle is detached untrusted canonical JSON bytes supplied separately, never
stored in or fetched from the candidate commit it names and never selected or
hashed in the trusted manifest. Full cryptographic/native binding is mandatory.
Bundle components are signed producer closure, provider session attestations,
one IAA verdict and owner control. Every component binds the same exact subject
(repository, PR/head/base/source, canonical policy/contract/canon/build digests and
job/wave) and time window. Runtime claims additionally bind provider/invocation/
run/attempt/session/instance, agent role, signer fingerprint and credential custody.
The provider-signed closure enumerates all candidate commit SHAs observed through
the complete authenticated GitHub commit list and every producing runtime identity;
unknown/incomplete producer provenance refuses. IAA verdict binds the closure,
evidence bundle content digest and native observation digest. Owner control binds
all resulting evidence/configuration/native digests, exact purpose and a bounded
single grant nonce; it cannot supply a verdict or invent provider truth.
The credential-authority inventory remains a separate unresolved external proof
and approval hold. This closed-only wave does not implement an inventory-complete
assertion, quarantine action or retrospective grant approval. A signed evidence
digest authenticates the referenced data, not hidden credential safety.

The default inspector enumerates the actual PR, its full commit list, main ref,
repository identity/visibility/auto-merge state, all effective branch rulesets and
each exact ruleset payload. It verifies immutable registry and supporting evidence Git blobs
using the existing bounded regular-tree reader. It validates fixed baseline CodeQL/
code-quality bytes and the exact G1-R no-bypass held-custody template rather than accepting
an arbitrary permissive expected payload. Held custody must apply to main with no
bypass actor and an unconditional update restriction. Require real canonical
provider clock and two complete stable mutable snapshots within a bounded
inspection budget. Any unavailable, changed, extra, incomplete or uncertain native
state refuses. Evidence inputs remain data; no PR code or artifact is executed.

No endpoint state or journal in an ephemeral job may assert a global latest verdict
or prevention of replay outside this inspection. Exact candidate/commit closure,
registry/current validity, unique signed grant identity and bounded freshness guard
the observed assessment only. Durable anti-rollback/revocation/replay service is
unprovisioned; release remains a typed refusal even after a valid closed assessment.

Existing GitHub agent invocations are evaluated first. If their provider identity
does not cryptographically attest role/session/isolation, the adapter refuses;
an App actor, Git author or workflow success cannot invent the missing provider
statement. No new account, key, App, paid host or token is created for this wave.

## Required tests before QP review

Positive tests use real ephemeral cryptographic signatures and a bounded provider
fixture to exercise the full default verification path. Negative tests must cover:

- untrusted/self-selected root; tampered/duplicate/non-canonical fields; bad key
  encoding/type; cross-domain signature; wrong owner/repository or unknown role;
- producer/reviewer key, instance, session or credential-boundary overlap; missing
  producer identities; wrong provider; unsigned/self-asserted runtime claims;
- changed exact PR/head/base/source/contract/canon/evidence; stale/future/overlong
  time windows; cross-PR same-SHA replay; duplicate/conflicting verdict identity;
- valid REJECTION and provider/key revocation; lost/outage/unknown current state;
  previous PASS cannot grant an owner window or release eligibility;
- forged owner control data; wrong purpose/config/evidence; overlap with runtime
  signing custody; grants valid only under actual observed held custody;
- incomplete/changed/error native observations; unauthorized HTTP methods/routes;
  unprovisioned example; no old-G2 fallback or changes to CodeQL/agent contracts.

RED evidence precedes production implementation. A passing local fixture does not
prove real sandbox isolation, hosted native enforcement or final IAA acceptance.

## Review and delivery

Builder supplies frozen source, test logs, exact path list and unresolved external
proof requirements. Foreman QP checks bodies and results; a separate non-producing
reviewer adversarially checks the cryptographic/default integration. Root records
the actual implementation boundary and exact remaining G1/A1b/A2/A3/A4 approvals.
Do not call the native rejection/outage design solved, the repository mergeable,
or the runtime active. No retrospective appointment/delegation proof is created.
