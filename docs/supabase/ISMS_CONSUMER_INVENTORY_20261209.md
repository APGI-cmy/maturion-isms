# ISMS credential consumer inventory — 9 December 2026

Status: **metadata inventory complete for the audited provider scope; live credential migration and PIT callback commissioning remain held**. Producer inventory for draft PR2089, not formal IAA acceptance or deployment authority.

The accompanying [sanitized inventory](ISMS_CONSUMER_INVENTORY_20261209.json) records project/environment names, configuration references, 44 function entries, literal source references, GitHub secret-name consumers and live schema column metadata. It contains no credential values or secret digests. Configured names do not prove observed runtime key use.

## Scope and completeness evidence

| Provider | Current read-only coverage | Limit |
| --- | --- | --- |
| Vercel | All 18 projects in team `team_KOQzed54bA9hTgta0YarblZq`; terminal pagination has `next: null`. Environment-name metadata checked for every project. Four projects link directly to `APGI-cmy/maturion-isms`. | One accessible team, not proof about other accounts. Non-ISMS project variable names do not establish which Supabase project/key they use. |
| Vercel ISMS environments | All 276 records across the four linked projects, including branch overrides, Production/Preview/Development target metadata and custom-environment lists. All responses positively contain expected arrays; no hidden production records. | No value decryption, built-client inspection or observed runtime use. |
| Vercel shared variables | Team shared-variable list positively returned zero records with terminal pagination. Integration `configurationId` references are separately retained. | A marketplace integration reference is not a shared environment variable. |
| Render | Current `GitHub MCP` workspace `tea-d6i40e4r85hc739rf2vg`: one ISMS project/Production environment with three services, one ungrouped ISMS service, plus two Training-repository services. Workspace explicitly reports no environment groups. | No PIT backend/callback sender was observed; no claim of absence across inaccessible accounts. |
| GitHub | ISMS repository: all 46 repository secret names, repository variable metadata and all 17 deployment environments. All 17 environment-specific secret/variable lists positively returned zero. Returned totals agree with collected lists. | Secret names and literal workflow references do not prove credentials remain valid or are used at runtime; dynamically selected consumption is not established. |
| Supabase | Fresh Management API metadata for all 44 active functions and configured secret names in project `ujucvyyspfxlxlfdamda`. Function versions match the 8 December source-parity snapshot. | No function invocation or application-row query; no live source deployment or credential replacement. |
| Live schema | Read-only `information_schema.columns` query for nine named PIT/assessment/framework/evidence/audit tables. | Column existence/type metadata only; no rows, RLS acceptance, trigger behavior or successful callback writes established. |

Vercel connector output truncated the larger environment lists. The already authenticated Vercel CLI supplied complete metadata with `decrypt=false`; no environment values were exported. Render's existing GitHub sign-in completed without a new permission grant. No provider settings changed.

## Vercel consumers

| Project | Repository/build target | Environment records | Implication |
| --- | --- | --- | --- |
| `maturion-isms-mmm` | ISMS `main`; `pnpm build`, output `dist` | 140 | Carries production and preview Supabase/AIMC/PIT variable names and branch-specific Supabase integration overrides. |
| `maturion-pit` | ISMS `main`; `pnpm --filter isms-portal build`, output `apps/isms-portal/dist` | 136 | Still builds the ISMS portal. It is not evidence of a commissioned PIT callback backend. |
| `maturion-isms` | ISMS `main`; no explicit build/output override | 0 | Empty variable list positively verified; build/default behavior still needs release validation. |
| `maturion-isms-portal` | ISMS `main`; `pnpm --filter isms-portal build`, output `apps/isms-portal/dist` | 0 | Empty variable list positively verified; not proof about credentials baked into an earlier deployment. |

The two populated projects have Production and Preview records; neither has Development records. All four custom-environment lists are empty. The seven observed preview override branches are:

- `codex/isms-credential-scanner-20261204`
- `fix/issue-1990-migration-baseline-reconciliation`
- `qa/pr-1973-private-helper-rls-20260729`
- `qa/pr-1992-audit-model-replay-20260805`
- `qa/pr-1992-baseline-replay-20260729`
- `qa/pr-1992-final-parity-replay-20260805`
- `replay/issue-1990-final-policy-parity-f1d93d7`

