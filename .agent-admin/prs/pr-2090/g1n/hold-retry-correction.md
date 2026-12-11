# Durable hold retry correction

Independent SOURCE02 reproduced a finite lifecycle defect on the corrected V2
source: admit B successfully, observe199 actual GitHub-outage reconciliations,
then restore the API. The journal holds200 rows; hold() pushes201 and throws
before invalidation, leaving the required B check successful although held=true
is already durable and GitHub is now reachable. This is not an unseen outage.
Raw first failures and a passing ordinary-rejection control are preserved in
g1n-source-review-20261210. Interim report SHA256
f5ba02b89e11d37ffbbf76b78d8d7f78b24884ecbc36c22d8eeb03470f1eef56.

Finite correction under the existing lifecycle contract: repeated already-latched
polls must not append unbounded duplicate hold history. Preserve original admission
and hold evidence, without truncation, reset, timestamp renewal or resurrection.
A valid at-capacity existing held journal must still retry owned-check invalidation
when GitHub is reachable; history growth cannot throw before that safety action.
Keep the durable held state and exact uncertain-write reporting. Do not create a
new cohort/check or treat a retry as permission to resume success.

QA first adds a meaningful repeated-outage/at-capacity/reachable-invalidation
regression, preserving all120 existing assertions and prior failures. The existing
native integration-builder alone corrects formal-g1n-runtime.cjs and the factual
implementation doc; core/guard/host/router/workflows/selector remain frozen. No
feature test edits. Record unique raw RED/GREEN, exact hashes and independent
source/integration delta reviews. All source-only/public/billing/CodeQL/A1a/no
merge/no activation constraints remain unchanged; no new live authority is added.

Pre-production QA is frozen: formal-g1n-hold-retry.test.cjs SHA256
c67cf3abf295a1e6e7ff6d45fc219024388e7d0be83c74d43b09a55afad8cc4f,
two genuine failures on unchanged runtime3175d9b8. One exercises199 actual outage
polls; the other preserves/reopens an actual200-row journal. Raw RED log SHA256
ff6d7a4173ed90e0d62af838232eea6a16bc3a7656423965b44cb800544c464a.
QA report SHA256 ae791cce61917f8be5cfe3f748f3302fe39d1f4577aae0668d28a67d90c508f7.
Syntax/ESLint pass; all prior120 assertions are unchanged. Native builder is now
appointed for this finite correction only; cadence/quota assessment is separate.
