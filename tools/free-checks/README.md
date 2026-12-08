# Free ISMS check proposal

This is an evaluation candidate. It does not change CodeQL, repository visibility, ownership,
billing, rulesets, or deployments. Product fixes and test-runner compatibility changes in the
remediation candidate are separately described below. The preview runs only on the named
dedicated proposal/remediation branches or manual dispatch. It is not a required merge check yet.

## Components

- OpenGrep 2.1.0 native executable, hash-pinned on Windows and Linux, with the same 430
  immutable Semgrep community security-rule files. No account, paid engine, remote registry
  configuration or Python MCP stack is used. The SAST report is `sast.json` and records the
  actual engine/version. Rules stay in an external internal-use cache and every hash is checked.
- Python AST and TypeScript parser syntax checks supplement the security scanner's tolerant
  parser. Partial parses, missing coverage and syntax/configuration errors cannot produce PASS.
- Bandit1.9.4 scans the exact selected Python file set, including `.github`. No `nosec`
  directives are accepted. The default `.git` substring exclusion is explicitly overridden
  because it also excludes `.github`; source/dependency exclusions are controlled in scope.json.
- Gitleaks CLI8.30.1 checks complete reachable Git history. A shallow checkout is an error.
  Raw match/secret values are never included in the distributable report.
- ESLint9.39.1 with TypeScript-ESLint8.74.0 and TypeScript5.9.3 provides real lint and project
  checks. The checker reports findings without rewriting product code.
- pnpm9.12.0/npm audits scan the active workspace and standalone Node lockfiles. Their
  counts can overlap and must not be summed as distinct vulnerabilities. pip-audit2.10.1 checks
  wheel-only resolutions of the two ranged Python requirements. Those resolutions are possible
  current installations, not attestations of deployed Python versions; a production lock is needed.
- The existing root Vitest suite runs without provider credentials and with an external Node
  network guard. This guard is a test precaution, not an OS security sandbox. Test failures,
  incomplete counters and live/infrastructure-dependent cases remain visible. Browser journeys
  and other Vitest configurations are not automatically covered by the root suite.

The native executable and all rule files are hash-pinned. This packaging choice and engine
change need independent review before adoption. Binary dependencies are not attested by a
Python package audit; the Python/Node tool environments are audited separately.

## Local use

Use Python3.12 and Node22. Run local application installs only from an isolated Codex-Work
checkout, never from a OneDrive project. All dependencies, caches and temporary source snapshots must remain
outside OneDrive. The installer rejects known OneDrive roots after resolving paths/junctions.
Do not install these tool dependencies in a synced checkout.

```powershell
python tools/free-checks/install.py --tools "$env:USERPROFILE/Codex-Work/isms-free-checks-tools-v2"
$env:APGI_FREE_CHECKS_TOOLS = "$env:USERPROFILE/Codex-Work/isms-free-checks-tools-v2"
python tools/free-checks/test_checks.py
pnpm install --frozen-lockfile --ignore-scripts
python tools/free-checks/run.py --output "$env:USERPROFILE/Codex-Work/isms-free-checks-results"
```

If Node22 is not the default, set APGI_FREE_CHECKS_NODE to its verified executable. The existing
application's engines field requires Node20–22; the preview uses Node22.23.5. No global Node
installation is changed by the checker. Tool install manifests are copied to the external cache.

After installation, `npm run lint`, `npm run type-check` and `npm run check:free` run the new
commands. Output defaults under the user's Codex-Work directory and can be set explicitly.
The checker itself does not rewrite source, upgrade packages, accept baselines, upload SARIF,
log into Semgrep, use Pro or call paid provider APIs. The separately reviewable remediation
changes include source fixes and tested dependency upgrades.

## Interpretation and evidence

- PASS: the selected check completed, its report is valid and it found no blocking result.
- FINDINGS: a completed tool found issues; these are not automatically confirmed exploitable bugs.
- ERROR: missing tools, network/advisory failures, timeouts, partial parses, incomplete source
  coverage, malformed reports or inconsistent results. This is never a clean result.

The process exits0 for PASS,1 for FINDINGS and2 for ERROR. All selected checks continue so one
consolidated report can be reviewed. There is no retry or automatic baseline acceptance loop.
Only allowlisted sanitized JSON reports are uploaded by the preview workflow; raw scanner,
source-line, requirement-resolution and functional-failure-message reports are withheld.

The synthetic verification suite proves clean and deliberately unsafe JS/Python, undefined
symbols, bad TypeScript, secret redaction/deleted-history detection, hidden Python script
coverage, parser failure, corrupt rule-cache rejection, missing scanners, actual timeouts and
advisory-service failure. Its own PASS does not mean the ISMS source is clean or accepted.