Records carrying integration configuration `icfg_0W6lGORQIG6BfotkUgDk6aNN` include branch-specific database URLs/password names and Supabase JWT/anon/service/modern key names. They are consumers to reconcile during rotation even though none was decrypted. Production-only changes would not cover these preview overrides.

The remaining 14 projects were also checked for environment names. The JSON lists their source links and potential boundary variable names, including standalone `mat_frontend` and unlinked `mmm`/`isms-portal` projects. These are candidate consumers to reconcile by nonsecret destination/configuration and canary evidence; their names alone cannot prove use of the ISMS Supabase project. No other inspected Vercel project establishes a PIT return sender.

## Render consumers

All four ISMS services use `APGI-cmy/maturion-isms`, branch `main`, root `apps/mat-ai-gateway`. All have PR previews Off. A merge to main can trigger the three services with Auto-Deploy On Commit.

| Service | Service ID | Auto-Deploy | Relevant configured names |
| --- | --- | --- | --- |
| `maturion-mat-ai-gateway-staging` | `srv-d6ijosea2pns7396gkg0` | Off | `AIMC_SERVICE_TOKEN`, `PIT_SERVICE_TOKEN`, `MCP_TOKEN`, `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_URL`, `SUPABASE_URL` |
| `maturion-isms` | `srv-d6i47fk50q8c73aug28g` | On Commit | `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_URL`, `SUPABASE_URL` |
| `uvicorn main:app --host 0.0.0.0 --port $PORT` | `srv-d8e28mh9rddc73efl38g` | On Commit | `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_URL`, `SUPABASE_URL` |
| `maturion-kuc-staging` | `srv-d8e279kp3tds73844kjg` | On Commit | `AIMC_SERVICE_TOKEN`, `PIT_SERVICE_TOKEN`, `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_URL`, `SUPABASE_URL` |

The two other workspace services are `apgi-v2-security-log-archive` and `apgi-v2-security-observer`, both linked to separate `APGI-cmy/Training` branches. No environment groups exist in this workspace. Service names containing “staging” do not change the fact that the three grouped ISMS services sit in the Render project's Production environment.

## Source-to-destination boundaries

| Source | Destination | Authentication/configuration to reconcile |
| --- | --- | --- |
| Browser MMM/portal builds | Supabase Auth and public database/Edge endpoints | Public/anon/publishable key names and user access tokens; rebuild every affected client after migration. Never move server keys into a browser. |
| 44 Supabase Edge entrypoints | Supabase database/storage/auth SDK | Candidate shared selector chooses `SUPABASE_SECRET_KEYS[APGI_SUPABASE_SECRET_KEY_NAME or default]`; legacy `SUPABASE_SERVICE_ROLE_KEY` is used only when the dictionary is absent. This source candidate is not evidence of deployed modern-key use. |
| MMM AI boundary | AIMC/gateway | `AIMC_SERVICE_TOKEN` and service URL names; reconcile both receiver and caller stores, including Render and Vercel scopes. |
| `mmm-pit-export-send` | PIT import endpoint | Outbound `PIT_BASE_URL` plus `PIT_SERVICE_TOKEN`, Bearer authentication and HMAC export handshake. `PIT_BASE_URL` is absent from the current Supabase secret-name list. A configured token name alone does not establish the endpoint. |
| Intended PIT backend | `mmm-pit-evidence-return` | New candidate requires fresh `PIT_RETURN_SERVICE_TOKEN` and server-scoped `PIT_RETURN_ORGANISATION_ID`. Both names are absent from current Supabase secret metadata, and no actual sender was identified. No outbound token/legacy key fallback is commissioned. |
| GitHub deployment/test workflows | Supabase, Render, Vercel and preview authentication | JSON maps configured secret names to literal workflow references, including `SUPABASE_ACCESS_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`, Render API/service identifiers and project-specific Vercel tokens/IDs. Values and effective token permissions were not inspected. |
| Cross-repository workflows | ISMS GitHub repository | Bounded indexed search found governance intake/close-loop references in `maturion-foreman-governance`; these are repository-access consumers, not evidence of database-key use. Private-repository access must be verified separately before cutover. |

