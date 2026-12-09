# PIT return authentication correction candidate - 9 December 2026

Producer preparation for draft PR2089. Not deployed, not commissioned and not a
formal IAA/CS2 acceptance record. Repository visibility, billing, CodeQL settings,
Supabase gateway verification and live credentials are unchanged.

## Confirmed source defect and caller uncertainty

The prior `mmm-pit-evidence-return` handler used a privileged database client after
checking only that Authorization started with `Bearer `. Arbitrary credentials
could therefore reach writes. The legacy bulk path also accepted caller-selected
organisation/assessment IDs without an authenticated tenant boundary.

MMM TR-018 describes a Supabase service-role JWT supplied by PIT. That contract
cannot safely be restored by comparing against the historically exposed database
JWT, and modern Supabase secret API keys are not user JWTs. A search of the checked
in PIT application, MMM application, API and scripts found no actual PIT-to-MMM
callback producer. The outbound `mmm-pit-export-send` path is present and sends
`PIT_SERVICE_TOKEN` to PIT; that outbound token is not authority for inbound returns.
Neither old token is accepted as a fallback by this correction.

The replacement below is a scoped callback commissioning candidate. It amends the
authentication part of TR-018 and therefore requires the reviewed caller contract
and coordinated canary before production release. It does not assert that the
current PIT deployment already sends this credential.

## Candidate inbound contract

- `Authorization: Bearer <fresh dedicated callback credential>`.
- `PIT_RETURN_SERVICE_TOKEN` is provisioned only into the intended PIT server's
  secret store and this receiver's Supabase function secrets. Generate 32 random
  bytes with a cryptographically secure generator; encode them as 64 lowercase hex
  characters prefixed with `pit_return_`. The format check is not evidence of entropy
  or retirement: commissioning must establish that the value is fresh and private.
- `PIT_RETURN_ORGANISATION_ID` is the receiver's server-selected UUID scope. The
  caller cannot select or override it in the body. This candidate deliberately
  commissions one organisation per receiver configuration. Multi-organisation
  callbacks require separately reviewed per-principal scopes, not an unrestricted
  shared credential or a tenant ID asserted by the caller.
- Missing/malformed secret or scope returns 503. Missing, arbitrary, user-JWT,
  legacy-key or mismatched callback credentials return 401 without creating a
  database client. Token comparison uses the runtime's HMAC verification primitive
  on a fixed domain-separated challenge instead of an early-exit string comparison.
- Only the TR-018 single-criterion fields are accepted: `pit_export_id`,
  `criterion_id`, `evidence_ref`, `implementation_status`, optional `notes`.
  IDs must be UUIDs; status must be `IN_PROGRESS` or `COMPLETE`; notes must be a
  string of at most 10,000 characters. Requests are limited to 65,536 raw bytes.
  Unsafe legacy bulk returns and payload tenant overrides are rejected with 400.

After authentication, the receiver loads the export under the configured tenant,
requires status `SENT`, a send timestamp and a PIT task acknowledgement, and checks
the sent payload's export/organisation/framework identity. The requested criterion
must occur in that payload's findings or recommendations. It then checks the
assessment and framework tenant and the current criterion -> MPS -> domain ->
framework relationship using the tracked MMM schema. No write occurs before all
these checks pass. Organisation/assessment/source fields used for writes come from
the verified server-side binding, never a supplied tenant or legacy source field.

Expected 201 returns retain the existing criterion-level evidence and proposal
contract. Explicit database/RLS denial remains 403, and internal database diagnostics
are omitted from HTTP responses. The former `.catch()` call on a PostgREST query
builder was replaced with its supported awaited result/error semantics. Proposal
creation remains best effort, as in the prior handler; it does not update live scores.

## Validation performed

The initial focused suite reproduced 34 failures out of 38 cases against the prior
handler, including arbitrary Bearer acceptance and cross-tenant/unsent/unexported
criterion writes. The final suite passes 46 cases. Added coverage includes a wrong
but well-formed token, one changed byte, payload validation, raw byte limits,
authentication runtime failure, generic database errors and absent evidence rows.

Independent review subsequently found that lookup RLS errors were converted to 500.
The correction preserves generic HTTP 403 for explicit SDK/RLS denial at all six
lookup stages, with six additional real-SDK regression cases (each failed before
the correction). The focused suite now passes 52 cases.

Eight final cases run the production handler with the actual installed Supabase SDK
and a wholly offline HTTP transport. They verify supported query/insert semantics,
organisation filters and real PostgREST RLS error conversion. No provider request,
live database write, real key or production callback was used. RED and GREEN logs
are held under the external `pit-gates-20261209` evidence directory.

## Release and commissioning holds

1. Independently review this source/test candidate. Obtain the repository's actual
   current-head formal governance acceptance; producer tests are not that acceptance.
2. Identify the running PIT callback producer and owner, confirm its endpoint and
   scope, and approve the TR-018 authentication amendment. Provision the fresh
   dedicated credential directly through secret stores; never paste it into chat,
   commit it, use a historical token or expose it through a `VITE_` variable.
3. Reconcile the existing handler's write contract with the real database schema.
   The 9 December read-only live column inventory confirms that the evidence,
   proposal and audit tables lack fields written by the existing callback. The
   tracked migrations have the same mismatch. See
   `ISMS_CONSUMER_INVENTORY_20261209.md` for the confirmed column differences.
   This auth-only correction adds no schema migration. Schema reconciliation is
   required before commissioning a valid callback or claiming the full return
   workflow works; offline SDK transport tests do not establish database acceptance.
4. Check existing partial-write/retry behavior. Evidence, proposal and audit writes
   are not transactional or idempotent in this pre-existing contract. An audit
   failure now returns an explicit 500 after the evidence write; operational retry
   and duplicate handling must be tested before broad activation.
5. In an isolated tenant, verify a real intended callback succeeds; invalid token,
   user token, other-organisation export, changed criterion and legacy bulk calls
   produce no writes. Verify the other six gateway-disabled route contracts and
   preserve the 37 existing gateway-verified protections during key migration.
6. Coordinate the all-consumer credential migration and prove historical credentials
   fail. This source fix does not revoke any credential or commission a live caller.

No merge, live deployment, gateway toggle, credential creation/retirement, billing
change, CodeQL change or repository privacy change is represented by this document.