## Approval boundary

These free checks do not reproduce every CodeQL query, cross-file analysis capability, alert
triage feature or native GitHub security/quality gate. Existing findings and scanner limitations
need explicit triage; no blanket suppression or exclusion of difficult product files is proposed.
Independent review and the user's approval are still required before activation or privacy.

The proposed later cutover is to activate the workflow on every main-branch PR/main push,
retain all existing governance checks, add required context `free-checks/replacement`, and
replace the CodeQL-specific/code-quality rules only after a separately approved coverage
decision. Preserve the old CodeQL workflow/history when it is retired at that cutover. Nothing
in this evaluation applies that proposal or represents an IAA/ECAP acceptance token.

## Licensing and cost

The tool versions listed have no additional scanner subscription fee. GitHub Actions usage
and storage still follow the existing account's allowances; a later private repository can
consume those allowances. The OpenGrep engine and the downloaded rule collection have
different licenses. The pinned rule collection is for internal use and is not redistributed
in the repository or delivery: https://semgrep.dev/legal/rules-license/ . Gitleaks is the free
CLI, not a hosted paid scanning integration. No third-party account is provisioned.

## Security remediation candidate (3 December 2026)

The pnpm workspace lock is authoritative for the root, ISMS portal, MMM, MAT frontend and legacy maturity application. Three obsolete duplicate npm locks were retired rather than continuing to describe incompatible, incomplete dependency graphs. Their originals remain in Git history. The standalone MCP bootstrap and PIT legacy npm locks are retained and audited. Package upgrades are candidate source changes only; they do not change deployed applications.

The root suite uses Vitest 4.1.12 and the supported maxWorkers option. Security regression tests run separately with Node test. No baseline or scanner suppression is added. Historical credential findings continue to block acceptance until individually resolved.

The transitive postcss-selector-parser floor is declared in both package.json (pinned pnpm 9 compatibility) and pnpm-workspace.yaml (newer pnpm configuration). Frozen installation and actual advisory results are verified; no advisory ignore list is used.

The root React test dependencies and four jsdom annotations restore previously uncollected browser-component tests. The adapter test timeout uses the Vitest 4 options position; its assertions are unchanged. Functional checks reject failed/empty file collection and mismatches between reported totals and collected assertions.

## 4 December scanner correction and credential verification

The former experimental native Semgrep Linux path missed the required JavaScript eval
fixture in all 20 bounded reproduction scans, although it listed the file as scanned and
reported no errors. Serial execution and disabled optimisations did not correct it. That
engine is replaced rather than retried into acceptance; its failed evidence and installer
hashes remain available in Git history and the previous review package.

OpenGrep is tested against the unchanged pinned rule set and the same JS/Python fixtures,
with twenty fixed scans (normal and serial profiles). All attempts remain in the report;
any miss blocks the full source scan. There is no retry-until-pass policy. Invalid config,
parser errors, omitted selected files, skipped rules and malformed reports remain errors.

Inline `nosemgrep` findings remain blocking. OpenGrep may label these results ignored and
exit zero even with `--disable-nosem`; the adapter records the raw exit and converts this
known all-ignored result case to policy FINDINGS. Other zero-exit/findings contradictions
remain ERROR. No ignored result is converted to PASS.

A separate `credential_examples.json` check covers tracked environment files for the three
confirmed private variable names, service_role JWT claims and modern server-key prefixes.
Only explicit placeholders/references or empty private example values are accepted. This
prevents recurrence of the example-file exposures; it does not replace full-history Gitleaks
or establish that historical credentials are revoked. No credential value is exported.

Credential validation and any live retirement are separate. No provider security setting,
legacy-key enablement, JWT signing key, billing setting, CodeQL setting or production secret
is changed by these source checks. Native executable dependencies are hash-verified, not
attested by the Python/Node package audit. Independent review remains required.

The fresh dependency scan found two DOMPurify template-reparse advisories, including a
new 3.5.0 minimum patch. The legacy application is pinned to 3.5.0 in its package and
canonical pnpm lock. A real sanitizer test preserves safe formatting while rejecting active
HTML; a separate inert test checks both upstream template-boundary shapes after repeated
HTML reparsing. The application does not enable SAFE_FOR_TEMPLATES, so these advisories
are dependency findings, not evidence of a confirmed exploit in this application.

## 8 December continuation

CodeQL alert28 follows the fixed, invalid token-shaped literal in the isolated Gitleaks
fixture. It was reviewed narrowly as `used in tests`; the fixture still writes its
synthetic token to temporary Git history and proves real file/history detection and
redaction. No CodeQL workflow/query, scanner rule or required-check setting was disabled.
Historical real credential exposures remain unresolved until coordinated retirement.