The 44 function entries in the JSON separately record gateway mode, explicit environment names, candidate key selector, authentication markers and literal reference paths. Markers are navigation aids, not proof of authentication correctness. Fresh gateway metadata remains **37 enabled / 7 disabled**. The seven disabled functions are `invoke-ai-parse-criteria`, `mmm-assessment-free-respond`, `mmm-assessment-free-result`, `mmm-commissioning-check`, `mmm-health`, `mmm-invitation-accept`, and `mmm-pit-evidence-return`.

## Confirmed schema and commissioning holds

The fresh live schema confirms that assessment → organisation/framework and criterion → maturity-process-step → domain → framework binding columns exist. It also confirms a pre-existing callback write mismatch:

- `mmm_evidence` lacks the callback's `content`, `organisation_id`, `source`, `pit_export_id`, `pit_task_id` and `returned_at` columns.
- `mmm_score_proposals` lacks the callback's `evidence_id`, `confidence`, `rationale`, `status` and `evaluated_at` columns.
- `mmm_audit_logs` lacks the callback's `actor_type`, `organisation_id` and `metadata` columns.

Authentication hardening therefore does not establish a working live PIT evidence-return journey. Preserve the existing schema; resolve the schema/write contract through a separately reviewed repository change and isolated canary. Do not invent a migration or apply one as part of this inventory.

Before credential retirement or privacy cutover, the remaining operational evidence is: identify/commission the actual PIT sender and endpoint, configure its fresh inbound scope, resolve the confirmed write contract, exercise valid/invalid callers in an isolated tenant, prove new-key use across the listed environments and built clients, then verify old exposed credentials fail. Unknown external consumers remain an explicit hold, not an empty inventory entry.

## Reproduction and preserved boundaries

External evidence and reproducible read-only helpers are under `C:\Users\Johan\Codex-Work\ISMS-Free-Checks-20261203\pit-gates-20261209`: `collect_consumers.py`, `complete_inventory_metadata.py`, `collect_pit_schema_metadata.py`, `package_consumer_inventory.py`, `consumer-metadata-current.json`, `render-browser-metadata.json`, and `pit-live-schema-metadata.json`. Render metadata was read from the visible dashboard with values concealed; provider API responses are reduced to allowlisted metadata before persistence. Terminal pagination and positive response-shape flags are retained.

After independent inventory review, the external reproduction helpers were hardened; the frozen JSON and provider evidence were not rewritten. `collect_consumers.py` now includes the full Vercel/GitHub/function/secret-name collection itself, and `complete_inventory_metadata.py` is a compatibility entrypoint to that same collector. `inventory_validation.py` requires positive arrays, valid record identities, matching totals, terminal pagination when present/required, and zero hidden production records. A missing array or API error cannot become an empty successful list. The bounded collector rejects an unconsumed next page or incomplete total rather than claiming complete coverage. Supabase secret responses are filtered to names inside the collector; values/digests are never selected. `test_inventory_collectors.py` supplies offline failure fixtures and rechecks the stored positive record counts without new provider reads.

Collectors and the report packager default to new timestamped files and use exclusive creation; an existing `--output` is rejected. Schema collection is an explicit command with no import-time request. To reproduce, run `collect_consumers.py`, optionally `collect_pit_schema_metadata.py`, then pass their new files as `package_consumer_inventory.py --input <new-metadata.json> --schema-input <new-schema.json> --render-input <reviewed-render-metadata.json>`. Render still requires a fresh visible-dashboard metadata review; old evidence must not be relabelled current by rerunning the packager.

No credential values were decrypted, revealed, printed, compared or committed. The existing authorised Supabase CLI management credential was used only in process memory for metadata requests. The SQL request was a read-only `SELECT` from `information_schema`, never application rows or a direct database connection. No key creation/retirement, function deployment, gateway verification switch, main merge, provider configuration change, billing change, CodeQL change or repository privacy change occurred. Independent review of this inventory is separate from producer collection.
