'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const plan=require('./formal-activation-plan.cjs');
const pristine=()=>plan.load();
test('the completed preparation is consistent but does not authorise activation',()=>{
  const bundle=pristine();assert.deepEqual(plan.validate(bundle),[]);assert.equal(bundle.plan.activation_ready,false);
});
const mutations=[
  ['G2 record omitted',b=>delete b.plan.g2_owner_decision_record],
  ['broader exception',b=>b.decision.approved_scope.push('merge')],
  ['design approval recast as merge authority',b=>b.decision.not_authorized=b.decision.not_authorized.filter(x=>x!=='merge')],
  ['live application claim',b=>b.plan.live_writes_authorized=true],
  ['privacy change',b=>b.plan.preserve_visibility='private'],
  ['CodeQL change',b=>b.plan.preserve_codeql=false],
  ['unapproved App marked approved',b=>b.plan.owner_approvals[0].status='approved'],
  ['unimplemented runtime hidden',b=>b.plan.technical_prerequisites.shift()],
  ['publisher given content write',b=>b.publisher.permissions.contents='write'],
  ['missing webhook restriction',b=>delete b.publisher.webhooks_enabled],
  ['missing OAuth restriction',b=>delete b.publisher.oauth_user_authorization],
  ['missing fallback restriction',b=>delete b.publisher.fallback_to_actions_or_user_token],
  ['missing bypass restriction',b=>delete b.publisher.app_is_ruleset_bypass_actor],
  ['missing repository-secret restriction',b=>delete b.publisher.key_storage.private_key_in_repository_secrets],
  ['App granted another repository',b=>b.publisher.selected_repository_ids.push(1)],
  ['fake App installation',b=>b.publisher.app_id=77777777],
  ['formal success during probes',b=>b.publisher.publisher_mode='enforce'],
  ['probe rollout broadened',b=>b.publisher.probe_scope='whole-repository'],
  ['credential fallback',b=>b.publisher.fallback_to_actions_or_user_token=true],
  ['App added as bypass actor',b=>b.publisher.app_is_ruleset_bypass_actor=true],
  ['key in unprotected repository secrets',b=>b.publisher.key_storage.private_key_in_repository_secrets=true],
  ['Actions credential access',b=>b.publisher.key_storage.actions_key_access=true],
  ['unreviewed hosting claim',b=>b.publisher.key_storage.hosting_target='some-host'],
  ['unapproved webhook endpoint',b=>b.publisher.webhook_url='https://some-host.invalid/hook'],
  ['webhook subscription widened',b=>b.publisher.webhook_events.push('issues')],
  ['App Actions write',b=>b.publisher.permissions.actions='write'],
  ['App PR write',b=>b.publisher.permissions.pull_requests='write'],
  ['workflow write token',b=>b.publisher.workflow_token_permissions.contents='write'],
  ['source identity job granted PR write',b=>b.publisher.source_identity_job_permissions['pull-requests']='write'],
  ['OIDC audience provisioned without approval',b=>b.publisher.source_identity_audience='https://unapproved.invalid/github/identity'],
  ['OIDC PR binding omitted',b=>b.publisher.source_identity_audience_binding=b.publisher.source_identity_audience_binding.filter(x=>x!=='pr')],
  ['global target event exception',b=>b.policies.payloads[0].conditions.workflow_path.include=['~ALL']],
  ['target allowed for unrelated workflows',b=>b.policies.payloads[1].rules[0].parameters.allowed_events.push('pull_request_target')],
  ['CodeQL PR event blocked',b=>b.policies.payloads[1].rules[0].parameters.allowed_events=b.policies.payloads[1].rules[0].parameters.allowed_events.filter(x=>x!=='pull_request')],
  ['policy gap',b=>b.policies.payloads[1].conditions.workflow_path.exclude.push('.github/workflows/other.yml')],
  ['allow before deny',b=>b.policies.apply_order.reverse()],
  ['events before source binding',b=>{const a=b.plan.phases.indexOf('bind-required-source-while-probe'),z=b.plan.phases.indexOf('apply-formal-policy');[b.plan.phases[a],b.plan.phases[z]]=[b.plan.phases[z],b.plan.phases[a]];}],
  ['App provisioned before source review',b=>{const a=b.plan.phases.indexOf('implement-and-review-authority'),z=b.plan.phases.indexOf('provision-reviewed-publisher');[b.plan.phases[a],b.plan.phases[z]]=[b.plan.phases[z],b.plan.phases[a]];}],
  ['evidence-policy approval omitted',b=>b.plan.owner_approvals=b.plan.owner_approvals.filter(x=>x.id!=='G1')],
  ['rollback weakens publisher source',b=>b.plan.rollback.restore_actions_source_id=true],
  ['cancellation test omitted',b=>b.plan.negative_proofs=b.plan.negative_proofs.filter(x=>x!=='cancelled-rerun-after-success')],
  ['baseline altered',b=>b.baseline.ruleset_payload.enforcement='disabled'],
  ['platform-dependent source hashes',b=>b.baseline.source_hash_convention.bytes='working-tree'],
];
for(const [name,mutate] of mutations)test(`preparation rejects ${name}`,()=>{const bundle=pristine();mutate(bundle);assert.ok(plan.validate(bundle).length);});
test('a ruleset preview changes only the four existing source App IDs',()=>{
  const bundle=pristine();const before=structuredClone(bundle.baseline.ruleset_payload);const candidate=plan.renderRuleset(bundle,77777777);
  assert.ok(plan.verifyDelta(bundle,candidate,77777777));assert.deepEqual(bundle.baseline.ruleset_payload,before);
  for(const rule of candidate.rules)if(rule.type!=='required_status_checks')assert.deepEqual(rule,before.rules.find(x=>x.type===rule.type));
  assert.deepEqual(candidate.bypass_actors,before.bypass_actors);
});
for(const appId of [null,0,-1,15368,'77777777',NaN])test(`ruleset preview rejects unresolved or generic publisher ${String(appId)}`,()=>assert.throws(()=>plan.renderRuleset(pristine(),appId)));
for(const actor of pristine().baseline.ruleset_payload.bypass_actors.filter(x=>x.actor_type==='Integration'))test(`ruleset preview rejects existing bypass App ${actor.actor_id}`,()=>assert.throws(()=>plan.renderRuleset(pristine(),actor.actor_id)));
for(const type of ['code_scanning','code_quality'])test(`delta validation rejects a ${type} change`,()=>{
  const bundle=pristine(),candidate=plan.renderRuleset(bundle,77777777);candidate.rules=candidate.rules.filter(x=>x.type!==type);assert.equal(plan.verifyDelta(bundle,candidate,77777777),false);
});
test('delta validation rejects changing merge strictness or bypass actors',()=>{
  const bundle=pristine(),candidate=plan.renderRuleset(bundle,77777777);candidate.rules.find(x=>x.type==='required_status_checks').parameters.strict_required_status_checks_policy=false;
  assert.equal(plan.verifyDelta(bundle,candidate,77777777),false);candidate.bypass_actors=[];assert.equal(plan.verifyDelta(bundle,candidate,77777777),false);
});
test('offline CLI reports blocked activation and cannot apply a plan',()=>{
  const script=path.join(__dirname,'formal-activation-plan.cjs');const result=spawnSync(process.execPath,[script],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).activation_ready,false);
  const apply=spawnSync(process.execPath,[script,'--apply'],{encoding:'utf8'});assert.notEqual(apply.status,0);
});
