'use strict';
// Offline review tooling only. No HTTP client, credential access or mutation API.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const DIRECTORY=path.resolve(__dirname,'../../docs/security/activation/pr2090');
const WORKFLOWS=['.github/workflows/merge-gate-interface.yml','.github/workflows/agent-contract-audit.yml','.github/workflows/agent-contract-format-gate.yml'];
const CONTEXTS=['merge-gate/verdict','governance/alignment','stop-and-fix/enforcement','agent-contract/authority-check'];
const ORDINARY_EVENTS='branch_protection_rule check_run check_suite create delete deployment deployment_status discussion discussion_comment fork gollum image_version issue_comment issues label merge_group milestone page_build project project_card project_column public pull_request pull_request_review pull_request_review_comment push registry_package release repository_dispatch schedule status watch workflow_call workflow_dispatch workflow_run'.split(' ');
function canonical(value){
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value!==null&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
  return JSON.stringify(value);
}
function equal(a,b){return canonical(a)===canonical(b);}
function hash(value){return createHash('sha256').update(canonical(value)).digest('hex');}
function load(directory=DIRECTORY){
  const read=name=>JSON.parse(fs.readFileSync(path.join(directory,name),'utf8'));
  return {decision:read('owner-design-decision.json'),baseline:read('baseline.json'),policies:read('event-policy-drafts.json'),publisher:read('publisher-profile.json'),plan:read('activation-plan.json')};
}
function validate(bundle){
  const {decision,baseline,policies,publisher,plan}=bundle;const errors=[];
  const requireValue=(ok,message)=>{if(!ok)errors.push(message);};
  requireValue(plan.repository==='APGI-cmy/maturion-isms'&&plan.pr===2090,'Wrong repository or PR');
  requireValue(plan.state==='prepared-not-activated'&&plan.draft_only===true&&plan.activation_ready===false&&plan.live_writes_authorized===false,'Preparation must not grant live authority');
  requireValue(plan.preserve_visibility==='public'&&plan.preserve_billing===true&&plan.preserve_codeql===true,'Visibility, billing and CodeQL must be preserved');
  requireValue(equal(plan.required_contexts,CONTEXTS)&&plan.current_source_app_id===15368&&plan.proposed_source_app_id===null,'Existing contexts must be retained with unresolved publisher identity');
  requireValue(equal(decision.approved_scope,['protected-base design exception'])&&equal(decision.workflow_paths,WORKFLOWS),'Design exception exceeds the approved scope');
  requireValue(decision.formal_assurance_token===false&&['merge','live-policy-application','App-registration-or-access-grant','key-creation-or-retirement','production-deployment','privacy-change','billing-change','CodeQL-change','historical-chronology-waiver'].every(x=>decision.not_authorized.includes(x)),'Design approval cannot become release, access or retrospective approval');
  requireValue(plan.owner_approvals.length===4&&equal(plan.owner_approvals.map(x=>x.id),['A1','A2','A3','A4'])&&plan.owner_approvals.every(x=>x.status==='not-approved'),'Live approvals must remain pending in this preparation');
  requireValue(equal(plan.technical_prerequisites.map(x=>x.id),['E1','E2','E3','E4'])&&plan.technical_prerequisites.every(x=>x.status==='open'),'Unimplemented runtime, deployment and evidence prerequisites must remain visible');
  requireValue(baseline.visibility==='public'&&baseline.repository_id===1108482416&&baseline.owner_type==='User','Unexpected baseline repository identity');
  requireValue(equal(baseline.source_hash_convention,{algorithm:'sha256',bytes:'exact-git-blob',gate_commit:baseline.reviewed_gate_head,codeql_commit:baseline.main_sha}),'Source hashes must use the recorded exact Git blobs, not platform working-tree bytes');
  requireValue(hash(baseline.ruleset_payload)===baseline.ruleset_payload_sha256,'Ruleset baseline hash mismatch');
  const required=baseline.ruleset_payload.rules.filter(x=>x.type==='required_status_checks');
  requireValue(required.length===1&&equal(required[0]?.parameters.required_status_checks,CONTEXTS.map(context=>({context,integration_id:15368})))&&required[0]?.parameters.strict_required_status_checks_policy===true,'Unexpected required-check baseline');
  requireValue(equal(publisher.permissions,{checks:'write'})&&publisher.automatic_permission==='metadata:read','Publisher must be checks-only, with automatic metadata read');
  requireValue(equal(publisher.selected_repository_ids,[1108482416])&&publisher.public===false&&publisher.webhooks_enabled===false&&publisher.oauth_user_authorization===false,'App access must remain single-repository without webhooks/OAuth');
  requireValue(publisher.app_id===null&&publisher.installation_id===null&&publisher.status==='registration-settings-proposal-not-created'&&publisher.publisher_implementation==='not-yet-implemented','Unprovisioned publisher must not be presented as installed');
  requireValue(publisher.publisher_mode==='probe'&&publisher.probe_check_prefix==='formal-gate-probe/'&&publisher.fallback_to_actions_or_user_token===false&&publisher.app_is_ruleset_bypass_actor===false,'Probe mode must never confer formal success or use a fallback publisher');
  requireValue(publisher.key_storage.environment==='isms-formal-gate-publisher'&&publisher.key_storage.private_key_in_repository_secrets===false&&publisher.key_storage.initial_owner_review_required===true,'Key storage must be protected and initially owner-reviewed');
  requireValue(equal(publisher.key_storage.deployment_branch_policy,{protected_branches:false,custom_branch_policies:true})&&equal(publisher.key_storage.deployment_branch_rules,[{name:'main',type:'branch'}]),'Publisher secret access must be restricted to the main branch, not matching tags or PR refs');
  requireValue(equal(publisher.workflow_token_permissions,{contents:'read','pull-requests':'read',actions:'read'}),'Workflow token must remain read-only');
  requireValue(policies.status==='review-only-not-applied'&&policies.method==='POST'&&policies.endpoint==='/repos/APGI-cmy/maturion-isms/actions/policies'&&equal(policies.apply_order,[1,0]),'Policies must remain scoped review drafts, deny-other first');
  const [formal,other]=policies.payloads;
  requireValue(policies.payloads.length===2&&equal(formal?.conditions,{workflow_path:{include:WORKFLOWS,exclude:[]}}),'Formal event allowance must name exactly the three approved workflows');
  requireValue(equal(other?.conditions,{workflow_path:{include:['~ALL'],exclude:WORKFLOWS}}),'Other workflow coverage must be the exact complement');
  requireValue(formal?.enforcement==='active'&&other?.enforcement==='active'&&formal.rules.length===1&&other.rules.length===1,'Unexpected policy rule or enforcement');
  requireValue(formal?.rules[0].type==='restrict_action_events'&&equal(formal.rules[0].parameters,{allowed_events:['pull_request_target','workflow_dispatch']}),'Formal workflow event set widened');
  requireValue(other?.rules[0].type==='restrict_action_events'&&equal(other.rules[0].parameters,{allowed_events:ORDINARY_EVENTS}),'Unrelated workflow events changed or target event allowed');
  const phases=plan.phases;
  requireValue(equal(phases,['approve-publisher','implement-and-review-authority','provision-reviewed-publisher','control-deployments','approved-bootstrap-install','bind-required-source-while-probe','apply-deny-other-policy','apply-formal-policy','hosted-adversarial-proof','owner-promote-enforce']),'Activation order must review source before provisioning, and bind source while blocked before event allowance and final promotion');
  requireValue(equal(plan.rollback,{retain_app_bound_requirements:true,restore_actions_source_id:false,keep_merges_blocked:true,deny_target_before_source_revert:true,never_restore_compromised_keys:true}),'Rollback must fail closed');
  requireValue(['wrong-app-same-name','head-workflow-replacement','head-or-base-race','missing-failed-skipped-review','cancelled-rerun-after-success','forged-or-stale-evidence','untrusted-key-access','probe-never-required-success','unrelated-target-event-stays-blocked','codeql-and-ruleset-unrelated-fields-unchanged','read-only-no-application-side-effects'].every(x=>plan.negative_proofs.includes(x)),'Mandatory adversarial proof is missing');
  return errors;
}
function payloadFrom(baseline){return structuredClone(baseline.ruleset_payload);}
function renderRuleset(bundle,appId){
  const errors=validate(bundle);if(errors.length)throw new Error('Invalid preparation: '+errors.join('; '));
  if(!Number.isSafeInteger(appId)||appId<=0||appId===15368)throw new Error('A verified distinct App ID is required; no Actions fallback');
  if(bundle.baseline.ruleset_payload.bypass_actors.some(actor=>actor.actor_type==='Integration'&&actor.actor_id===appId))throw new Error('The publisher App must not be an existing ruleset bypass actor');
  const candidate=payloadFrom(bundle.baseline);
  const rule=candidate.rules.find(x=>x.type==='required_status_checks');
  for(const check of rule.parameters.required_status_checks)check.integration_id=appId;
  return candidate;
}
function verifyDelta(bundle,candidate,appId){return equal(renderRuleset(bundle,appId),candidate);}
if(require.main===module){
  try{
    const bundle=load();const errors=validate(bundle);if(errors.length)throw new Error(errors.join('; '));
    if(process.argv[2]==='--preview-ruleset'){
      const appId=Number(process.argv[3]);console.log(JSON.stringify({review_only:true,applied:false,ruleset_id:bundle.baseline.ruleset_id,candidate:renderRuleset(bundle,appId)},null,2));
    }else if(process.argv.length===2){
      console.log(JSON.stringify({plan_consistent:true,activation_ready:false,live_authority:false,pending_approvals:bundle.plan.owner_approvals.map(x=>x.id),open_engineering:bundle.plan.technical_prerequisites.map(x=>x.id)}));
    }else throw new Error('Supported modes: offline validation, or --preview-ruleset VERIFIED_APP_ID');
  }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={load,validate,renderRuleset,verifyDelta,canonical,hash,CONTEXTS,WORKFLOWS};
