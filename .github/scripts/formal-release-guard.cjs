'use strict';
// Authenticated read-only release briefing. It cannot merge, enable a policy or mint an admission.
const fs=require('node:fs');
const crypto=require('node:crypto');
const {TextDecoder}=require('node:util');
const {isDeepStrictEqual}=require('node:util');
const {latestReviews}=require('./formal-evidence.cjs');
const {CONTEXTS}=require('./formal-publisher.cjs');
const REPOSITORY='APGI-cmy/maturion-isms',REPOSITORY_ID=1108482416,OWNER_ID=253484265;
const CODEQL_PATH='.github/workflows/codeql.yml';
const CODEQL_JOBS=Object.freeze(['Analyze (javascript-typescript)','Analyze (python)']);
const POSITIVE=value=>Number.isSafeInteger(value)&&value>0;
const SHA=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const DIGEST=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const MAX_BYTES=8*1024*1024;
function fail(message='Release inspection failed'){throw new Error(message);}
function object(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function canonical(value){
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(object(value))return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
  return JSON.stringify(value);
}
function hash(value){return crypto.createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:canonical(value)).digest('hex');}
function validRoute(route){
  return typeof route==='string'&&route.startsWith('/')&&!route.startsWith('//')&&!/[\r\n\\#]/.test(route)&&!route.includes('..')&&!/%(?:2f|5c|2e|00)/i.test(route.split('?')[0]);
}
class ReadOnlyGitHubApi{
  constructor({fetchImpl=globalThis.fetch,token}={}){this.fetch=fetchImpl;this.token=token;this.serverNow=undefined;this.requests=0;this.immutableCache=new Map();}
  async #response(url,options){
    if(typeof this.token!=='string'||!this.token||/[\r\n]/.test(this.token))fail('Explicit read credential required');
    if(++this.requests>500)fail('Inspection request budget exceeded');
    let response;try{response=await this.fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+this.token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'APGI-G2-read-only-release-guard',...(options.headers||{})}});}catch{fail('Read-only provider transport failed');}
    if(!response.ok||response.status<200||response.status>=300||Number(response.headers.get('content-length')||0)>MAX_BYTES)fail('Read-only provider request failed');
    const time=Date.parse(response.headers.get('date'));
    if(!Number.isFinite(time)||Math.abs(time-Date.now())>300000)fail('Provider clock unavailable or implausible');
    this.serverNow=time;
    const pieces=[];let size=0;
    try{for await(const piece of response.body){size+=piece.byteLength;if(size>MAX_BYTES)fail('Read-only provider response too large');pieces.push(Buffer.from(piece));}}catch{fail('Read-only provider stream unavailable or too large');}
    let value;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(pieces)));}catch{fail('Provider JSON invalid');}
    return {value,hasNext:/(?:^|,)\s*<[^>]+>;\s*rel="next"/.test(response.headers.get('link')||'')};
  }
  async request(method,route){
    // Explicit rejection applies to callers as well as this module's implementation.
    if(method!=='GET'||!validRoute(route))fail('Only bounded canonical GET requests are permitted');
    const cacheable=/^\/repos\/APGI-cmy\/maturion-isms\/git\/(?:commits|trees|blobs)\/[a-f0-9]{40}$/.test(route);
    if(cacheable&&this.immutableCache.has(route))return structuredClone(this.immutableCache.get(route));
    const response=await this.#response('https://api.github.com'+route,{method:'GET'});
    if(cacheable){if(this.immutableCache.size>=200)fail('Immutable inspection cache bound exceeded');this.immutableCache.set(route,structuredClone(response));}
    return response;
  }
  async list(route,key){
    const result=[];
    for(let page=1;page<=12;page++){
      const response=await this.request('GET',route+(route.includes('?')?'&':'?')+'per_page=100&page='+page);
      const rows=key===null?response.value:response.value[key];
      if(!Array.isArray(rows)||rows.length>100)fail('Incomplete provider enumeration');result.push(...rows);
      if(!response.hasNext){
        if(key!==null&&Object.hasOwn(response.value,'total_count')&&(!Number.isSafeInteger(response.value.total_count)||response.value.total_count<0||result.length!==response.value.total_count))fail('Provider enumeration count is incomplete');
        if(rows.length<100)return result;
      }
    }
    fail('Provider pagination exceeds bounded inspection');
  }
  async pullRequestGraphql(number){
    if(!POSITIVE(number))fail('Invalid query PR number');
    // A constant query operation, not a caller-supplied GraphQL document.
    const query='query ReleaseBrief($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){databaseId nameWithOwner pullRequest(number:$number){number state isDraft headRefOid baseRefOid reviewDecision mergeable mergeStateStatus autoMergeRequest{enabledAt}}}}';
    const result=await this.#response('https://api.github.com/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:{owner:'APGI-cmy',repo:'maturion-isms',number}})});
    if(result.value.errors||result.value.data?.repository?.databaseId!==REPOSITORY_ID||result.value.data.repository.nameWithOwner!==REPOSITORY)fail('Aggregate native decision is unavailable');
    return result.value.data.repository.pullRequest;
  }
}
function validateConfig(config){
  if(!object(config)||config.repository!==REPOSITORY||config.repositoryId!==REPOSITORY_ID||config.ownerId!==OWNER_ID||config.mode!=='supervised-commissioning'||config.baseBranch!=='main'||!POSITIVE(config.canaryPrNumber)||!SHA(config.sourceSha)||!DIGEST(config.canonSha256)||!POSITIVE(config.appId)||[15368,8329,14658,946600,1143301,1144995].includes(config.appId)||!POSITIVE(config.installationId)||!POSITIVE(config.iaaId)||config.iaaId===OWNER_ID||typeof config.iaaLogin!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(config.iaaLogin)||config.iaaLogin.toLowerCase()==='apgi-cmy')fail('Unprovisioned or invalid release inspection configuration');
  if(!POSITIVE(config.codeqlWorkflowId)||!isDeepStrictEqual(config.codeqlJobNames,CODEQL_JOBS)||!DIGEST(config.codeqlWorkflowSha256)||!DIGEST(config.codeownersSha256))fail('Trusted CodeQL/CODEOWNERS source manifest absent');
  if(!object(config.rulesetIds)||Object.values(config.rulesetIds).some(value=>!POSITIVE(value))||new Set(Object.values(config.rulesetIds)).size!==3||!object(config.nativeExpectedPayloads)||!object(config.controlRecord))fail('Native/control commissioning record absent');
  return config;
}
function assertPr(pr,config,number){
  if(!object(pr)||pr.number!==number||pr.state!=='open'||pr.merged!==false||pr.draft!==false||pr.base?.repo?.id!==REPOSITORY_ID||pr.base.repo.full_name!==REPOSITORY||pr.base.ref!=='main'||pr.base.sha!==config.sourceSha||!SHA(pr.head?.sha)||!POSITIVE(pr.user?.id)||pr.auto_merge!==null)fail('Current PR is not a single exact open supervised candidate');
  return {number,head:pr.head.sha,base:pr.base.sha};
}
async function immutableFile(api,file,ref){
  // The Contents API may follow symlinks. Walk exact Git trees/modes instead.
  return require('./formal-g2-controls.cjs').readRegularBlob({api,config:{repository:REPOSITORY},commit:ref,file});
}
function certificateFromChecks(checks,config,identity,now){
  if(!Array.isArray(checks)||checks.length>1200||new Set(checks.map(check=>check.id)).size!==checks.length)fail('Invalid or duplicate check enumeration');
  let certificate,digest;
  for(const context of CONTEXTS){
    const matching=checks.filter(check=>check.name===context&&check.app?.id===config.appId);
    if(matching.length!==1)fail('Missing or ambiguous App admission check');
    const check=matching[0];
    if(!POSITIVE(check.id)||check.head_sha!==identity.head||check.status!=='completed'||check.conclusion!=='success'||typeof check.output?.summary!=='string'||Buffer.byteLength(check.output.summary)>128*1024)fail('Admission check is not an explicit current-head success');
    let summary;try{summary=JSON.parse(check.output.summary);}catch{fail('Admission check certificate JSON invalid');}
    if(summary.schema!=='apgi-g2-check-v1'||!object(summary.certificate)||!DIGEST(summary.certificate_sha256)||hash(summary.certificate)!==summary.certificate_sha256||check.external_id!=='g2:'+summary.certificate_sha256+':'+context)fail('Admission certificate/check binding failed');
    if(certificate&&!isDeepStrictEqual(certificate,summary.certificate))fail('The four checks do not attest one immutable assessment');
    certificate=summary.certificate;digest=summary.certificate_sha256;
    const completed=Date.parse(check.completed_at),admitted=Date.parse(certificate.admittedAt);
    if(!Number.isFinite(now)||!Number.isFinite(completed)||!Number.isFinite(admitted)||completed<admitted||completed>now+1000)fail('Admission check completion chronology is invalid');
  }
  if(certificate.schema!=='apgi-g2-admission-v1'||certificate.repositoryId!==REPOSITORY_ID||certificate.repository!==REPOSITORY||certificate.prNumber!==identity.number||certificate.headSha!==identity.head||certificate.baseSha!==identity.base||certificate.epoch!==config.sourceSha||certificate.sourceSha!==config.sourceSha||certificate.canonSha256!==config.canonSha256||certificate.appId!==config.appId||certificate.installationId!==config.installationId||certificate.iaaId!==config.iaaId||certificate.iaaLogin!==config.iaaLogin)fail('Certificate belongs to another PR/head/base/epoch/identity');
  // Historical admission evidence is validated at its actual admission time, never now.
  const admission=require('./formal-admission.cjs');
  admission.validateCertificate(certificate,config);
  return {certificate,digest};
}
function currentNativeReview(reviews,pr,config,certificate){
  const current=latestReviews(reviews);
  const iaa=current.find(review=>review.user.id===config.iaaId);
  if(!iaa||iaa.state!=='APPROVED'||iaa.commit_id!==pr.head.sha||iaa.user.login!==config.iaaLogin)fail('Designated native IAA approval is absent, dismissed or rejected');
  if(!Array.isArray(certificate.producerIds)||certificate.producerIds.includes(config.iaaId)||pr.user.id===config.iaaId)fail('The native release IAA is a known producer');
  return {reviewId:iaa.id,submittedAt:iaa.submitted_at,issuerId:iaa.user.id};
}
async function nativeEligibility(api,config,pr,certificate){
  const identity=await api.request('GET','/users/'+config.iaaLogin);
  if(identity.value.id!==config.iaaId||identity.value.login!==config.iaaLogin||identity.value.type!=='User')fail('Designated IAA login/ID changed or is not a human account');
  const permission=(await api.request('GET','/repos/'+REPOSITORY+'/collaborators/'+config.iaaLogin+'/permission')).value;
  if(permission.user?.id!==config.iaaId||permission.user.login!==config.iaaLogin||!['write','maintain'].includes(permission.permission))fail('Designated IAA native write eligibility absent or overly privileged');
  const codeowners=await immutableFile(api,'.github/CODEOWNERS',config.sourceSha);
  if(hash(codeowners)!==config.codeownersSha256)fail('CODEOWNERS source changed');
  const lines=new TextDecoder('utf-8',{fatal:true}).decode(codeowners).split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith('#'));
  if(!isDeepStrictEqual(lines,['* @'+config.iaaLogin,'/.github/CODEOWNERS @'+config.iaaLogin]))fail('CODEOWNERS catchall or self-protection does not select exactly one IAA');
  const errors=(await api.request('GET','/repos/'+REPOSITORY+'/codeowners/errors?ref='+config.sourceSha)).value;
  if(!Array.isArray(errors.errors)||errors.errors.length)fail('Native CODEOWNERS parser reports errors or incomplete status');
  const commits=await api.list('/repos/'+REPOSITORY+'/pulls/'+pr.number+'/commits',null);
  if(!Array.isArray(commits)||commits.length!==pr.commits||!commits.length||commits.length>250||new Set(commits.map(commit=>commit.sha)).size!==commits.length)fail('Complete producer commit enumeration unavailable');
  const producers=new Set([pr.user.id]);
  for(const commit of commits){
    if(!SHA(commit.sha)||!POSITIVE(commit.author?.id)||!POSITIVE(commit.committer?.id))fail('Unknown author/committer identity blocks release');
    producers.add(commit.author.id);producers.add(commit.committer.id);
  }
  if(producers.has(config.iaaId))fail('IAA authored or committed candidate work');
  if(!isDeepStrictEqual(certificate.producerIds,[...producers].sort((a,b)=>a-b)))fail('Admission producer provenance differs from current immutable commit enumeration');
  return {codeownersSha256:hash(codeowners),producerIds:[...producers].sort((a,b)=>a-b)};
}
async function codeqlAndDiagnostics(api,config,pr){
  const source=await immutableFile(api,CODEQL_PATH,config.sourceSha),candidate=await immutableFile(api,CODEQL_PATH,pr.head.sha);
  if(hash(source)!==config.codeqlWorkflowSha256||!source.equals(candidate))fail('Candidate changed trusted CodeQL workflow source');
  const runs=await api.list('/repos/'+REPOSITORY+'/actions/runs?head_sha='+pr.head.sha,'workflow_runs');
  if(!Array.isArray(runs)||runs.length>1200||new Set(runs.map(run=>run.id)).size!==runs.length)fail('Diagnostic run enumeration is incomplete or ambiguous');
  const latestByWorkflow=new Map();
  for(const run of runs){
    if(!POSITIVE(run.id)||!POSITIVE(run.workflow_id)||!POSITIVE(run.run_number)||!POSITIVE(run.run_attempt)||run.head_sha!==pr.head.sha||run.repository?.id!==REPOSITORY_ID)fail('Diagnostic workflow identity invalid');
    const old=latestByWorkflow.get(run.workflow_id);
    if(!old||run.run_number>old.run_number||run.run_number===old.run_number&&run.run_attempt>old.run_attempt)latestByWorkflow.set(run.workflow_id,run);
  }
  // No failure is automatically labelled diagnostic or waived. Future exact dispositions need separate implementation/review.
  for(const run of latestByWorkflow.values())if(run.status!=='completed'||run.conclusion!=='success')fail('A current diagnostic failure, cancellation, skipped run or pending attempt remains unresolved');
  const codeql=latestByWorkflow.get(config.codeqlWorkflowId);
  if(!codeql||codeql.path!==CODEQL_PATH||codeql.name!=='CodeQL'||codeql.event!=='pull_request')fail('No trusted current CodeQL run');
  const runStarted=Date.parse(codeql.run_started_at),runUpdated=Date.parse(codeql.updated_at);
  if(!Number.isFinite(runStarted)||!Number.isFinite(runUpdated)||runUpdated<runStarted||runUpdated>api.serverNow+1000)fail('CodeQL run provenance timestamps are unavailable');
  const jobs=await api.list('/repos/'+REPOSITORY+'/actions/runs/'+codeql.id+'/attempts/'+codeql.run_attempt+'/jobs','jobs');
  if(jobs.length!==CODEQL_JOBS.length||new Set(jobs.map(job=>job.name)).size!==jobs.length||!jobs.every(job=>POSITIVE(job.id)&&job.run_id===codeql.id&&job.run_attempt===codeql.run_attempt&&job.status==='completed'&&job.conclusion==='success'&&CODEQL_JOBS.includes(job.name)))fail('Current CodeQL jobs did not explicitly pass');
  // checkout@v5 on pull_request analyzes GitHub's synthetic merge commit, not the head.
  const mergeRef=(await api.request('GET','/repos/'+REPOSITORY+'/git/ref/pull/'+pr.number+'/merge')).value;
  if(mergeRef.ref!=='refs/pull/'+pr.number+'/merge'||mergeRef.object?.type!=='commit'||!SHA(mergeRef.object.sha)||mergeRef.object.sha!==pr.merge_commit_sha)fail('Current CodeQL merge ref is absent or stale');
  const mergeCommit=(await api.request('GET','/repos/'+REPOSITORY+'/git/commits/'+mergeRef.object.sha)).value;
  if(mergeCommit.sha!==mergeRef.object.sha||!Array.isArray(mergeCommit.parents)||!isDeepStrictEqual(mergeCommit.parents.map(parent=>parent.sha),[pr.base.sha,pr.head.sha]))fail('CodeQL merge commit does not combine this exact base/head');
  const scanningRef=encodeURIComponent('refs/pull/'+pr.number+'/merge');
  const analyses=await api.list('/repos/'+REPOSITORY+'/code-scanning/analyses?ref='+scanningRef+'&tool_name=CodeQL',null);
  const categories=['/language:javascript-typescript','/language:python'];
  for(const category of categories){
    const matching=analyses.filter(item=>item.commit_sha===mergeRef.object.sha&&item.tool?.name==='CodeQL'&&item.category===category);
    if(!matching.length||matching.some(item=>!POSITIVE(item.id)||!Number.isFinite(Date.parse(item.created_at))))fail('Current CodeQL scanning analysis identity is absent');
    matching.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
    if(matching.length>1&&Date.parse(matching[0].created_at)===Date.parse(matching[1].created_at))fail('CodeQL analysis chronology is ambiguous');
    if(matching[0].error!=='')fail('Latest CodeQL scanning analysis errored');
    const latest=matching[0],language=category.slice('/language:'.length);let environment;
    try{environment=JSON.parse(latest.environment);}catch{fail('CodeQL analysis matrix provenance absent');}
    if(latest.analysis_key!==CODEQL_PATH+':analyze'||latest.ref!=='refs/pull/'+pr.number+'/merge'||!isDeepStrictEqual(environment,{language})||Date.parse(latest.created_at)<runStarted||Date.parse(latest.created_at)>runUpdated)fail('CodeQL analysis is not from the trusted current workflow/job interval');
  }
  const alerts=await api.list('/repos/'+REPOSITORY+'/code-scanning/alerts?state=open&ref='+scanningRef,null);
  if(alerts.some(alert=>!POSITIVE(alert.number)||!object(alert.rule)||!object(alert.tool)))fail('CodeQL alert status is incomplete');
  if(alerts.some(alert=>alert.tool.name==='CodeQL'&&(!['none','note','warning','error'].includes(alert.rule.severity)||!(alert.rule.security_severity_level===null||['low','medium','high','critical'].includes(alert.rule.security_severity_level)))))fail('CodeQL alert severity status is unknown');
  if(alerts.some(alert=>alert.tool?.name==='CodeQL'&&(alert.rule?.severity==='error'||['critical','high'].includes(alert.rule?.security_severity_level))))fail('Current CodeQL findings fail the preserved code-scanning rule');
  return {codeqlRunId:codeql.id,codeqlAttempt:codeql.run_attempt,codeqlMergeSha:mergeRef.object.sha,workflowOutcomesSha256:hash([...latestByWorkflow.values()].map(run=>({id:run.id,workflow_id:run.workflow_id,attempt:run.run_attempt,status:run.status,conclusion:run.conclusion})).sort((a,b)=>a.id-b.id)),codeqlJobsSha256:hash(jobs),analysesSha256:hash(analyses),alertsSha256:hash(alerts)};
}
async function inspectSnapshot({api,config,number,token}){
  const repo=(await api.request('GET','/repos/'+REPOSITORY)).value;
  if(repo.id!==REPOSITORY_ID||repo.full_name!==REPOSITORY||repo.private!==false||repo.visibility!=='public'||repo.owner?.id!==OWNER_ID||repo.owner.type!=='User'||repo.default_branch!=='main'||repo.allow_auto_merge!==false)fail('Repository identity/visibility/auto-merge configuration drift');
  const pr=(await api.request('GET','/repos/'+REPOSITORY+'/pulls/'+number)).value,identity=assertPr(pr,config,number);
  const main=(await api.request('GET','/repos/'+REPOSITORY+'/git/ref/heads/main')).value;
  if(main.ref!=='refs/heads/main'||main.object?.type!=='commit'||main.object.sha!==config.sourceSha)fail('Main advanced from the configured admission epoch');
  const aggregate=await api.pullRequestGraphql(number);
  if(aggregate.number!==number||aggregate.state!=='OPEN'||aggregate.isDraft!==false||aggregate.headRefOid!==identity.head||aggregate.baseRefOid!==identity.base||aggregate.reviewDecision!=='APPROVED'||aggregate.mergeable!=='MERGEABLE'||aggregate.mergeStateStatus!=='CLEAN'||aggregate.autoMergeRequest!==null)fail('Native aggregate merge/review decision is not clean and approved');
  const shared=require('./formal-g2-controls.cjs');
  const controlProof=await shared.verifyControls({api,config,token,now:api.serverNow,expectedPurpose:'supervised-release'});
  if(controlProof.purpose!=='supervised-release')fail('Closed commissioning is not an owner-supervised release grant');
  const nativeControls=await shared.verifyNativeControls({api,config,token,custodyMode:'owner-window'});
  const checks=await api.list('/repos/'+REPOSITORY+'/commits/'+identity.head+'/check-runs?filter=all','check_runs');
  const {certificate,digest}=certificateFromChecks(checks,config,identity,api.serverNow);
  if(!Number.isFinite(api.serverNow)||Date.parse(certificate.admittedAt)>api.serverNow)fail('Admission certificate is dated after the authenticated provider clock');
  const reviews=await api.list('/repos/'+REPOSITORY+'/pulls/'+number+'/reviews',null);
  const nativeReview=currentNativeReview(reviews,pr,config,certificate);
  const eligibility=await nativeEligibility(api,config,pr,certificate);
  const diagnostics=await codeqlAndDiagnostics(api,config,pr);
  // API read timestamps vary normally; stable authenticated identities/digests do not.
  const controlIdentity={...controlProof},nativeIdentity={...nativeControls};delete controlIdentity.checkedAt;delete nativeIdentity.checkedAt;
  return {identity,certificateSha256:digest,nativeReview,eligibility,diagnostics,controlProof:controlIdentity,nativeControls:nativeIdentity,aggregate,reviewSnapshotSha256:hash(reviews),checkSnapshotSha256:hash(checks),repositorySha256:hash({id:repo.id,visibility:repo.visibility,owner:repo.owner.id,default_branch:repo.default_branch,allow_auto_merge:repo.allow_auto_merge})};
}
async function inspectRelease({api,config,number,token}){
  validateConfig(config);
  if(number!==config.canaryPrNumber)fail('Only the explicitly configured prospective candidate may be inspected');
  const started=Date.now();
  const before=await inspectSnapshot({api,config,number,token});
  const after=await inspectSnapshot({api,config,number,token});
  if(!isDeepStrictEqual(before,after)||Date.now()-started>45000||!Number.isFinite(api.serverNow))fail('Observable state changed or inspection exceeded the freshness budget');
  const observedAt=api.serverNow;
  const expiresAt=Math.min(observedAt+60000,Date.parse(after.controlProof.validUntil));if(!Number.isFinite(expiresAt)||expiresAt<=observedAt)fail('Control grant expires before the release brief can be used');
  return {schema:'apgi-g2-release-brief-v1',read_only:true,eligible_for_owner_review:true,merge_authorized:false,activation_authorized:false,live_authority:false,repository:REPOSITORY,repositoryId:REPOSITORY_ID,prNumber:number,headSha:before.identity.head,baseSha:before.identity.base,epoch:config.sourceSha,certificateSha256:before.certificateSha256,observedAt:new Date(observedAt).toISOString(),expiresAt:new Date(expiresAt).toISOString(),snapshotSha256:hash(after),nativeReview:before.nativeReview,codeqlRunId:before.diagnostics.codeqlRunId,codeqlAttempt:before.diagnostics.codeqlAttempt,limitations:['This read-only brief is not a merge grant, a command to merge or an atomic provider-side predicate.','Owner must separately authorize this exact PR/head and perform a conditional-head merge with no concurrent owner operations.','Account-role filters do not prove human presence or eliminate owner/control-plane trust.','Native provider semantics and credential-isolation claims require genuine owner-attested commissioning evidence; this guard cannot inspect hidden secrets or human independence.']};
}
function loadConfig(file){
  const stat=fs.lstatSync(file);if(stat.isSymbolicLink()||!stat.isFile()||stat.size>512*1024)fail('Configuration must be a bounded regular reviewed file');
  const config=JSON.parse(fs.readFileSync(file,'utf8'));return validateConfig(config);
}
function options(args){
  if(args.length!==5||args[0]!=='--inspect'||args[1]!=='--config'||args[3]!=='--pr'||!POSITIVE(Number(args[4]))||String(Number(args[4]))!==args[4])fail('Usage: --inspect --config REVIEWED_CONFIG --pr NUMBER (read-only only)');
  return {file:args[2],number:Number(args[4])};
}
if(require.main===module){
  (async()=>{const selected=options(process.argv.slice(2)),config=loadConfig(selected.file),token=process.env.G2_RELEASE_READ_TOKEN;delete process.env.G2_RELEASE_READ_TOKEN;const api=new ReadOnlyGitHubApi({token});console.log(JSON.stringify(await inspectRelease({api,config,number:selected.number,token}),null,2));})().catch(()=>{console.error('Read-only G2 release inspection is blocked; no merge, activation or access is authorized.');process.exitCode=1;});
}
module.exports={ReadOnlyGitHubApi,validateConfig,assertPr,immutableFile,certificateFromChecks,currentNativeReview,nativeEligibility,codeqlAndDiagnostics,inspectSnapshot,inspectRelease,loadConfig,options,canonical,hash,CODEQL_JOBS};
