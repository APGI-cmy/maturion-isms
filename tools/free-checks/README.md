# Free ISMS check proposal

This is an evaluation candidate. It does not change CodeQL, repository visibility, ownership,
billing, rulesets, deployments, or existing product tests. The preview workflow runs only on
the dedicated proposal branch or manual dispatch. It is not a required merge check yet.

## Components

- Semgrep Community Edition1.188.0 native OSS executable, forced to `--oss-only`, with430 pinned JS/TS/Python
  security-rule files. Rules are downloaded to an external internal-use cache at immutable
  sourcea5ad1714f00c9f7fde980cab0ea1d6dc6d414fd2, and every file hash is verified.
- Python AST and TypeScript parser syntax checks supplement the security scanner's tolerant
  parser. Partial parses, missing coverage and syntax/configuration errors cannot produce PASS.
- Bandit1.9.4 scans the exact selected Python file set, including `.github`. No `nosec`
  directives are accepted. The default `.git` substring exclusion is explicitly overridden
  because it also excludes `.github`; source/dependency exclusions are controlled in scope.json.
- Gitleaks CLI8.30.1 checks complete reachable Git history. A shallow checkout is an error.
  Raw match/secret values are never included in the distributable report.
- ESLint9.39.1 with TypeScript-ESLint8.74.0 and TypeScript5.9.3 provides real lint and project
  checks. Existing root placeholders are replaced by actual commands; no product code is fixed.
- pnpm9.12.0/npm audits scan declared Node lockfiles, including stale/non-primary locks. Their
  counts can overlap and must not be summed as distinct vulnerabilities. pip-audit2.10.1 checks
  wheel-only resolutions of the two ranged Python requirements. Those resolutions are possible
  current installations, not attestations of deployed Python versions; a production lock is needed.
- The existing root Vitest suite runs without provider credentials and with an external Node
  network guard. This guard is a test precaution, not an OS security sandbox. Test failures,
  incomplete counters and live/infrastructure-dependent cases remain visible. Browser journeys
  and other Vitest configurations are not automatically covered by the root suite.

The vendor experimental native CLI is invoked through its own documented-in-source argv[0]
dispatch, avoiding the unused Python MCP-server/wcmatch dependency stack. This packaging
choice needs independent review before adoption. The wheel and every extracted rule are
hash-pinned; there is no paid engine or Python fallback. pip26.3 is pinned in the isolated
Python tool environment. Binary dependencies are not attested by a Python package audit.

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
No source fixes, dependency upgrades, automatic advisory fixes, baselines, SARIF uploads,
Semgrep login, Pro engine or paid API calls are requested.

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
consume those allowances. Semgrep CE's engine and the downloaded rule collection have
different licenses. The pinned rule collection is for internal use and is not redistributed
in the repository or delivery: https://semgrep.dev/legal/rules-license/ . Gitleaks is the free
CLI, not a hosted paid scanning integration. No third-party account is provisioned.
