# Deployment safeguards for PR2090 — reviewed proposal, not applied

Read-only metadata refreshed on 10 December 2026 is preserved in
[deployment-baseline-20261210.json](deployment-baseline-20261210.json). Vercel project
and deployment identities were read with the connector; its abbreviated project
view omitted Git settings, so the existing authenticated CLI supplied allowlisted
configuration fields. Render observations came from authenticated dashboard service
Settings and Live links, without opening secret values or any edit controls.
The Render observation date is recorded; a precise observation timestamp was not
captured and must be recorded during the installation-window refresh.

No deployment interlock has been applied. No production deployment was initiated.
The snapshot is evidence of existing configuration, not an installation permit.

## Observed channels

All four Vercel projects have Git deployment creation enabled, production branch
`main`, and `sourceFilesOutsideRootDirectory: true`. The published production target
for each points to `819d6de3a095e31010b4600ae5978d9cf4c72772`; each latest preview
points to preparation commit `8479bf3603fc33ea52d38b4b6456c2a5cdb876a8`.

| Project | ID | Production deployment |
| --- | --- | --- |
| maturion-pit | prj_QYcvc2vw7kHZvZ1ufyyZOk9UnvB1 | dpl_4Qjq6VUFzVQnFsoH4upK1uVXbw92 |
| maturion-isms-mmm | prj_qXjiQgVulIY8AC13NEPVOeuY9oXu | dpl_7vCUAEe3SwGbRTJ4qzhjjjg5huKU |
| maturion-isms | prj_yGerwVGg4exiB9RRWu7ce3tOdfwS | dpl_6yXW6F4m35h8TmiRMa6Mouh1C8YG |
| maturion-isms-portal | prj_Qzz18TtgeQuzGNcFAc6MYVbfN9Hz | dpl_7PpDQjzszhbbzYNCmoab7mHvwk94 |

The three Render Production services below have auto-deploy **On Commit** and PR
previews **Off**. Their root is `apps/mat-ai-gateway`, branch `main`, and live SHA
`6790ca79899b634498fd46108cf6c33174213ba2`.

| Service ID | Current live deployment |
| --- | --- |
| srv-d6i47fk50q8c73aug28g | dep-dc4k78uc6qcc73dt5rcg |
| srv-d8e28mh9rddc73efl38g | dep-dc4k6u8ae00c73dph16g |
| srv-d8e279kp3tds73844kjg | dep-dc4k6u8ae00c73dph100 |

The fourth service `srv-d6ijosea2pns7396gkg0` is already **Off**, PR previews Off,
with live deployment `dep-dc6m4795efls739a9njg`, SHA
`de146a84d77f6bebc1f9979fcee32d432bb3c9ff`. Preserve that separate staging state.
Root-directory filtering suggests a gate-only diff should not trigger Render, but
this proposal does not treat that suggestion as a complete operational interlock.

Nine GitHub workflow entries can deploy or belong to a deployment path. Capture
their current states by ID and temporarily disable only these entries if the owner
approves the controlled installation window:

| ID | Workflow file |
| --- | --- |
| 434516148 | deploy-cc-amc-fixture-exact-render.yml |
| 296814469 | deploy-isms-portal-vercel.yml |
| 328424567 | deploy-mcp-render-staging.yml |
| 265177923 | deploy-mmm-ai-gateway.yml |
| 265192088 | deploy-mmm-edge-functions.yml |
| 266537395 | deploy-mmm-supabase-migrations.yml |
| 264629898 | deploy-mmm-vercel.yml |
| 297705749 | deploy-pit-vercel.yml |
| 275121695 | mmm-live-dashboard-diagnosis.yml |

All nine API entries currently say active. The exact Course Creator fixture
workflow's file is absent from current main; retain its API entry in the check
rather than pretending the old deployment surface is current source. The diagnosis
workflow is included because it can deploy Supabase functions before verification.
None of these entries is CodeQL. The PIT build uses the documented integrated
`isms-portal` shell intentionally; this package does not change it.

## Exact proposed operational part of approval A2

After the final gate-only SHA is independently reviewed, request approval to:

