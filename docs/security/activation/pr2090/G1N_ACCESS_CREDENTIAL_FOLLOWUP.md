# Access and credential follow-up — 11 December 2026

The owner authorized further engineering and independent review while keeping
ISMS public, billing and CodeQL unchanged, with no merge or activation and A1a
left for later. This follow-up resolves collection gaps and prepares two
least-privilege source bindings. It does not assert a complete release inventory,
credential isolation, live quarantine or formal/native IAA acceptance.

## Resolved collection gaps

| Subject | Verified result and boundary |
| --- | --- |
| Baseline Integration946600 | GitHub Bot metadata and pinned Microsoft source identify Copilot Pull Request Reviewer. All five baseline integration identities are now mapped; effective managed-App permission manifests remain unproven. |
| Managed installation-list difference | GitHub documents that partner-agent installations are omitted from ordinary installation lists. The owner UI confirms the current managed policy includes ISMS and both partner policies are enabled. This explains the difference without inferring revocation or separate runtime custody. |
| Repository agent/MCP policy | Current GET metadata and the owner UI were inspected. Ordinary agent-push workflow approval is Off; automatic Agent Merge at the account is Off. These are separate controls. MCP server structures contain no explicit environment bindings or Authorization header; this does not prove the Agents PAT is unused. |
| Render inherited settings | The selected workspace shows zero environment groups. All six known service Environment pages show zero linked groups and zero secret-file rows. Variable values stayed masked. Injected variables and previously deployed runtime state remain outside this observation. |
| Vercel inherited settings | Project-filtered shared-variable lists are empty for all four known ISMS projects, with terminal pagination. All four custom-environment lists are empty. No decryption was requested; value fields were not inspected or persisted. Frozen deployments and platform-injected settings remain outside this observation. |

The [additive evidence record](g1n-access-credential-followup.json) preserves exact
private metadata hashes. Earlier snapshots retain their original collection dates,
limitations and review bindings; they are not silently rewritten into later facts.

