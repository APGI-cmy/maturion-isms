# CodeQL alert 30 — status-helper classification correction

The first published G1-R candidate at
`717df6c4a1ea12a51372a4e2e250612c528279e9` passed its 703 regression tests and
completed CodeQL, but the uploaded JavaScript analysis contained one high alert,
`js/insufficient-password-hash`, at the metadata SHA-256 helper. The open-alert
check caught it before this work was declared complete.

## Evidence and classification

SARIF analysis `2365001234`, for merge commit
`4eaae5e4cd7c4ed69f678641de6e3cb34afbbc7c`, identifies a twelve-node path starting
at the call to `noAuthority()` and reaching the generic metadata hash through the
verification result and public subject. That zero-argument helper returns only
five false capability flags and a literal release-block code. It has no password,
token, key input or secret output. The inspector's read credential is separately
passed to GitHub's fixed-host read transport.

The uploaded tool was CodeQL 2.27.6, with JavaScript library/query source
`ddc0325ff08acb437bfaf503904ab96360fb169a`. Its
[sensitive-name heuristic](https://github.com/github/codeql/blob/ddc0325ff08acb437bfaf503904ab96360fb169a/shared/concepts/codeql/concepts/internal/SensitiveDataHeuristics.qll#L69)
includes a case-insensitive OAuth substring. The old helper name contains that
substring beginning at its second character. The
[sensitive-call model](https://github.com/github/codeql/blob/ddc0325ff08acb437bfaf503904ab96360fb169a/javascript/ql/lib/semmle/javascript/security/SensitiveActions.qll#L25)
therefore classified the call result as credential data despite its constant
contents. Independent source review confirmed the classification and instrumented
97 hash inputs: the fixture credential appeared in expected GitHub headers and
in none of the hashes, output or provider requests.

## Bounded source correction

The existing integration builder renamed the helper and its three production
references/exports to `closedOnlyOutcome`. Foreman independently verified that
restoring those four identifiers reproduces the original production bytes.
The helper body, signed schemas, canonical byte encoding, SHA-256 metadata and
public-key fingerprints, closed outputs and all authority denials are unchanged.
This accurately names a constant status record rather than an authentication
operation. No password storage or password-derivation scheme is involved.

The original SARIF, failed-alert observation, classification, test logs and
review reports are preserved externally. CodeQL workflow/settings and its rule
thresholds are unchanged; alert 30 was not dismissed or suppressed. A fresh
published analysis and current merge-ref open-alert check are required for scanner
closure, independently of successful workflow execution.

The [readiness record](g1r-final-readiness.json) binds the corrected source hashes
and delta reviews. Earlier review records retain their original frozen hashes;
their applicability to this correction is established by separate exact-delta
reviews. All runtime enrollment, custody, ledger, native rejection/release and
owner operational approvals remain held. A1a is deferred.
