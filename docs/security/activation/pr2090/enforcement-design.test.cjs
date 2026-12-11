'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const design=require('./enforcement-design.cjs');
const oldPlan=require('../../../../.github/scripts/formal-activation-plan.cjs');
const HEAD='a'.repeat(40),BASE='b'.repeat(40),T=Date.parse('2026-12-10T10:00:00Z');
function fixture(){return {now:T,pr:{number:2100,headSha:HEAD,baseSha:BASE,authorId:100,lastPusherId:100,unattributedAutomation:false},certificate:{repositoryId:1108482416,prNumber:2100,headSha:HEAD,baseSha:BASE,epoch:BASE,appId:77777777,admittedAt:T-60000,reviewSubmittedAt:T-120000,evidenceExpiresAt:T+3600000,assessmentSucceeded:true,sourceVerified:true,iaaId:200,producerIds:[100]},native:{state:'APPROVED',aggregateDecision:'APPROVED',codeownerId:200,reviewHeadSha:HEAD,eligible:true,codeownersValid:true,hasBlockingReviews:false,approvalCount:1},controls:{epoch:BASE,appId:77777777,overlayHasNoBypass:true,fourAppChecksRequired:true,baselinePreserved:true,nativeCustody:'owner-pr-window',allowAutoMerge:false,pendingAutoMergeIntents:false,knownCounterevidence:false,identityOrPolicyDrift:false,freshAuthenticatedBrief:true,currentCodeqlPass:true,unresolvedDiagnosticOutcomes:false,controlPlaneInventoryVerified:true,unattendedOwnerCredentialPathsDisabled:true},operator:{id:253484265,manual:true,exactHeadConditionalMerge:true,noConcurrentOwnerOperations:true}};}
test('approved implementation design is consistent but never grants activation',()=>{const d=design.read();assert.deepEqual(design.validate(d),[]);assert.equal(d.activation_ready,false);assert.equal(d.strict_original_contract.satisfied_by_this_design,false);});
for(const [name,mutate] of [
  ['implementation approval recast as activation',d=>d.g2_decision.status='approved-for-activation'],
  ['live activation',d=>d.live_authority=true],
  ['privacy change',d=>d.preserve.visibility='private'],
  ['billing change',d=>d.preserve.billing=false],
  ['CodeQL change',d=>d.preserve.codeql_settings=false],
  ['pretend old guarantee met',d=>d.strict_original_contract.satisfied_by_this_design=true],
  ['unimplemented continuous expiry',d=>d.contract.wall_clock_expiry_after_admission=true],
  ['fake instant cancellation',d=>d.contract.zero_delay_unobserved_failure_guarantee=true],
  ['App merging',d=>d.contract.app_can_merge=true],
  ['overlay bypass',d=>d.native_controls.authoritative_overlay_bypass_actors.push({actor_id:5})],
  ['auto-merge',d=>d.contract.auto_merge_allowed=true],
  ['multiple implicit IAAs',d=>d.contract.single_designated_release_iaa=false],
  ['fabricated identity',d=>d.selected_identity.iaa_user_id=200],
  ['mandatory hosted proof removed',d=>d.required_hosted_proofs=[]],
  ['owner-token isolation assumed',d=>d.current_observation.control_plane_credential_authority_inventory='complete'],
  ['hold omitted',d=>d.contract.policy_or_identity_change_requires_native_hold_first=false],
])test('proposal rejects '+name,()=>{const d=design.read();mutate(d);assert.ok(design.validate(d).length);});
test('rendered native overlay requires both App checks and native approval without bypass',()=>{
  const p=design.preview({appId:77777777,iaaId:200,iaaLogin:'example-iaa'});
  assert.equal(p.applied,false);assert.equal(p.identities_verified,false);assert.equal(p.live_authority,false);
  assert.deepEqual(p.authoritative_overlay.bypass_actors,[]);
  assert.deepEqual(p.authoritative_overlay.conditions.ref_name,{include:['refs/heads/main'],exclude:[]});
  const rules=p.authoritative_overlay.rules,review=rules.find(r=>r.type==='pull_request').parameters,checks=rules.find(r=>r.type==='required_status_checks').parameters;
  assert.equal(review.require_code_owner_review,true);assert.equal(review.required_approving_review_count,1);assert.equal(review.require_last_push_approval,true);
  assert.deepEqual(review.dismissal_restriction,{enabled:true,allowed_actors:[{id:253484265,type:'User'}]});
  assert.deepEqual(checks.required_status_checks,oldPlan.CONTEXTS.map(context=>({context,integration_id:77777777})));
  assert.equal(checks.strict_required_status_checks_policy,true);assert.equal(checks.do_not_enforce_on_create,false);
  for(const type of ['creation','deletion','non_fast_forward'])assert.ok(rules.some(r=>r.type===type));
  assert.match(p.codeowners_proposal,/\n\* @example-iaa\n/);assert.match(p.codeowners_proposal,/\n\/\.github\/CODEOWNERS @example-iaa\n/);
});
test('custody is closed by default and the only proposed window is owner-role PR-only',()=>{
  const p=design.preview({appId:77777777,iaaId:200,iaaLogin:'example-iaa'});
  assert.deepEqual(p.custody_held.bypass_actors,[]);assert.deepEqual(p.custody_owner_window.bypass_actors,[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'pull_request'}]);
  assert.deepEqual(p.custody_owner_window.rules,[{type:'update',parameters:{update_allows_fetch_and_merge:false}}]);
  assert.deepEqual(p.repository_settings_proposal,{allow_auto_merge:false});
});
test('baseline delta preserves CodeQL, code quality, existing bypass actors and all unrelated fields',()=>{
  const bundle=oldPlan.load(),p=design.preview({appId:77777777,iaaId:200,iaaLogin:'example-iaa'});
  assert.equal(oldPlan.verifyDelta(bundle,p.baseline_candidate,77777777),true);
  for(const type of ['code_scanning','code_quality'])assert.deepEqual(p.baseline_candidate.rules.find(r=>r.type===type),bundle.baseline.ruleset_payload.rules.find(r=>r.type===type));
});
for(const id of [15368,8329,14658,946600,1143301,1144995,0,-1,NaN])test('preview rejects invalid/bypass App '+id,()=>assert.throws(()=>design.preview({appId:id,iaaId:200,iaaLogin:'example-iaa'})));
for(const login of ['APGI-cmy','bad\n* @attacker','@attacker','../owner','a/b',''])test('preview rejects unsafe/unapproved owner login '+JSON.stringify(login),()=>assert.throws(()=>design.preview({appId:77777777,iaaId:200,iaaLogin:login})));
test('hypothetical valid supervised state never becomes authenticated merge authority',()=>{const r=design.modelRelease(fixture());assert.equal(r.model_allows_supervised_release,true);assert.equal(r.live_authority,false);assert.equal(r.release_authorized,false);assert.equal(r.assumptions_not_hosted_proof,true);});
for(const [name,mutate] of [
  ['native dismissal while App is offline',s=>s.native.state='DISMISSED'],
  ['native request changes while old App success persists',s=>s.native.state='CHANGES_REQUESTED'],
  ['another write reviewer requests changes',s=>s.native.hasBlockingReviews=true],
  ['aggregate native decision is not approved',s=>s.native.aggregateDecision='CHANGES_REQUESTED'],
  ['both IAA IDs missing',s=>{delete s.certificate.iaaId;delete s.native.codeownerId;}],
  ['unattributed automation lacks extra approval',s=>s.pr.unattributedAutomation=true],
  ['no designated owner assignment',s=>s.native.codeownersValid=false],
  ['IAA loses write eligibility',s=>s.native.eligible=false],
  ['wrong reviewer counts generic native approval',s=>s.native.codeownerId=300],
  ['PR creator is IAA',s=>s.pr.authorId=200],
  ['IAA is last pusher',s=>s.pr.lastPusherId=200],
  ['IAA known coauthor',s=>s.certificate.producerIds.push(200)],
  ['same head in another PR',s=>s.pr.number++],
  ['new head with same tree',s=>s.pr.headSha='c'.repeat(40)],
  ['base advance already ancestor of head',s=>s.pr.baseSha='c'.repeat(40)],
  ['policy epoch changes',s=>s.controls.epoch='new-epoch'],
  ['historical base alias substituted for exact epoch',s=>{s.controls.epoch='historical';s.certificate.epoch='historical';}],
  ['malformed head on both sides',s=>{s.pr.headSha='not-a-sha';s.certificate.headSha='not-a-sha';s.native.reviewHeadSha='not-a-sha';}],
  ['invalid infinite evidence expiry',s=>s.certificate.evidenceExpiresAt=Infinity],
  ['stale evidence before first admission',s=>s.certificate.evidenceExpiresAt=s.certificate.admittedAt-1],
  ['assessment admission older than allowed fresh review',s=>s.certificate.reviewSubmittedAt=s.certificate.admittedAt-86400001],
  ['missing source proof',s=>s.certificate.sourceVerified=false],
  ['failed immutable assessment',s=>s.certificate.assessmentSucceeded=false],
  ['native overlay has bypass',s=>s.controls.overlayHasNoBypass=false],
  ['review-only overlay omits App requirements',s=>s.controls.fourAppChecksRequired=false],
  ['custody closed',s=>s.controls.nativeCustody='held'],
  ['uncontrolled native merge actor',s=>s.operator.id=300],
  ['auto-merge setting still enabled',s=>s.controls.allowAutoMerge=true],
  ['pending auto-merge intent',s=>s.controls.pendingAutoMergeIntents=true],
  ['owner credential automation still active',s=>s.controls.unattendedOwnerCredentialPathsDisabled=false],
  ['control-plane credential inventory absent',s=>s.controls.controlPlaneInventoryVerified=false],
  ['current CodeQL result is failing',s=>s.controls.currentCodeqlPass=false],
  ['diagnostic cancellation or failure unresolved',s=>s.controls.unresolvedDiagnosticOutcomes=true],
  ['no conditional-head merge',s=>s.operator.exactHeadConditionalMerge=false],
  ['concurrent owner main operation',s=>s.operator.noConcurrentOwnerOperations=false],
  ['new counterevidence known',s=>s.controls.knownCounterevidence=true],
  ['identity configuration drifts',s=>s.controls.identityOrPolicyDrift=true],
  ['fresh per-PR brief missing',s=>s.controls.freshAuthenticatedBrief=false],
])test('supervised contract blocks '+name,()=>{const s=fixture();mutate(s);assert.equal(design.modelRelease(s).model_allows_supervised_release,false);});
test('G2 deliberately allows historical admission after 24h; this is NOT the prior continuous lease contract',()=>{const s=fixture();s.now+=2*86400000;assert.equal(design.modelRelease(s).model_allows_supervised_release,true);assert.equal(design.read().strict_original_contract.satisfied_by_this_design,false);});
test('same-SHA cancelled diagnostic rerun does not revoke admission; authoritative reevaluation must first hold/rotate',()=>{const s=fixture();s.diagnosticRerun='cancelled';assert.equal(design.modelRelease(s).model_allows_supervised_release,true);s.controls.nativeCustody='held';assert.equal(design.modelRelease(s).model_allows_supervised_release,false);});
test('offline CLI has no apply/merge mode or approval switch',()=>{
  const file=path.join(__dirname,'enforcement-design.cjs');
  const inspect=spawnSync(process.execPath,[file],{encoding:'utf8'});assert.equal(inspect.status,0,inspect.stderr);assert.equal(JSON.parse(inspect.stdout).live_authority,false);
  for(const flag of ['--apply','--merge','--approve-G2'])assert.notEqual(spawnSync(process.execPath,[file,flag],{encoding:'utf8'}).status,0);
});