The candidate now fixes the project-name option HTML sink, exact-domain email-redaction
bypass, repeated XML entity decoding, four AIMC exception-response leaks, seven MMM
approval exception-response leaks and gateway parser/extractor diagnostic disclosure.
Fourteen new Node regression cases and two gateway cases exercise these boundaries.
The Node cases first failed on the original behavior, then passed after correction;
test-harness-only setup errors are retained separately from valid failing cases.

The fresh audit found GHSA-c6wh-w8c3-cv3g in glob7 through MAT's old ESLint8 cache stack.
MAT now uses ESLint9.39.1 and React Hooks5.2.0 with FlatCompat preserving its existing
module rules, including the prohibition on direct AI-provider imports. Native clean,
restricted-import and unused-variable probes validate that behavior. The canonical
pnpm9 frozen lock is updated; no incompatible glob-major override or advisory ignore
is used. This does not resolve the separately reported product lint/type/test debt.

PR2089 remains a producer candidate. Billing, ownership, visibility, CodeQL configuration,
main rulesets, production credentials and deployment targets are unchanged. The original
independent-review/provenance holds remain; no retrospective appointment or waiver is
represented as obtained. Activation/private cutover still requires the separately
reviewable coverage/ruleset decision and human approval.

The owner-authorised CLI sign-in and a read-only compressed-bundle fallback recovered
all 44 deployed functions on 8 December. Their 51 original source files match main
(after line-ending normalization). The draft now adds modern server/public key
selection with fail-closed malformed-configuration handling; 15 new offline cases
bring the security/controller group to 128 passing tests. Authentication settings
and role/tenant checks were not changed. This is not a production migration or key
retirement. The current PIT return authentication gap, remaining consumer coverage,
canary requirements and owner sequence are recorded in
[the credential migration candidate](../../docs/supabase/ISMS_CREDENTIAL_MIGRATION_20261208.md).

### Independent coding-review corrections

The owner authorised separate coding reviews of 57798f7c. They found no introduced
blocking defect in the scoped security/modern-key changes, but reproduced scanner
adoption blockers: Gitleaks repository/inline suppressions, incomplete Python audit
coverage, and executable JavaScript embedded in HTML outside the selected scope.
These are producer corrections, not formal IAA acceptance or a governance waiver.

Gitleaks now uses only the pinned binary's default configuration, ignores inline
allow comments, and refuses a source-root `.gitleaksignore` (even empty). The tool
always reads that source-root ignore file, so an alternate ignore path alone would
not close the gap. Three real regression cases first reproduce false PASS, then
require findings or an explicit ERROR. Historical findings are not accepted away.

Python dependency reports retain canonical sorted name/version graphs and SHA-256
hashes. Auditor coverage must exactly match the resolved graph. Empty, missing,
duplicate, malformed, mismatched or skipped records cannot report PASS. Only names
and versions are retained; private download URLs and environment data are omitted.

Seven tracked HTML files are included in source selection. A read-only HTML parser
extracts executable script blocks, event-handler function bodies and JavaScript URLs
into an external temporary directory. Syntax and SAST coverage of every extracted
context are required; raw HTML being listed by OpenGrep is not proof that embedded
JavaScript was scanned. The current inventory has four script blocks and 93 handlers
(97 contexts), plus eight external-script references. Source locations map to the
HTML file; attribute findings point to the containing start tag. Unsupported nested
srcdoc documents, all data-URL resources and unclosed/invalid executable scripts fail
closed. This includes self-contained JavaScript, SVG/XML and whitespace/default-MIME
payloads; a MIME-prefix allowlist would miss executable data resources. No source
is executed or fetched. Remote code, HTML/CSS behavior and every CodeQL capability
are not attested by these checks. Standalone JS/TS remains the ESLint scope.

The obsolete MAT `.eslintignore` is removed; its broad page exclusion is not restored.
This documents the broader page coverage under ESLint9. The actual gateway `/parse`
HTTP500 redaction and existing MMM 401/403 Response passthrough are now regression
checked. The complete Node security group remains128; the gateway suite is243.

The follow-up adversarial review also reproduced incomplete audit schemas and
self-contained data-URL resources. Supported Node severity counters must be present,
nonnegative integers with a consistent total, and the expected npm/pnpm report
structure must be present; muted pnpm advisories cannot report PASS. Each Python
audit dependency must contain a vulnerability-result list, not merely a matching
name/version. The local scanner fixture suite now passes31 cases, including real
suppression/HTML cases and malformed/incomplete audit-response cases. The previous
false-PASS reproductions and initial reviews are preserved in private QA evidence.