Identity sources: [pinned Microsoft constant, line 51](https://github.com/microsoft/vscode/blob/036879747ad5a072f276b8b79d6b2069f16512cc/extensions/copilot/src/extension/chronicle/node/cloudSessionApiClient.ts#L51),
[GitHub managed-agent behavior](https://docs.github.com/en/copilot/concepts/agent-capabilities/about-agents/about-third-party-coding-agents),
and [personal policy scope](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies).

## Prepared source correction

Only the `canonical_reader` bindings in `ripple-integration.yml` and
`governance-ripple-sync.yml` now select the existing
`APGI_CROSS_REPO_READ_TOKEN` instead of the write-capable `MATURION_BOT_TOKEN`.
The reusable workflow still requires the reader, uses Contents read, and does not
persist checkout credentials. Its unchanged helper performs only explicit GETs
for the APGI-owned canonical revision and policy directory. Missing/unverifiable
policy remains a hold. No writer/default-token fallback was added.

All other caller jobs, writer bindings, the helper, six G1-N production modules,
formal routing, selector, protected agents/canon and CodeQL workflow remain
unchanged by this follow-up. This new two-workflow delta has its own scope and
independent review; the earlier source freeze does not automatically accept it.
No live workflow binding or secret changed. Actual secret-to-issuer equality was
not tested; this existing cross-repository reader is not the future dedicated
release observer.

## Expanded source coverage

The immutable tracked-source scan covers 6,940 decoded text files from 10,544
tracked entries, including application, module, API, package, infrastructure,
Supabase and MCP roots. It records 529 lexical consumer rows and 13 computed or
aggregate references, using variable names, paths and line numbers only.
Identifier mentions, lexical accessor patterns, potential writes and test/documentation
classifications are recorded separately; comment matches remain possible. None
proves deployment or actual use. Exclusions remain explicit: third-party dependencies,
six environment files, lockfiles, binary/unselected formats, one oversized file,
one existing tracked symlink that was not followed, and two UTF-8 decode failures.
No environment file, credential value or credential-value digest was inspected.

Two additional source paths matter to the remaining inventory:

- `packages/ai-centre/src/keys/ProviderKeyStore.ts` maps GitHub Models to
  `GITHUB_TOKEN` at line 15 and reads the computed environment name at line 25.
  This is a potential consumer, not proof that the retired personal PAT was its
  deployed value. Do not recreate that token.
- `apps/pit/Legacy/deploy-agent-to-all-repos.ps1` can use ambient GitHub CLI
  authentication, enumerate repositories and push agent workflow changes.
  Invocation is unproven. Preserve it and do not run it as the assurance installer.

The [13-row control register](g1n-proposed-credential-controls.json) distinguishes
these source paths, autonomous writers, existing PR/run state, built-in tokens,
integration administration/bypasses, owner authoring access and future role
enrollment. Fourteen open PRs had no auto-merge request and four runs were queued
in a non-atomic read-only snapshot. No run was cancelled; this is not quarantine.

## Exact narrow security decision prepared for later approval

**C1-WF — Require approval for workflow runs.** The named single-setting control
exists and is currently Off at
[repository Cloud settings](https://github.com/APGI-cmy/maturion-isms/settings/copilot/coding_agent).
The current public REST reference documents GET configuration only; this plan
does not invent a PATCH/PUT or round-trip the full MCP configuration.

Proposed approval wording, **not current authorization**:

> Authorize APGI-cmy to enable only Require approval for workflow runs for
> APGI-cmy/maturion-isms through the existing repository UI, changing
> require_actions_workflow_approval from false to true. Preserve MCP configuration,
> validation tools including CodeQL, firewall, all automation policies, repository
> and partner-agent selection, credentials, sandbox size, billing and native rules.
> Do not start an agent task or paid test, merge, activate or provision A1a identities.

Before any separately approved action, refresh the exact GET/UI baseline. Use
only that named control; stop if a bulk configuration editor or broader resubmission
is required. Verify the resulting GET boolean is true, all other observed metadata
and UI settings are unchanged, and retain before/after evidence. Do not inspect or
hash secret values to claim a stronger MCP comparison. Metadata alone cannot prove
byte-for-byte preservation of uninspected MCP values. No automatic rollback to
unreviewed execution is approved on uncertainty; keep release held and report it.

This interlock governs the agent-push Actions path. It does not quarantine PATs,
integration bypasses, approved/manual runs, external consumers or work already
running. It is separate from the unchanged automation-PR workflow-approval control,
which is already On. It supplies no G1 release or activation authority.

References: [documented GET configuration](https://docs.github.com/en/rest/copilot/copilot-cloud-agent-management?apiVersion=2026-03-10)
and [workflow approval semantics](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/configuring-agent-settings).

## Decisions that are not ready for operational approval

The repository permits automations in configuration, but current GitHub documentation
describes Copilot Automations as requiring private/internal repositories. Configured
On is not evidence of execution in public ISMS. The Allow automations control affects
API management and new starts, not merely template creation; it is not proof of
in-flight cancellation. Any future off proposal needs existing automation/session
and Agent Merge dependency inventory and explicit acceptance of those consequences.
The shared-automation/billing-related setting remains untouched.
[Availability and scope](https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations),
[automation API](https://docs.github.com/en/rest/agent-automations/agent-automations?apiVersion=2026-03-10).

The remaining release blockers are:

1. Actual issuer reference, consumer, deployed revision and custody records for
   every remaining operational credential. Source names and grants are not enough.
   A secure owner attestation or controlled, separately authorized migration can
   establish bindings without disclosing values; old exposed credentials must not
   be restored as rollback.
2. A dependency-complete approved hold for unattended writers, queued work, bot
   fallbacks and integrations able to write code or change controls. Disabling a
   workflow alone does not clear an existing auto-merge request or quarantine
   already issued credentials. Do not revoke an all-repository token or uninstall
   an account-wide App as a shortcut for an ISMS-only hold.
3. Real separate role/custody and full native visibility proof. A1a is deferred;
   owner OAuth and shared long-lived PATs cannot stand in for those future identities.
   Omitted native fields remain refusal; no Administration fallback is approved.
4. Final G1, protected-source/bootstrap and historical formal-gate disposition,
   exact deployment interlocks, native controls and all 21 hosted cases. Source
   review and inventory accuracy do not satisfy these operational conditions.

No live credential, grant, policy, workflow state, service, billing or CodeQL
setting changed in this follow-up. ISMS remains public. No merge or activation.
