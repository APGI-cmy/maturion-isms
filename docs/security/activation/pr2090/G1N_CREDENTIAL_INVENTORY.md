# G1-N credential inventory and current release holds

Read-only collection on 10 December 2026. This report supersedes the collection
coverage of `g2-authority-inventory-20261210.json`; it does not claim operational
credential isolation, quarantine, formal acceptance or activation readiness.
Account-wide source evidence stays outside this public repository.

## Verified repository metadata

The current API collection enumerates all pages and retains unknown/error rows:

| Namespace | Observation |
| --- | --- |
| Actions repository secrets | 46 names and creation/update timestamps; no values |
| Agents repository secrets | 1: `COPILOT_MCP_GITHUB_PERSONAL_ACCESS_TOKEN` |
| Environments | 17, each with zero environment secrets and zero variables |
| Actions repository variables | 3 names/timestamps; values excluded from evidence |
| Dependabot / Codespaces repository secrets | Zero in each namespace |
| Repository deploy keys / webhooks / self-hosted runners | Zero observed in each namespace |
| Workflow registrations | 72; 11 active registrations absent from the initial main/candidate trees inspected separately: six historical last-run sources and five GitHub-managed dynamic registrations |
| Current access | APGI-cmy admin and an existing other write collaborator; no account changes performed. G1-N enrollment proposes only APGI-cmy |
| Actions default token | Write permissions; workflow approval of PRs enabled. Not changed |

The initial exact source snapshots are main
`ea356ca6a4f75324b14a57bbe9fbe2632d2ef5ee` (60 workflow paths) and candidate
`baa94f37813b8fde5b77d80c77d81e1b7d826cbf` (61). Both retain two YAML parser
failures (`foreman-reanchor.yml`, `update-liveness.yml`) with lexical references;
they are not omitted or treated as successfully parsed workflows. Static source
inspection cannot establish the absence of remote or computed consumers.

## Identified GitHub credential paths

**MATURION_BOT_TOKEN.** The owner identified the actual fine-grained token and
supplied both permission-panel sections and the token list. It has all-repository
access and no expiry. Repository permissions: Actions, Contents, Deployments,
Issues, Pull requests and Workflows read/write; Metadata and Secrets read-only;
zero account permissions. This is privileged owner automation, not an isolated
read credential. Permission metadata and owner mapping do not reveal its value.

`ripple-integration.yml` uses this credential, with a `github.token` fallback,
for automated write/auto-merge paths. `update-liveness.yml` contains a manual
dispatch path enabling auto-merge with this credential. Both registrations are
active; the latter source also retains its existing YAML parse failure. The
inventory does not claim that an invalid workflow currently executes. Other
references include the manual writer, governance sync and cross-repository
dispatch workflows. Twenty-two agent contracts name the same credential; those
declarations do not prove separate runtime custody or separate token values.

**APGI_CROSS_REPO_READ_TOKEN and COPILOT_MCP_GITHUB_PERSONAL_ACCESS_TOKEN.** The
historical provisioning script stored the same fine-grained token under these
Actions and Agents secret names. Its display name is **APGI cross-repository
read - agents**, not either secret name. The historical witness records token
metadata ID24156504, read-only Contents/Issues/Pull requests/Actions/Metadata and
expiry 3 December 2027. Current secret timestamps and the owner's token-list
image corroborate the historical mapping/name/expiry. Current full grants and
repository selection still need confirmation; an issuer's grants can change
without a repository secret update. This cross-repository, long-lived credential
does not satisfy the proposed dedicated short-lived release-guard enrollment.

**Desktop credential.** The current authenticated CLI is APGI-cmy with OAuth
scopes `gist, read:org, repo, workflow`. This authoring environment has broad owner
authority; it is not evidence of isolated production producer/IAA custody. No
token values or credential digests were read, copied, printed or placed in Git.

Repository secret names, PAT display names, MCP environment-variable names and
GitHub's built-in per-job `GITHUB_TOKEN` are different namespaces. Matching names
are not sufficient proof of issuer, permission or runtime binding.

## Open inventory obligations

Later collection updates are additive: the
[account-list supplement](g1n-inventory-app-lists-update.json) and
[OAuth grant supplement](g1n-inventory-oauth-grants-update.json), with their
[independent review binding](g1n-inventory-oauth-review-binding.json), retain the
original evidence below. All eight current OAuth detail pages were inspected:
six include repository control and two grant email access only. These are OAuth
authorization scopes, not installed GitHub App permissions, current token use or
runtime custody. Installed/authorized GitHub App grants and the current read
PAT's full selection/permissions remain unverified. GitHub requires owner
authentication before the blocked App settings views can be inspected.

1. Confirm the read token's actual current grants/selection and reconcile the
   remaining fine-grained/classic PAT, OAuth and installed/authorized-App grants.
   Keep unrelated account metadata in the private evidence, not public Git.
2. Establish current execution/credential bindings for the 11 active registrations
   missing from both source trees. Last-run metadata was collected for all11 and
   exact historical workflow source for the six conventional paths. The remaining
   five are GitHub-managed Copilot/Dependabot registrations. This accounts for the
   registrations without proving current remote runtime grants or quarantine.
   Retain uncertainty for dynamic services and uninspected branches/hosts.
3. Establish actual custodian, issuer, selection, expiry, permissions and consumer
   bindings for all remaining operational credentials. Source names suggesting a
   vendor are not issuer/custody proof.
4. Prepare an exact owner-approved control for unattended privileged merge/write
   paths and demonstrate it before any owner release window. No credential has
   been revoked, workflow disabled, collaborator altered or quarantine executed.
5. Commission isolated real role/service credentials and provider state on the
   eventually approved host. Existing agent Markdown is not runtime isolation.

The new source admission must refuse this inventory. It is a collection/report
with known open obligations, **not** an `apgi-g1n-inventory-v1` release attestation.
No candidate completeness Boolean can resolve these obligations.

## Evidence and review boundary

Private collection: `credential-inventory-20261210/metadata-20261210T132959Z.json`,
SHA256 `bbef90a14a2f9fe5d72587dad2945856917d924bfcac6afd3436d8d69225eeb2`.
The reproducible read-only collector, owner metadata/images, historical
provisioning witness and independent review are retained in the external
`Codex-Work/ISMS-Free-Checks-20261203/pit-gates-20261209` evidence directory.
No credential value or digest of a credential is part of that evidence.
`registered-consumer-historical-source-metadata.json` records the additional
11-registration inspection. `mcp-source-supplement.json` records both exact root
`.mcp.json` revisions: agent-bootstrap only, no credential environment fields or
GitHub credential references. Neither supplement proves cloud-agent MCP settings
or actual runtime isolation.

The independent inventory accuracy review passed 37 checks after correcting
duplicate-page handling, mixed static/dynamic reference detection and a lexical
false positive. Final report:
`credential-inventory-independent-review-20261210/final-inventory-accuracy-review-owner-update.json`,
SHA256 `60d8afae1704bdec6592f769753eb72441af56e511d3b511c007c51f8880eeec`.
Its permission-image facts are explicitly parent-relayed owner evidence. This
review accepts collection accuracy within scope, retaining all unresolved grant,
consumer, custody and quarantine obligations. Source scanning covers tracked
`.github`, `scripts`, `tools` and `package.json`, not every application/module,
Supabase source, external runtime or historical revision. Runtime environment
names are lexical references, not proven live credentials. Engineering review
and truthful inventory coverage do not constitute final G1, A1, A2, A3 or A4
acceptance.

ISMS remains public. Billing, CodeQL and live controls remain unchanged. A1a is
deferred; no merge or activation is authorized by this report.
