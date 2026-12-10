'use strict';
// Offline proposal renderer and contract model. No HTTP, credentials, merge or apply path.
// Model inputs are fixtures, NOT authenticated provider evidence or release authority.
const fs=require('node:fs');
const path=require('node:path');
const {isDeepStrictEqual}=require('node:util');
const oldPlan=require('../../../../.github/scripts/formal-activation-plan.cjs');
const OWNER=253484265,REPOSITORY=1108482416;
const FORBIDDEN_APPS=[15368,8329,14658,946600,1143301,1144995];
const CONTEXTS=oldPlan.CONTEXTS;
const REQUIRED_HOSTED_PROOFS=['native-required-review-on-this-User-repository','single-IAA-eligibility-and-no-Codeowners-fallback','owner-only-dismissal-restriction','approval-rejection-dismissal-reapproval-transitions','native-author-and-last-pusher-exclusion','no-bypass-assessment-and-review-conjunction','owner-only-PR-custody-and-direct-push-denial','bot-and-existing-bypass-App-denial','auto-merge-intents-disabled','head-change-and-same-tree-head-change','base-advance-and-policy-epoch-fence','same-SHA-cross-PR-release-brief-denial','conditional-head-merge-race','control-plane-change-native-hold-first','publisher-outage-and-existing-success-native-revocation','CodeQL-and-billing-and-public-visibility-unchanged','control-plane-and-owner-credential-automation-inventory','unattended-owner-token-path-quarantine','unresolved-diagnostic-and-CodeQL-failure-stop','owner-admin-no-bypass-overlay-enforcement'];
const read=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'enforcement-design.json'),'utf8'));
const ownerDecision=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'owner-g2-decision.json'),'utf8'));
const positive=value=>Number.isSafeInteger(value)&&value>0;
function validate(design){
  const decision=ownerDecision();
  const errors=[];const requireValue=(value,message)=>{if(!value)errors.push(message);};
  requireValue(decision.design_id===design.design_id&&isDeepStrictEqual(decision.approved_scope,['supervised lifecycle implementation','independent source review'])&&decision.formal_assurance_token===false&&decision.live_authority===false&&['merge','activation','App-or-collaborator-access-grant','keys-or-host-provisioning','live-ruleset-or-event-policy-application','production-deployment','billing-change','CodeQL-change','privacy-change','PR2089-merge','historical-chronology-waiver'].every(scope=>decision.not_authorized.includes(scope)),'G2 implementation approval cannot become live authority or retrospective assurance');
  requireValue(design.schema_version===1&&design.design_id==='PR2090-G2-SUPERVISED-ADMISSION-v1'&&design.repository_id===REPOSITORY&&design.owner_user_id===OWNER,'Wrong design or authority identity');
  requireValue(design.status==='owner-approved-for-implementation-not-activated'&&design.design_only===true&&design.live_authority===false&&design.activation_ready===false&&design.merge_authorized===false,'Design cannot grant implementation, merge or activation authority');
  requireValue(isDeepStrictEqual(design.preserve,{visibility:'public',billing:true,codeql_settings:true,baseline_codeql_rules:true}),'Public visibility, billing and CodeQL must be preserved');
  requireValue(design.g2_decision.status==='approved-implementation-only'&&design.g2_decision.decision_record==='owner-g2-decision.json'&&design.strict_original_contract.satisfied_by_this_design===false,'The revised contract must not be approved or misrepresented as the old guarantee');
  requireValue(design.epoch_mode==='full-approved-base-commit-single-candidate','Exact base epoch cannot silently become a historical/content-equivalence claim');
  requireValue(isDeepStrictEqual(design.contract,{evidence_age_at_admission_seconds:86400,wall_clock_expiry_after_admission:false,same_sha_diagnostic_rerun_revokes:false,native_review_state_is_release_authority:true,single_designated_release_iaa:true,owner_manual_merge_only:true,auto_merge_allowed:false,app_can_merge:false,head_or_base_change_requires_fresh_admission:true,same_sha_cross_pr_certificate_reuse_allowed:false,policy_or_identity_change_requires_native_hold_first:true,known_counterevidence_requires_stop_and_native_hold:true,zero_delay_unobserved_failure_guarantee:false}),'Lifecycle semantics changed or an unsupported automatic guarantee was introduced');
  requireValue(isDeepStrictEqual(design.native_controls,{authoritative_overlay_bypass_actors:[],required_code_owner_review:true,required_approving_review_count:1,dismiss_stale_reviews_on_push:true,require_last_push_approval:true,required_review_thread_resolution:true,require_extra_approval_for_unattributed_changes:true,review_dismissal_user_ids:[OWNER],custody_owner_role_id:5,custody_bypass_mode:'pull_request',custody_held_bypass_actors:[],require_four_app_bound_checks_in_no_bypass_overlay:true,protect_main_creation_deletion_and_force_updates:true}),'Native approval, assessment or owner custody controls were weakened');
  requireValue(isDeepStrictEqual(design.selected_identity,{iaa_user_id:null,iaa_login:null,iaa_write_access_approved:false,same_human_as_owner_or_producer:null,publisher_app_id:null,host:null}),'Unselected identities/access must remain unresolved');
  requireValue(design.current_observation.allow_auto_merge===true&&design.current_observation.codeowners_present_on_main===false&&design.current_observation.live_controls_applied===false,'Do not turn the observed unsafe/unconfigured baseline into applied controls');
  requireValue(design.current_observation.control_plane_credential_authority_inventory==='not-completed','Do not claim metadata role counts prove control-plane or owner-token isolation');
  requireValue(isDeepStrictEqual(design.required_hosted_proofs,REQUIRED_HOSTED_PROOFS),'Mandatory native/provider and credential-path proofs cannot be omitted');
  requireValue(isDeepStrictEqual(design.approval_sequence,['G2-design-only','implementation-and-independent-review','A1-exact-publisher-host-access','G1-exact-independent-identities-and-native-review-channel','A2-exact-bootstrap-and-deployment-window','A3-closed-custody-native-commissioning','hosted-adversarial-proof','A4-owner-supervised-release']),'Design approval must precede implementation and separate later grants/activation');
  return errors;
}
function preview({appId,iaaId,iaaLogin},design=read()){
  if(validate(design).length)throw new Error('Invalid unapproved design');
  if(!positive(appId)||FORBIDDEN_APPS.includes(appId)||!positive(iaaId)||iaaId===OWNER||typeof iaaLogin!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(iaaLogin)||iaaLogin.toLowerCase()==='apgi-cmy')throw new Error('Distinct real identities must be selected and independently verified later');
  const bundle=oldPlan.load();
  const scope={ref_name:{include:['refs/heads/main'],exclude:[]}};
  const checks={type:'required_status_checks',parameters:{strict_required_status_checks_policy:true,do_not_enforce_on_create:false,required_status_checks:CONTEXTS.map(context=>({context,integration_id:appId}))}};
  const review={type:'pull_request',parameters:{allowed_merge_methods:[...bundle.baseline.ruleset_payload.rules.find(rule=>rule.type==='pull_request').parameters.allowed_merge_methods],dismiss_stale_reviews_on_push:true,dismissal_restriction:{enabled:true,allowed_actors:[{id:OWNER,type:'User'}]},require_code_owner_review:true,require_last_push_approval:true,required_approving_review_count:1,required_review_thread_resolution:true,require_extra_approval_for_unattributed_changes:true,required_reviewers:[]}};
  const overlay={name:'ISMS supervised admission - no bypass',target:'branch',enforcement:'active',conditions:scope,bypass_actors:[],rules:[{type:'creation'},{type:'deletion'},{type:'non_fast_forward'},review,checks]};
  const custody={name:'ISMS supervised merge custody',target:'branch',enforcement:'active',conditions:scope,bypass_actors:[],rules:[{type:'update',parameters:{update_allows_fetch_and_merge:false}}]};
  const ownerWindow=structuredClone(custody);ownerWindow.bypass_actors=[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'pull_request'}];
  return {review_only:true,applied:false,identities_verified:false,live_authority:false,baseline_candidate:oldPlan.renderRuleset(bundle,appId),authoritative_overlay:overlay,custody_held:custody,custody_owner_window:ownerWindow,repository_settings_proposal:{allow_auto_merge:false},codeowners_proposal:`# Exactly one independently appointed IAA; not an applied CODEOWNERS file.\n* @${iaaLogin}\n/.github/CODEOWNERS @${iaaLogin}\n`,selected_iaa:{id:iaaId,login:iaaLogin,write_grant_approved:false},scope_note:'Role5 bypass applies only to custody; authoritative overlay has no bypass. Public ownership/permissions and server acceptance still require commissioning.'};
}
function modelRelease(state){
  // Pure what-if model. Every true value below is an assumption to be tested, not authentication.
  const {pr,certificate,native,controls,operator,now}=state;const reasons=[];
  const need=(ok,reason)=>{if(!ok)reasons.push(reason);};
  need(positive(pr.number)&&positive(pr.authorId)&&positive(pr.lastPusherId)&&/^[a-f0-9]{40}$/.test(pr.headSha)&&/^[a-f0-9]{40}$/.test(pr.baseSha),'Malformed PR identity');
  need(certificate.repositoryId===REPOSITORY&&certificate.prNumber===pr.number,'Certificate belongs to another repository/PR; native Checks are SHA-scoped');
  need(certificate.headSha===pr.headSha&&certificate.baseSha===pr.baseSha&&certificate.epoch===controls.epoch&&certificate.epoch===pr.baseSha,'Exact admission identity/epoch changed');
  need(positive(certificate.appId)&&!FORBIDDEN_APPS.includes(certificate.appId)&&certificate.appId===controls.appId,'Wrong or bypass-capable publisher');
  need(Number.isFinite(now)&&Number.isFinite(certificate.admittedAt)&&certificate.admittedAt<=now&&Number.isFinite(certificate.reviewSubmittedAt)&&certificate.reviewSubmittedAt<=certificate.admittedAt&&certificate.admittedAt-certificate.reviewSubmittedAt<=86400000&&Number.isFinite(certificate.evidenceExpiresAt)&&certificate.evidenceExpiresAt>certificate.admittedAt,'Evidence was not fresh at actual admission');
  need(certificate.assessmentSucceeded===true&&certificate.sourceVerified===true,'No genuine immutable successful assessment/source proof');
  need(positive(certificate.iaaId)&&positive(native.codeownerId)&&native.state==='APPROVED'&&native.aggregateDecision==='APPROVED'&&native.codeownerId===certificate.iaaId&&native.reviewHeadSha===pr.headSha&&native.eligible===true&&native.codeownersValid===true,'Native designated IAA approval/eligibility absent');
  need(native.hasBlockingReviews===false&&Number.isSafeInteger(native.approvalCount)&&native.approvalCount>=(pr.unattributedAutomation===true?2:1),'Native rejection or required extra approval is unresolved');
  need(native.codeownerId!==pr.authorId&&native.codeownerId!==pr.lastPusherId&&!certificate.producerIds.includes(native.codeownerId)&&native.codeownerId!==OWNER,'IAA is not independent');
  need(controls.overlayHasNoBypass===true&&controls.fourAppChecksRequired===true&&controls.baselinePreserved===true&&controls.nativeCustody==='owner-pr-window','Native conjunction/custody or baseline protection missing');
  need(controls.allowAutoMerge===false&&controls.pendingAutoMergeIntents===false,'Unattended merge path exists');
  need(controls.controlPlaneInventoryVerified===true&&controls.unattendedOwnerCredentialPathsDisabled===true,'Role5 alone cannot prove human custody or prevent privileged configuration edits');
  need(operator.id===OWNER&&operator.manual===true&&operator.exactHeadConditionalMerge===true&&operator.noConcurrentOwnerOperations===true,'Supervised owner release protocol absent');
  need(controls.knownCounterevidence===false&&controls.identityOrPolicyDrift===false&&controls.freshAuthenticatedBrief===true,'Stop: counterevidence, drift or missing current brief');
  need(controls.currentCodeqlPass===true&&controls.unresolvedDiagnosticOutcomes===false,'Current CodeQL or authenticated diagnostic failure/cancellation disposition is unresolved');
  return {model_allows_supervised_release:reasons.length===0,reasons,live_authority:false,release_authorized:false,assumptions_not_hosted_proof:true};
}
if(require.main===module){
  try{
    const errors=validate(read());if(errors.length)throw new Error(errors.join('; '));
    if(process.argv.length===2)console.log(JSON.stringify({design_consistent:true,G2:'approved-implementation-only',activation_ready:false,live_authority:false,old_continuous_contract_satisfied:false}));
    else if(process.argv.length===6&&process.argv[2]==='--preview')console.log(JSON.stringify(preview({appId:Number(process.argv[3]),iaaId:Number(process.argv[4]),iaaLogin:process.argv[5]}),null,2));
    else throw new Error('Only offline inspect or --preview APP_ID IAA_USER_ID IAA_LOGIN is supported; no apply or merge mode');
  }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={read,validate,preview,modelRelease};