1. Establish a named installation window with the repository/provider operators.
   Freeze manual deployment/API/hook/dispatch actions and unrelated main changes.
   Refresh all project/service/workflow identities, live deployment IDs and settings
   in that window, including each Render repository URL and every captured Vercel
   source/build/install/output/framework/Git configuration field. Any drift requires a renewed reviewed baseline, not an override.
2. On only the four named Vercel projects, set the Ignored Build Step to **Don't
   build anything**, represented by `commandForIgnoringBuildStep: "exit 0"`.
   Verify the exact candidate and base contain no `ignoreCommand`/programmatic
   override that would supersede it. Do not alter Git integration permissions,
   project roots, domains, secrets, billing or deployment protection. This is a
   proposed project configuration change requiring approval, not one made here.
3. Set auto-deploy to **Off** on only the three named On Commit Render services;
   leave the fourth already-Off service unchanged. Preserve all deployment IDs,
   root/branch settings and runtime configuration. Do not suspend or redeploy.
4. Disable the nine named deployment workflow entries only. Keep CodeQL, candidate
   tests and governance/security checks enabled. Do not disable Actions globally.
5. Re-read configuration and verify no queued/in-flight deployments or deployment
   jobs remain. If any exist, stop and obtain the particular operational decision;
   do not cancel someone else's work or presume it harmless.
6. Run the offline guard against the final SHA and fresh metadata. Its Git diff
   disables rename detection so both an old app path and a new approved-looking
   destination are checked; no rename may hide an application deletion. Independently
   verify the observations and repository configuration. After later authorised
   installation, verify every production target/live ID remains unchanged.

Vercel's ignored-build control cancels builds; it can still create a cancelled
deployment record and consume an existing deployment quota. It does not revoke
manual/API deployment capability. The operator freeze and queue check are therefore
mandatory, as is separate approval for any hosting/service creation. No billing
configuration changes are included. If zero deployment creation is required,
stop and propose a separately reviewed Git-integration control instead.

## Restoration and failure procedure

Preserve the exact original field presence as well as values. The Vercel ignored
build field was absent on PIT and portal, empty on MMM, and null on ISMS; do not
flatten those into a guessed uniform restore payload. Record a provider-supported
exact restoration method during the window. Do not restore by a guessed API call.

After gate installation, keep deployment interlocks in place until the operator
and owner explicitly approve release/restoration. In particular, Render documents
that re-enabling auto-deploy can deploy the latest linked-branch commit. Current
live SHAs differ from main; restoring On Commit must not silently publish main.
Either retain Off pending a separate app release decision or approve a reviewed
release SHA and deployment procedure. Never use a gate rollback to redeploy an
application or restore compromised credentials.

If any configuration, identity, freshness or production-ID check fails, stop before
merge, retain the holds, and preserve the evidence. This package contains no apply,
cancel, rollback, merge or deployment commands.

## Reproducible checks

`deployment-refresh.py` accepts explicit paths to the existing Node, Vercel CLI
and GitHub CLI, plus a **new** output filename. It calls only GET endpoints and
persists allowlisted metadata, not environment values, credentials or raw API
responses. It refuses replacement of frozen evidence and incomplete workflow
listing. Render observations remain a separate dashboard step.

```text
node --test docs/security/activation/pr2090/deployment-preflight.test.cjs
node docs/security/activation/pr2090/deployment-preflight.cjs --inspect FRESH_OBSERVATIONS_JSON EXACT_HEAD_SHA
```

The guard deliberately rejects today's snapshot because interlocks have not been
applied. Passing synthetic fixtures is only offline consistency, never authenticated
provider proof, merge permission or a live barrier. Before installation, refresh
both providers within 30 minutes, freeze the exact head/base, check queues, and
independently verify every asserted observation. A2 remains unapproved.

## References

- [Vercel ignored builds](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step)
- [Vercel configuration override](https://vercel.com/docs/project-configuration/vercel-json)
- [Render automatic deploys and re-enabling](https://render.com/docs/deploys)
- [GitHub workflow disable/enable API](https://docs.github.com/en/rest/actions/workflows)
