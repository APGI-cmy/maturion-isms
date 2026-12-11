'use strict';
// Read-only owner advice. There is deliberately no merge/settings/check writer here.
const {isDeepStrictEqual:same}=require('node:util');
const evidence=require('./formal-g1n-evidence.cjs');
const controls=require('./formal-g1n-controls.cjs');
const runtime=require('./formal-g1n-runtime.cjs');
const {ReadOnlyGitHubApi,codeqlAndDiagnostics}=require('./formal-release-guard.cjs');
const {validateRun,evaluateJobs}=require('./formal-publisher.cjs');
const {core,fail}=evidence;
const PREFIX='/repos/'+core.REPOSITORY;
async function verifyRecordedRuns(api,config,subject,cert){
  if(cert.role==='assurance'){if(!Array.isArray(cert.runs)||cert.runs.length)fail('G1N_B_RUNS');return;}
  if(!Array.isArray(cert.runs)||cert.runs.length!==config.workflows.length)fail('G1N_A_RUNS');
  for(const workflow of config.workflows){const rows=cert.runs.filter(row=>row.workflowId===workflow.id);if(rows.length!==1)fail('G1N_RECORDED_RUN');const row=rows[0];core.exact(row,['workflowId','path','runId','attempt','runNumber','proofSha256','jobsSha256']);if(row.path!==workflow.path||!core.digest(row.proofSha256)||!core.digest(row.jobsSha256))fail('G1N_RECORDED_RUN');
    const metadata=(await api.request('GET',PREFIX+'/actions/workflows/'+workflow.id)).value;if(metadata.id!==workflow.id||metadata.path!==workflow.path||metadata.name!==workflow.name||metadata.state!=='active')fail('G1N_RECORDED_WORKFLOW');
    const runs=await api.list(PREFIX+'/actions/workflows/'+workflow.id+'/runs?head_sha='+subject.head,'workflow_runs');runs.sort((a,b)=>b.run_number-a.run_number||b.run_attempt-a.run_attempt);const run=runs[0];
    if(!run||run.id!==row.runId||run.run_attempt!==row.attempt||run.run_number!==row.runNumber||runs.length>1&&run.run_number===runs[1].run_number&&run.run_attempt===runs[1].run_attempt||!validateRun(run,workflow,{number:subject.pr,head:subject.head,base:subject.base},{repositoryId:core.REPOSITORY_ID,sourceSha:config.core.sourceSha})||run.status!=='completed'||run.conclusion!=='success')fail('G1N_RECORDED_RUN_CURRENT');
    const jobs=await api.list(PREFIX+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs','jobs');if(!evaluateJobs(jobs,workflow,run)||core.hash(jobs)!==row.jobsSha256)fail('G1N_RECORDED_JOBS');
  }
}
async function snapshot({api,config,bundleBytes,controlBytes,stage,fetchImpl}){
  const subject=runtime.subjectFor(bundleBytes,config),native=await controls.observeNative({api,config,subject,phase:stage==='prepare-window'?'held':'owner-window'}),rows=await runtime.checkSet(api,config,subject),cert=rows[0].certificate;
  const packet=await controls.loadPacket({api,config,bundleBytes,controlBytes,subject,native,admittedAt:cert.admittedAt});
  if(packet.purpose!==(stage==='prepare-window'?'prepare-owner-window':'supervised-release')||cert.bundleDigest!==packet.bundleDigest||cert.heldNativeDigest!==native.heldNativeDigest||cert.inventoryDigest!==packet.inventoryDigest||cert.verdictDigest!==packet.semantic.verdictDigest)fail('G1N_RELEASE_COHORT');
  for(const row of rows){const admission=row.certificate;if(admission.commissionControl.payload?.purpose!=='closed-commissioning'||admission.commissionControl.payload.bundleDigest!==packet.bundleDigest||admission.commissionControl.payload.configDigest!==packet.configDigest||admission.commissionControl.payload.inventoryRef.sha256!==packet.inventoryDigest)fail('G1N_COMMISSION_BINDING');const enrolled=core.registryFor(config.core,native.registryEnvelope,admission.admittedAt);const grant=evidence.verifyEnvelope('control',admission.commissionControl,enrolled.control);evidence.bounds(grant,admission.admittedAt,86400000);if(!same(grant.subject,subject)||grant.nativePlanDigest!==native.nativePlanDigest)fail('G1N_COMMISSION_SUBJECT');await verifyRecordedRuns(api,config,subject,admission);}
  const provider=await runtime.checkpointPair({config,packet,fetchImpl,now:controls.providerClock(api),minimum:Math.max(...rows.map(row=>row.certificate.providerSequence))}),b=rows.find(row=>row.certificate.role==='assurance');
  const health=await runtime.verifyHealth({config,packet,check:b.check,fetchImpl,now:controls.providerClock(api)});if(health.providerSequence<provider.sequence)fail('G1N_HEALTH_SEQUENCE');
  let diagnostics;try{diagnostics=await codeqlAndDiagnostics(api,{sourceSha:config.core.sourceSha,codeqlWorkflowId:config.codeqlWorkflowId,codeqlWorkflowSha256:config.codeqlWorkflowSha256},native.pr);}catch{fail('G1N_CODEQL_DIAGNOSTICS');}
  const aggregate=await api.pullRequestGraphql(subject.pr);if(aggregate?.number!==subject.pr||aggregate.state!=='OPEN'||aggregate.isDraft!==false||aggregate.headRefOid!==subject.head||aggregate.baseRefOid!==subject.base||aggregate.autoMergeRequest!==null||aggregate.mergeable!=='MERGEABLE'||!['APPROVED',null].includes(aggregate.reviewDecision)||aggregate.mergeStateStatus!==(stage==='prepare-window'?'BLOCKED':'CLEAN'))fail('G1N_NATIVE_AGGREGATE');
  const finalNative=await controls.observeNative({api,config,subject,phase:native.phase});if(finalNative.nativeDigest!==native.nativeDigest)fail('G1N_RELEASE_NATIVE_CHANGED');const finalRows=await runtime.checkSet(api,config,subject);if(!same(finalRows.map(row=>runtime.checkDigest(row.check)),rows.map(row=>runtime.checkDigest(row.check))))fail('G1N_RELEASE_CHECK_CHANGED');await controls.loadPacket({api,config,bundleBytes,controlBytes,subject,native:finalNative,admittedAt:cert.admittedAt});
  const now=controls.providerClock(api);runtime.minimumExpiry(now,[packet.currentExpiresAt,packet.expiresAt,Date.parse(health.expiresAt),provider.expiresAt],'G1N_RELEASE_EXPIRED');
  return {subject,packet,health,provider,now,state:{native:native.nativeDigest,checks:rows.map(row=>runtime.checkDigest(row.check)),provider:provider.logical,health:{appId:health.appId,checkId:health.checkId,checkDigest:health.checkDigest,semanticDigest:health.semanticDigest,providerSequence:health.providerSequence,journalDigest:health.journalDigest,state:health.state},diagnostics,aggregate}};
}
async function inspectNativeRelease(input){
  try{
    core.exact(input,['config','bundleBytes','controlBytes','token','stage',...(Object.hasOwn(input,'fetchImpl')?['fetchImpl']:[])]);if(!['prepare-window','inspect-open'].includes(input.stage))fail('G1N_RELEASE_STAGE');
    const config=evidence.validateConfig(input.config),bundleBytes=Buffer.from(input.bundleBytes),controlBytes=Buffer.from(input.controlBytes),api=new ReadOnlyGitHubApi({token:input.token,fetchImpl:input.fetchImpl}),start=Date.now();
    const args={api,config,bundleBytes,controlBytes,stage:input.stage,fetchImpl:input.fetchImpl},first=await snapshot(args),last=await snapshot(args);
    if(Date.now()-start>45000||!same(first.state,last.state))fail('G1N_RELEASE_CHANGED');
    const expires=runtime.minimumExpiry(Math.max(Date.now(),last.now),[last.now+60000,first.packet.currentExpiresAt,last.packet.currentExpiresAt,first.packet.expiresAt,last.packet.expiresAt,Date.parse(first.health.expiresAt),Date.parse(last.health.expiresAt),first.provider.expiresAt,last.provider.expiresAt],'G1N_RELEASE_EXPIRED');
    return {schema:'apgi-g1n-release-brief-v1',stage:input.stage,subject:last.subject,configDigest:core.hash(config),stateDigest:core.hash(last.state),eligible_for_owner_window_review:input.stage==='prepare-window',expiresAt:new Date(expires).toISOString(),...runtime.closed()};
  }catch(error){throw runtime.typed(error,'G1N_RELEASE_REFUSED');}
}
module.exports={inspectNativeRelease,verifyRecordedRuns};
