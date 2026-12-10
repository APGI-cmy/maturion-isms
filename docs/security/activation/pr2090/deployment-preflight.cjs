'use strict';
// Offline evidence guard only. No HTTP, credentials, apply, merge or deployment code.
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {isDeepStrictEqual}=require('node:util');
const BASELINE=require('./deployment-baseline-20261210.json');
const EXACT=new Set([
  '.github/workflows/merge-gate-interface.yml', '.github/workflows/agent-contract-audit.yml',
  '.github/workflows/agent-contract-format-gate.yml', '.github/workflows/formal-gate-candidate-preview.yml',
  '.github/workflows/iaa-prebrief-gate.yml', '.github/scripts/prepare-formal-gate-data.cjs',
  '.github/formal-evidence-policy.json', '.github/scripts/check-evidence.sh',
  '.github/scripts/validate-scope-to-diff.sh', '.github/scripts/validate-tracker-update.sh',
  '.github/scripts/validate-yaml.sh', 'docs/security/PR2089_GATE_REPAIR_20261209.md',
]);
function allowed(file){return EXACT.has(file)||/^\.github\/scripts\/formal-[a-z0-9-]+(?:\.test)?\.cjs$/.test(file)||/^docs\/security\/activation\/pr2090\/[a-zA-Z0-9_.-]+$/.test(file);}
const IMMUTABLE_PROJECT_FIELDS=Object.freeze(['name','rootDirectory','buildCommand','installCommand','outputDirectory','framework','previewDeploymentsDisabled','sourceFilesOutsideRootDirectory','gitProviderOptions','link','deploy_hook_count']);
function changedFiles(root,base,head){
  if(!/^[a-f0-9]{40}$/.test(base)||!/^[a-f0-9]{40}$/.test(head))throw new Error('Exact Git identities required');
  // Include both sides of a rename: an approved destination cannot hide app deletion.
  return execFileSync('git',['diff','--no-renames','--name-only','-z',base,head],{cwd:root,encoding:'utf8',maxBuffer:1024*1024}).split('\0').filter(Boolean);
}
function check(observed,files,now=Date.now()){
  const errors=[]; const requireValue=(ok,message)=>{if(!ok)errors.push(message);};
  const fresh=value=>Number.isFinite(Date.parse(value))&&Date.parse(value)<=now&&now-Date.parse(value)<=30*60*1000;
  requireValue(fresh(observed.checked_at_utc),'Refresh provider metadata within the installation window (30 minutes maximum).');
  requireValue(fresh(observed.render?.recorded_at_utc),'Refresh and timestamp Render observations in the same window.');
  requireValue(observed.read_only===true&&observed.provider_writes===false&&observed.environment_values_or_digests_exported===false,'Only sanitized read-only observations are accepted.');
  requireValue(observed.pr2090?.state==='open'&&observed.pr2090?.merged===false,'PR2090 must remain open and unmerged at preflight.');
  requireValue(observed.pr2090?.base_sha===BASELINE.pr2090.base_sha,'Main advanced: renew source review and deployment baseline.');
  requireValue(Array.isArray(files)&&files.length>0&&files.every(allowed),'Diff exceeds the reviewed gate-only scope.');
  const projects=observed.vercel;
  requireValue(Array.isArray(projects)&&projects.length===BASELINE.vercel.length&&new Set(projects.map(x=>x.id)).size===BASELINE.vercel.length,'Missing, extra or duplicate Vercel project.');
  for(const before of BASELINE.vercel){
    const after=projects?.find(x=>x.id===before.id);
    requireValue(after?.link?.repoId===1108482416&&after?.link?.org==='APGI-cmy'&&after?.link?.repo==='maturion-isms'&&after?.link?.productionBranch==='main','Vercel repository binding changed.');
    requireValue(after?.production_target?.id===before.production_target.id&&after?.production_target?.git?.githubCommitSha===before.production_target.git.githubCommitSha,'Vercel production target moved; renew baseline.');
    requireValue(IMMUTABLE_PROJECT_FIELDS.every(field=>after&&Object.hasOwn(after,field)===Object.hasOwn(before,field)&&isDeepStrictEqual(after[field],before[field])),'Vercel source/build/Git configuration drifted; renew review and baseline.');
    requireValue(after?.commandForIgnoringBuildStep==='exit 0','Vercel ignored-build interlock is not observed.');
  }
  const services=observed.render?.services;
  requireValue(Array.isArray(services)&&services.length===BASELINE.render.services.length&&new Set(services.map(x=>x.id)).size===BASELINE.render.services.length,'Missing, extra or duplicate Render service.');
  for(const before of BASELINE.render.services){
    const after=services?.find(x=>x.id===before.id);
    requireValue(after?.branch==='main'&&after?.rootDirectory===before.rootDirectory,'Render source binding changed.');
    requireValue(after?.repositoryUrl==='https://github.com/APGI-cmy/maturion-isms','Render repository URL must be freshly verified.');
    requireValue(after?.liveDeploymentId===before.liveDeploymentId&&after?.liveCommitSha===before.liveCommitSha,'Render live deployment moved; renew baseline.');
    requireValue(after?.autoDeployTrigger==='Off'&&after?.prPreviews==='Off','Render deployment interlock is not observed.');
  }
  const workflows=observed.github_deployment_workflows;
  requireValue(Array.isArray(workflows)&&workflows.length===BASELINE.github_deployment_workflows.length&&new Set(workflows.map(x=>x.id)).size===BASELINE.github_deployment_workflows.length,'Missing, extra or duplicate deployment workflow.');
  for(const before of BASELINE.github_deployment_workflows){
    const after=workflows?.find(x=>x.id===before.id);
    requireValue(after?.path===before.path&&after?.state==='disabled_manually','A deployment workflow remains enabled or changed identity.');
  }
  // These external attestations must be independently checked; the JSON does not authenticate them.
  requireValue(observed.installation_checks?.no_pending_provider_deployments===true,'Queued/in-flight deployment check missing.');
  requireValue(observed.installation_checks?.no_repo_ignore_command_override===true,'Reviewed Vercel configuration must not override ignored-build interlock.');
  requireValue(observed.installation_checks?.operator_dispatch_freeze===true,'Manual API/hook/dispatch coordination is required.');
  return {offline_consistent:errors.length===0,live_authority:false,merge_authorized:false,errors};
}
if(require.main===module){
  try{
    if(process.argv.length!==5||process.argv[2]!=='--inspect')throw new Error('Usage: --inspect OBSERVATIONS_JSON EXACT_HEAD_SHA (offline only)');
    const head=process.argv[4];if(!/^[a-f0-9]{40}$/.test(head))throw new Error('Full candidate SHA required');
    const observed=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
    if(observed.pr2090?.head_sha!==head)throw new Error('Observation does not bind the candidate SHA');
    const result=check(observed,changedFiles(process.cwd(),BASELINE.pr2090.base_sha,head));console.log(JSON.stringify(result,null,2));if(!result.offline_consistent)process.exitCode=2;
  }catch{console.error('Offline deployment preflight rejected the input; no live action is authorized.');process.exitCode=2;}
}
module.exports={check,allowed,changedFiles,IMMUTABLE_PROJECT_FIELDS};
