# G1-R native digest serialization clarification

Date: 10 December 2026. Root accepted this finite serialization narrowing while
QA was designing the default HTTP fixture, before production implementation.
It supplements the frozen wire's already specified security-state contents and
does not change schema fields, authority or the closed-only boundary.

NativeDigest is SHA256 of the canonical JSON of this exact normalized map:

```text
{
  repo: {id, ownerId, visibility, defaultBranch, allowAutoMerge},
  main: sourceSha,
  pr: {number, head, base, creatorId, autoMerge},
  commits: [{sha, authorId, committerId}],
  rulesets: [{id, payload}],
  effective: [{rulesetId, rule}]
}
```

Commit rows preserve the actual complete GitHub PR-commit API order. Ruleset rows
sort numerically by ruleset ID. Effective rows sort numerically by rulesetId then
lexically by canonical rule JSON; all rows remain, including the same rule from
different rulesets. Writable-payload arrays retain exact frozen template order.
Repo/pr maps have exactly the keys shown, with validated public/false/null values.
Authentication, provider observation timestamps and elapsed-time bounds are
verified and retained separately; transport time is not part of NativeDigest.

Validate actual repository/owner/type/public/default/main/auto-merge identity,
open/unmerged exact PR and actor provenance, complete commit enumeration, exact
writable payloads and effective rule identity before normalization. Unknown,
incomplete, changed or unauthorized state refuses independently of its digest.
Normalization cannot strip bypass actors, rule parameters, actor identity,
commit/head/base or custody semantics.

The QA fixture computes this map and its hash independently from the finite
contract; it does not import a production normalization helper. All output
authority remains false and native rejection/outage remains an unconditional
release block. Whole-PR historical delegation chronology is not altered.

Source-integrity clarification: `buildSha256` covers exactly the two new production
module bytes as specified in the wire. It is a partial source fingerprint, not
proof of the full loaded dependency/runtime/deployment image. Genuine full-image
integrity, provider durable ledger and credential custody remain external
enrollment/hosted-proof holds. No runtime-complete claim may be returned.
