# G1-R closed assessment implementation candidate

The additive candidate implements authenticated AI evidence and an exact owner
control channel using only APGI-cmy as an enrolled GitHub user. It performs a
read-only assessment while native custody is held closed. **It cannot publish
checks, open custody, authorize a release, merge or activate anything.** A1a is
deferred. The earlier G2 implementation, workflows, issuer policy, role contracts,
CodeQL and all live settings remain unchanged.

## Entry points and trusted inputs

`formal-g1r-evidence.cjs` exports the pure
`verifyClosedEvidence({manifest,registryEnvelope,bundle,subject,nativeDigest,producerCommitShas,now})`
verifier. Its result is verified transcript data, not authenticated native truth.
`formal-g1r-closed.cjs` exports
`inspectClosed({manifest,bundleBytes,token,fetchImpl})`, which derives actual GitHub
observations through the existing bounded GET reader. `fetchImpl` is solely an
HTTP test boundary; the production CLI accepts no proof callback or injected
transport.

The only CLI form is:

```text
node .github/scripts/formal-g1r-closed.cjs --manifest-file EXTERNAL_MANIFEST --bundle-file DETACHED_BUNDLE
```

Its dedicated `G1R_READ_TOKEN` is captured from the environment and removed there;
there is no owner-token fallback, command-line token or signing-key argument.
Both files must resolve to bounded regular external files outside Git checkouts
and OneDrive. JSON wire bytes are canonical UTF-8, including a raw-byte comparison
that rejects a BOM, duplicate keys, whitespace variants and ambiguous encodings.
Typed CLI errors expose no credential or upstream response body.

The trusted external manifest pins the owner root public-key fingerprint, exact
source, protected registry digest, candidate and native policy identities. The
detached bundle is untrusted data and supplies no trust root. Keeping it separate
avoids requiring a Git commit to contain its own signed head SHA. The registry is
read from exact immutable source Git bytes; its roles, contract hashes, provider
root and owner-control key must match the reviewed manifest and actual protected
files. No production code generates or imports private signing keys.

## Evidence and current state

The verifier checks domain-separated Ed25519 signatures over exact canonical
schemas. Provider-signed runtime statements bind distinct producer and IAA
instances, sessions, invocations, signer fingerprints and custody identifiers.
Run IDs/attempts remain signed data; distinct isolated invocations may share an
enclosing workflow run. Full provider-signed producer closure must match the
complete actual commit list and known owner author/committer/creator identities.
Unknown actors or omitted producing sessions refuse.
This candidate enrolls one invocation per registered agent role in a transcript.
If actual provenance requires several invocations of the same role, it refuses
rather than omitting a producing invocation; a broader registry/session model
would require a separately reviewed implementation refinement.

The independent IAA verdict binds exact subject, evidence, producer closure and
observed native digest. The separately enrolled owner-control signature binds
those prior layers, the whole manifest digest, purpose `closed-commissioning`,
nonce, sequence floor and bounded validity. It does not substitute for an IAA
verdict, native review or proof of direct human presence.

The full inspector reads the actual repository, main, PR, complete commits,
effective branch rulesets and exact native payloads. The existing baseline's
CodeQL, code-quality, checks and bypass fields must remain exact. The additional
closed-custody template unconditionally blocks main updates with no bypass actor;
it does not require a fictitious human IAA or an uncreated App. Both complete
native snapshots must validate and match within the inspection budget.

Two fresh random challenges fetch signed current-state checkpoints from the
exact enrolled provider origin/path. Subject, control, current verdict, durable
ledger/store identities, sequence floor, revocations and validity must match.
Replay, rejection, revocation, outage, changed state or expired evidence refuses.
Native observation timestamps are checked separately from stable security digests.

The default provider transport uses built-in HTTPS and DNS, accepts public IPv4
answers only, rejects mixed/private/reserved/IPv6 answers, pins the selected
address and retains TLS/SNI certificate validation. It sends no GitHub token,
authentication or proxy configuration and follows no redirect. An absolute
deadline covers DNS, connect/TLS and active response streaming, in addition to
size and inactivity bounds.

## Limits and remaining proof

Every successful observed assessment still has `publication_authorized`,
`release_eligible`, `merge_authorized`, `activation_authorized` and `live_authority`
equal to false. It always includes `G1R_NATIVE_REJECTION_OUTAGE_UNPROVISIONED`.
There is no mode switch that removes that hold, no fresh in-memory journal that
claims durable anti-rollback, and no fallthrough to the old G2 route.

A signature authenticates the enrolled provider's statement. It does not prove
that provider's semantic review, ledger honesty/durability or credential isolation.
Actual owner/provider enrollment, full credential inventory/quarantine, isolated
signing custody and hosted native rejection/outage enforcement remain external
proof and approval holds. `buildSha256` is only the two-new-module source digest;
full loaded dependency, deployment image and runtime integrity remain unproved.
No fixture enrolls real agents, grants authority or constitutes formal IAA.

The frozen contract and exact native serialization are under
`.agent-admin/prs/pr-2090/g1r/`; the independent pre-brief records the sequence.
The focused producer run passes all 115 original QA tests with no skips/todos,
and the two new production modules pass ESLint. Independent final source and
integration review and the full legacy regression are separate root-controlled
checks, pending at this producer checkpoint. No live operation was performed.
