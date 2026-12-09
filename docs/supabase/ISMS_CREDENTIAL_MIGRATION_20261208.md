# ISMS credential migration candidate - 8 December 2026

Status: producer preparation for PR2089; not deployed or approved for key retirement.
Project: `ujucvyyspfxlxlfdamda` (APGI-cmy's Project).

## Verified live starting point

Read-only Supabase Management API retrieval recovered all 44 active deployed bundles,
including 123 original source-map file copies across 51 unique repository paths.
Every recovered original file matches main `ea356ca6a4f75324b14a57bbe9fbe2632d2ef5ee`
after line-ending normalization. Bundle/source hashes and per-function versions are
retained privately in the local review evidence. Source was parsed, never executed.
The dashboard/CLI source download failed because the API returned a Brotli-compressed
ESZIP2.2 body instead of multipart source. A bounded, read-only API fallback resolved
that inspection problem using the explicitly authorised CLI sign-in.

The current deployed inventory has 37 functions with legacy JWT verification enabled
and seven disabled. The current signing key is ECC P-256; the previous HS256 signing
key remains trusted. A read-only settings-endpoint check still accepts the historically
exposed legacy service-role JWT. Invalid and anonymous controls passed; no user records
or privileged operations were requested.

Supabase secret-digest metadata still matches the exposed AIMC token. The PIT digest
differs from the exposed value. Fresh production configuration comparison for the MMM
and PIT Vercel projects still matches both historical AIMC and PIT tokens; redacted
Supabase-key values cannot prove rotation. This is configuration evidence, not proof
of any caller's successful authentication. Render consumer metadata remains a
4 December snapshot and requires a current owner-side check.

## Compatibility change in this candidate

All 44 deployed entrypoints now obtain the database server key through
`_shared/supabase-keys.ts`. It selects `SUPABASE_SECRET_KEYS.default` first. An owner can
select another dictionary key through `APGI_SUPABASE_SECRET_KEY_NAME` during a staged
rotation. The commissioning function selects the public key independently from
`SUPABASE_PUBLISHABLE_KEYS`, with `APGI_SUPABASE_PUBLISHABLE_KEY_NAME` as the optional
selection name. Selection does not depend on dictionary property order.

Legacy variables remain compatible only when the corresponding modern dictionary
is absent. Malformed, empty, missing-selected-name or wrong-key-type modern
configuration fails closed with a generic error and never exposes the dictionary
or silently resumes a legacy JWT. Missing both modern and legacy configuration
retains the existing empty-key behavior for caller configuration checks.

Caller authentication, membership and role checks, signatures, route behavior and
`supabase/config.toml` are unchanged. This is a prerequisite for migration, not
permission to disable gateway verification or retire the exposed key.

Fifteen offline tests exercise selection, owner-named rotation, malformed configuration,
legacy compatibility, privilege separation, and the actual chat handler with the
actual authentication middleware. Missing/invalid user tokens remain 401; missing
membership and non-ADMIN roles remain 403. The complete security/controller group
passes 128 tests. No real key or provider request is used in these tests.

## Required migration and acceptance work

1. Independently review this candidate under the existing PR/IAA/CS2 process. Keep
   the historical governance failures visible; this document grants no appointment,
   waiver, review pass or production authority.
2. Confirm the current Render consumers and all Vercel targets, including preview,
   development and custom environments. Production-only comparisons are incomplete
   consumer coverage. Inspect CI/integrations and clients that may cache a built key.
3. Design and test equivalent explicit authentication before migrating any of the
   37 gateway-verified functions. Modern keys go in `apikey`; they are not user JWTs.
   Test genuine user-signature validation, expiry, role and organisation boundaries,
   service calls and signed callbacks. No blanket `verify_jwt = false` change.
4. Resolve the independently observed PIT return authentication gap:
   `mmm-pit-evidence-return` currently has gateway verification disabled and checks
   only that Authorization starts with `Bearer `. Its comment does not establish
   signature or service identity validation. Do not probe live mutation paths or
   assume that an arbitrary Bearer value is authenticated. Reconcile the actual PIT
   caller and tenant-bound return contract before a reviewed source correction.
   Review the other six gateway-disabled routes for their intended public/service
   boundary, and the parser's optional user-token handling, before key retirement.
5. Use a separately approved canary deployment and exercise valid and invalid
   callers against an isolated test tenant. Confirm real modern-key database,
   storage and auth behavior with the deployed SDK/runtime; offline stubs do not
   establish production compatibility. Preserve the current gateway protection
   until replacement authentication has passed review and canary verification.
6. The owner coordinates fresh AIMC/PIT tokens across both ends and fresh API keys
   across all consumers. Transfer values only through their secret stores. Rebuild
   affected clients and verify observed new-key use before retiring old credentials.
7. Retire both compromised legacy API-key access and the previous HS256 signing-key
   trust in the supported order. Verify that the historical exposed credentials
   fail, while valid modern clients and tenant/role isolation still pass. Do not
   re-enable a compromised key as rollback; roll forward with safe credentials.
8. Finish the remaining source/test/type/lint and independent-governance review.
   Obtain the owner's explicit coverage/ruleset/private-cutover decision. Keep
   billing, CodeQL configuration and repository visibility unchanged until then.

No production key was created or retired during this preparation. The separately
approved CLI sign-in created a management token in the operating-system credential
store; its value was not exported, committed or included in evidence. The read-only
fallback used that credential only in process memory for the named project's source.
No production deployment, database mutation, verification-switch change or main merge occurred.
Existing PR automation may create previews; that is not production acceptance or cutover.

## Primary guidance

- [Supabase: migrate to modern API keys](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)
- [Supabase: rotate leaked API keys](https://supabase.com/docs/guides/security/rotate-leaked-api-keys)
- [Repository boundary](MMM_SUPABASE_BOUNDARY.md)
- [Repository operating procedure](MMM_SUPABASE_OPERATING_PROCEDURE.md)
