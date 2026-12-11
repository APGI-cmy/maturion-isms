'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const guard=require('./formal-release-guard.cjs');
const controls=require('./formal-g2-controls.cjs');
const publisher=require('./formal-publisher.cjs');
const design=require('../../docs/security/activation/pr2090/enforcement-design.cjs');
const HEAD='a'.repeat(40),BASE='b'.repeat(40),CONTROL='c'.repeat(40),MERGE='d'.repeat(40),REPO='APGI-cmy/maturion-isms';
const iso=number=>new Date(number).toISOString();
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
function fixture(){
  const now=Date.now(),prefix='/repos/'+REPO;
  const codeowners=Buffer.from('# Exactly one independently appointed IAA.\n* @independent-iaa\n/.github/CODEOWNERS @independent-iaa\n');
  const canon=Buffer.from('{"canons":[{"path":"governance/canon/EXAMPLE.md"}]}\n'),codeql=Buffer.from('name: CodeQL\n');
  const evidencePolicy={schema_version:1,repository:REPO,repository_id:1108482416,cs2_user_id:253484265,codexadvisor_user_ids:[100],iaa_user_ids:[200],maximum_review_age_seconds:86400,allow_cs2_direct_agent_contract_action:true};
  const preview=design.preview({appId:77777777,iaaId:200,iaaLogin:'independent-iaa'});
  const config={mode:'supervised-commissioning',repository:REPO,repositoryId:1108482416,ownerId:253484265,baseBranch:'main',sourceSha:BASE,canaryPrNumber:2100,appId:77777777,installationId:88888888,iaaId:200,iaaLogin:'independent-iaa',canonSha256:digest(canon),identityAudience:'https://approved.example/github/identity',evidencePolicy,workflows:publisher.WORKFLOWS.map((workflow,index)=>({...structuredClone(workflow),id:10+index})),rulesetIds:{baseline:12682591,overlay:900,custody:901},nativeExpectedPayloads:{baseline:preview.baseline_candidate,overlay:preview.authoritative_overlay,custodyHeld:preview.custody_held,custodyOwnerWindow:preview.custody_owner_window},codeqlWorkflowId:555,codeqlJobNames:[...guard.CODEQL_JOBS],codeqlWorkflowSha256:digest(codeql),codeownersSha256:digest(codeowners),controlRecord:{prNumber:2200,headSha:CONTROL,reviewId:700,evidencePath:'.agent-admin/evidence/control.json',evidenceSha256:'0'.repeat(64)}};
  const configDigest=controls.configDigest(config);
  const evidenceFiles={};
  const cases=design.read().required_hosted_proofs.map((id,index)=>{
    const file='.agent-admin/evidence/case-'+index+'.json',bytes=Buffer.from(JSON.stringify({schema:'apgi-g2-observation-v1',case_id:id,config_sha256:configDigest,source_sha:BASE,observed_at:iso(now-120000),source_url:'https://github.com/APGI-cmy/maturion-isms/actions/runs/'+(index+1)}));
    evidenceFiles[file]=bytes;return {id,result:'observed-pass',artifact_path:file,artifact_sha256:digest(bytes)};
  });
  const inventoryPath='.agent-admin/evidence/inventory.json';evidenceFiles[inventoryPath]=Buffer.from(JSON.stringify({schema:'apgi-g2-observation-v1',case_id:'credential-inventory',config_sha256:configDigest,source_sha:BASE,observed_at:iso(now-120000),source_url:'https://github.com/APGI-cmy/maturion-isms/settings/installations'}));
  const controlEvidence=Buffer.from(JSON.stringify({schema:'apgi-g2-control-evidence-v1',phase:'supervised-release',config_sha256:configDigest,source_sha:BASE,cases,credential_inventory:{result:'observed-pass',artifact_path:inventoryPath,artifact_sha256:digest(evidenceFiles[inventoryPath])}}));
  evidenceFiles[config.controlRecord.evidencePath]=controlEvidence;config.controlRecord.evidenceSha256=digest(controlEvidence);
  const controlReview={id:700,state:'APPROVED',user:{id:253484265,login:'APGI-cmy'},commit_id:CONTROL,submitted_at:iso(now-60000).replace(/\.\d{3}Z$/,'Z'),body:JSON.stringify({schema:'apgi-g2-controls-v1',repository_id:1108482416,control_pr:2200,control_head:CONTROL,base_sha:BASE,config_sha256:configDigest,purpose:'supervised-release',expires_at:iso(now+3600000),evidence_path:config.controlRecord.evidencePath,evidence_sha256:config.controlRecord.evidenceSha256})};
  const review={id:400,state:'APPROVED',user:{id:200,login:'independent-iaa'},commit_id:HEAD,submitted_at:iso(now-30000).replace(/\.\d{3}Z$/,'Z'),body:'Current native release approval.'};
  const certificate={schema:'apgi-g2-admission-v1',repositoryId:1108482416,repository:REPO,prNumber:2100,headSha:HEAD,baseSha:BASE,epoch:BASE,sourceSha:BASE,canonSha256:config.canonSha256,appId:config.appId,installationId:config.installationId,iaaId:config.iaaId,iaaLogin:config.iaaLogin,admittedAt:iso(now-90000),reviewSubmittedAt:iso(now-120000),evidenceExpiresAt:iso(now+3600000),producerIds:[100],reviews:['gate','stop-and-fix'].map((role,index)=>({role,id:20+index,issuerId:200,submittedAt:iso(now-120000),expiresAt:iso(now+3600000),envelopeSha256:'d'.repeat(64),evidencePath:'.agent-admin/assurance/evidence.json',evidenceSha256:'e'.repeat(64)})),runs:config.workflows.map((workflow,index)=>({workflowId:workflow.id,path:workflow.path,runId:1000+index,attempt:1,runNumber:5,proofSha256:'d'.repeat(64),jobsSha256:'e'.repeat(64)})),assessmentSha256:'f'.repeat(64)};
  const checks=publisher.CONTEXTS.map((context,index)=>({id:100+index,name:context,app:{id:config.appId},head_sha:HEAD,status:'completed',conclusion:'success',completed_at:iso(now-70000),external_id:'g2:'+guard.hash(certificate)+':'+context,output:{summary:JSON.stringify({schema:'apgi-g2-check-v1',certificate,certificate_sha256:guard.hash(certificate)})}}));
  const repo={id:1108482416,full_name:REPO,private:false,visibility:'public',owner:{id:253484265,type:'User'},default_branch:'main',allow_auto_merge:false};
  const pr={number:2100,state:'open',draft:false,merged:false,merge_commit_sha:MERGE,commits:1,user:{id:100},head:{sha:HEAD},base:{sha:BASE,ref:'main',repo:{id:1108482416,full_name:REPO}},auto_merge:null};
  const controlPr={number:2200,state:'open',head:{sha:CONTROL},base:{sha:BASE,ref:'main',repo:{id:1108482416}}};
  const aggregate={number:2100,state:'OPEN',isDraft:false,headRefOid:HEAD,baseRefOid:BASE,reviewDecision:'APPROVED',mergeable:'MERGEABLE',mergeStateStatus:'CLEAN',autoMergeRequest:null};
  const collaborators=[{id:253484265,login:'APGI-cmy',type:'User',permissions:{admin:true,push:true}},{id:200,login:'independent-iaa',type:'User',permissions:{admin:false,push:true}},{id:100,login:'producer',type:'User',permissions:{admin:false,push:true}}];
  const rulesets=[['baseline',config.nativeExpectedPayloads.baseline],['overlay',config.nativeExpectedPayloads.overlay],['custody',config.nativeExpectedPayloads.custodyOwnerWindow]].map(([name,value])=>({...structuredClone(value),id:config.rulesetIds[name],source_type:'Repository',source:REPO}));
  const effective=rulesets.flatMap(rule=>rule.rules.map(value=>({...structuredClone(value),ruleset_id:rule.id,ruleset_source:REPO,ruleset_source_type:'Repository'})));
  const codeqlRun={id:600,workflow_id:555,run_number:8,run_attempt:1,head_sha:HEAD,repository:{id:1108482416},path:'.github/workflows/codeql.yml',name:'CodeQL',event:'pull_request',status:'completed',conclusion:'success',run_started_at:iso(now-30000),updated_at:iso(now-5000)};
  const jobs=guard.CODEQL_JOBS.map((name,index)=>({id:650+index,name,run_id:600,run_attempt:1,status:'completed',conclusion:'success'}));
  const analyses=['/language:javascript-typescript','/language:python'].map((category,index)=>({id:680+index,category,commit_sha:MERGE,tool:{name:'CodeQL'},created_at:iso(now-10000),analysis_key:'.github/workflows/codeql.yml:analyze',environment:JSON.stringify({language:category.slice('/language:'.length)}),ref:'refs/pull/2100/merge',error:''}));
  const commits=[{sha:HEAD,author:{id:100},committer:{id:100}}];
  const filesByCommit={[BASE]:{'.github/CODEOWNERS':codeowners,'.github/formal-evidence-policy.json':Buffer.from(JSON.stringify(evidencePolicy)),'governance/CANON_INVENTORY.json':canon,'.github/workflows/codeql.yml':codeql},[HEAD]:{'.github/workflows/codeql.yml':codeql},[CONTROL]:evidenceFiles};
  const trees={},blobs={},gitCommits={};
  const gitHash=bytes=>crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  for(const [commit,files] of Object.entries(filesByCommit)){
    const nested={};
    for(const [file,bytes] of Object.entries(files)){const parts=file.split('/');let current=nested;for(const part of parts.slice(0,-1))current=current[part]||(current[part]={});current[parts.at(-1)]=bytes;}
    let count=0;
    const build=node=>{const sha=digest(commit+':tree:'+count++).slice(0,40),tree=[];for(const [name,value] of Object.entries(node)){if(Buffer.isBuffer(value)){const id=gitHash(value);blobs[id]={sha:id,encoding:'base64',size:value.length,content:value.toString('base64')};tree.push({path:name,type:'blob',mode:'100644',sha:id,size:value.length});}else tree.push({path:name,type:'tree',mode:'040000',sha:build(value)});}trees[sha]={sha,truncated:false,tree};return sha;};
    gitCommits[commit]={sha:commit,tree:{sha:build(nested)}};
  }
  gitCommits[MERGE]={sha:MERGE,parents:[{sha:BASE},{sha:HEAD}]};
  const values={repo,pr,controlPr,aggregate,review,controlReview,checks,collaborators,rulesets,effective,codeqlRun,jobs,analyses,commits,alerts:[],trees,blobs,gitCommits};
  const api={serverNow:now,calls:[],async request(method,route){assert.equal(method,'GET');this.calls.push(route);let value;
    if(route===prefix)value=values.repo;
    else if(route===prefix+'/pulls/2100')value=values.pr;
    else if(route===prefix+'/pulls/2200')value=values.controlPr;
    else if(route===prefix+'/git/ref/heads/main')value={ref:'refs/heads/main',object:{type:'commit',sha:BASE}};
    else if(route===prefix+'/git/ref/pull/2100/merge')value={ref:'refs/pull/2100/merge',object:{type:'commit',sha:MERGE}};
    else if(route.startsWith(prefix+'/rulesets/'))value=values.rulesets.find(item=>item.id===Number(route.split('/').at(-1)));
    else if(route===prefix+'/rules/branches/main')value=values.effective;
    else if(route.startsWith(prefix+'/codeowners/errors'))value={errors:[]};
    else if(route==='/users/independent-iaa')value={id:200,login:'independent-iaa',type:'User'};
    else if(route===prefix+'/collaborators/independent-iaa/permission')value={user:{id:200,login:'independent-iaa'},permission:'write'};
    else if(route.startsWith(prefix+'/git/commits/'))value=values.gitCommits[route.split('/').at(-1)];
    else if(route.startsWith(prefix+'/git/trees/'))value=values.trees[route.split('/').at(-1)];
    else if(route.startsWith(prefix+'/git/blobs/'))value=values.blobs[route.split('/').at(-1)];
    else throw new Error('Unhandled GET fixture '+route);
    if(!value)throw new Error('Fixture identity missing '+route);return {value:structuredClone(value)};
  },async list(route){this.calls.push(route);let value;
    if(route===prefix+'/rulesets?includes_parents=true')value=values.rulesets;
    else if(route===prefix+'/collaborators?affiliation=all')value=values.collaborators;
    else if(route===prefix+'/pulls/2100/reviews')value=[values.review];
    else if(route===prefix+'/pulls/2200/reviews')value=[values.controlReview];
    else if(route===prefix+'/pulls/2100/commits')value=values.commits;
    else if(route.includes('/check-runs?'))value=values.checks;
    else if(route.includes('/actions/runs?'))value=[values.codeqlRun];
    else if(route.includes('/attempts/1/jobs'))value=values.jobs;
    else if(route.includes('/code-scanning/analyses?'))value=values.analyses;
    else if(route.includes('/code-scanning/alerts?'))value=values.alerts;
    else throw new Error('Unhandled list fixture '+route);
    return structuredClone(value);
  },async pullRequestGraphql(number){assert.equal(number,2100);return structuredClone(values.aggregate);}};
  return {config,api,values,certificate,now};
}
test('real validator and native/control evidence paths produce a read-only exact-candidate brief from authenticated API fixtures',async()=>{
  const f=fixture(),brief=await guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'});
  assert.equal(brief.eligible_for_owner_review,true);assert.equal(brief.merge_authorized,false);assert.equal(brief.activation_authorized,false);assert.equal(brief.live_authority,false);assert.equal(brief.headSha,HEAD);assert.equal(Date.parse(brief.expiresAt)-Date.parse(brief.observedAt),60000);
});
for(const [name,mutate] of [
  ['repository private',f=>f.values.repo.private=true],['auto merge enabled',f=>f.values.repo.allow_auto_merge=true],['PR auto merge pending',f=>f.values.pr.auto_merge={}],['cross PR certificate reuse',f=>f.values.pr.number=2101],['new candidate head',f=>f.values.pr.head.sha='d'.repeat(40)],['changed base epoch',f=>f.values.pr.base.sha='d'.repeat(40)],
  ['native aggregate rejection',f=>f.values.aggregate.reviewDecision='CHANGES_REQUESTED'],['native aggregate blocked code scanning',f=>f.values.aggregate.mergeStateStatus='BLOCKED'],['mergeability unknown',f=>f.values.aggregate.mergeable='UNKNOWN'],['native approval dismissed',f=>f.values.review.state='DISMISSED'],['native approval rejected',f=>f.values.review.state='CHANGES_REQUESTED'],['native approval wrong head',f=>f.values.review.commit_id=BASE],['native approval wrong login',f=>f.values.review.user.login='renamed-iaa'],
  ['duplicate App check',f=>f.values.checks.push(structuredClone(f.values.checks[0]))],['wrong App same name',f=>f.values.checks[0].app.id=15368],['App check cancelled',f=>f.values.checks[0].conclusion='cancelled'],['certificate tampered',f=>{const x=JSON.parse(f.values.checks[0].output.summary);x.certificate.prNumber=2101;f.values.checks[0].output.summary=JSON.stringify(x);}],
  ['no bypass overlay weakened',f=>f.values.rulesets[1].bypass_actors=[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'always'}]],['custody held',f=>f.values.rulesets[2].bypass_actors=[]],['unreported parent rule',f=>f.values.effective.push({type:'unexpected'})],['known producer is IAA',f=>f.values.commits[0].author.id=200],['unknown committer',f=>delete f.values.commits[0].committer],['incomplete commit enumeration',f=>f.values.pr.commits=2],
  ['CodeQL workflow failed',f=>f.values.codeqlRun.conclusion='failure'],['CodeQL run cancelled',f=>f.values.codeqlRun.conclusion='cancelled'],['CodeQL job skipped',f=>f.values.jobs[0].conclusion='skipped'],['latest scanning analysis failed',f=>f.values.analyses[0].error='scan failed'],['high CodeQL finding',f=>f.values.alerts.push({number:1,tool:{name:'CodeQL'},rule:{severity:'warning',security_severity_level:'high'}})],['error CodeQL finding',f=>f.values.alerts.push({number:1,tool:{name:'CodeQL'},rule:{severity:'error'}})],
  ['owner control review dismissed',f=>f.values.controlReview.state='DISMISSED'],['closed commissioning grant is not release authority',f=>{const x=JSON.parse(f.values.controlReview.body);x.purpose='closed-commissioning';f.values.controlReview.body=JSON.stringify(x);}],['control config digest changed',f=>f.config.codeownersSha256='f'.repeat(64)],
  ['unknown CodeQL severity',f=>f.values.alerts.push({number:1,tool:{name:'CodeQL'},rule:{}})],
  ['stale merge-ref analysis',f=>f.values.analyses[0].commit_sha=HEAD],['merge commit has wrong parents',f=>f.values.gitCommits[MERGE].parents[1].sha=CONTROL],['PR merge ref stale',f=>f.values.pr.merge_commit_sha=CONTROL],
  ['another workflow uploaded CodeQL analysis',f=>f.values.analyses[0].analysis_key='.github/workflows/untrusted.yml:upload'],['analysis matrix provenance changed',f=>f.values.analyses[0].environment='{}'],['analysis predates trusted run',f=>f.values.analyses[0].created_at=iso(f.now-86400000)],['missing CodeQL run timestamps',f=>delete f.values.codeqlRun.run_started_at],
])test('release inspection fails closed for '+name,async()=>{const f=fixture();mutate(f);await assert.rejects(()=>guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'}));});
test('an extra current diagnostic cancellation blocks even with successful CodeQL',async()=>{const f=fixture(),list=f.api.list.bind(f.api);f.api.list=async(route,key)=>route.includes('/actions/runs?')?[structuredClone(f.values.codeqlRun),{...structuredClone(f.values.codeqlRun),id:601,workflow_id:556,name:'Diagnostic',conclusion:'cancelled'}]:list(route,key);await assert.rejects(()=>guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'}),/diagnostic/);});
test('a symlink CODEOWNERS tree entry cannot be followed as a regular file',async()=>{const f=fixture();for(const tree of Object.values(f.values.trees))for(const item of tree.tree)if(item.path==='CODEOWNERS')item.mode='120000';await assert.rejects(()=>guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'}),/symlink|nonregular|Missing/);});
test('the second snapshot catches a native review race after the first complete observation',async()=>{const f=fixture(),query=f.api.pullRequestGraphql.bind(f.api);let count=0;f.api.pullRequestGraphql=async(number)=>{const value=await query(number);if(++count===2)value.reviewDecision='CHANGES_REQUESTED';return value;};await assert.rejects(()=>guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'}));});
test('historical admitted certificate does not expire merely because now advances',async()=>{const f=fixture();f.certificate.admittedAt=iso(f.now-3*86400000);f.certificate.reviewSubmittedAt=iso(f.now-3*86400000-120000);f.certificate.evidenceExpiresAt=iso(f.now-2*86400000);for(const record of f.certificate.reviews){record.submittedAt=f.certificate.reviewSubmittedAt;record.expiresAt=f.certificate.evidenceExpiresAt;}for(const check of f.values.checks){check.external_id='g2:'+guard.hash(f.certificate)+':'+check.name;check.output.summary=JSON.stringify({schema:'apgi-g2-check-v1',certificate:f.certificate,certificate_sha256:guard.hash(f.certificate)});}assert.equal((await guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'})).eligible_for_owner_review,true);});
test('future-dated admission cannot be accepted as historical authority even with internally valid certificate hashes',async()=>{const f=fixture();for(const field of ['admittedAt','reviewSubmittedAt','evidenceExpiresAt'])f.certificate[field]=iso(Date.parse(f.certificate[field])+3*86400000);for(const record of f.certificate.reviews){record.submittedAt=iso(Date.parse(record.submittedAt)+3*86400000);record.expiresAt=iso(Date.parse(record.expiresAt)+3*86400000);}for(const check of f.values.checks){check.external_id='g2:'+guard.hash(f.certificate)+':'+check.name;check.output.summary=JSON.stringify({schema:'apgi-g2-check-v1',certificate:f.certificate,certificate_sha256:guard.hash(f.certificate)});}await assert.rejects(()=>guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'}),/provider clock|chronology/);});
test('transport permits only GET and its fixed GraphQL query; rejects a mutation before network',async()=>{let called=0;const api=new guard.ReadOnlyGitHubApi({token:'fake',fetchImpl:async()=>{called++;throw new Error('should not fetch');}});for(const method of ['POST','PATCH','PUT','DELETE'])await assert.rejects(()=>api.request(method,'/repos/'+REPO));for(const route of ['//attacker.invalid','/repos/../private','/repos/%2e%2e/private','/repos/a\\b'])await assert.rejects(()=>api.request('GET',route));assert.equal(called,0);});
test('the low-level credential-bearing transport is private, not an exported arbitrary URL/method escape',()=>{let called=0;const api=new guard.ReadOnlyGitHubApi({token:'fake',fetchImpl:async()=>{called++;}});assert.equal(api.response,undefined);assert.throws(()=>api.response('https://attacker.invalid',{method:'POST',body:'mutation'}));assert.equal(called,0);});
test('GET transport rejects missing clocks, redirects/API errors and oversized bodies without exposing credentials',async()=>{for(const response of [{ok:false,status:403,headers:new Headers(),body:[]},{ok:true,status:200,headers:new Headers({'date':'invalid'}),body:[]},{ok:true,status:200,headers:new Headers({'date':new Date().toUTCString(),'content-length':'999999999'}),body:[]}]){const api=new guard.ReadOnlyGitHubApi({token:'secret-test-value',fetchImpl:async(url,options)=>{assert.equal(url,'https://api.github.com/repos/'+REPO);assert.equal(options.redirect,'error');return response;}});await assert.rejects(()=>api.request('GET','/repos/'+REPO),error=>!error.message.includes('secret-test-value'));}});
test('upstream transport exceptions cannot print token or provider response details',async()=>{const api=new guard.ReadOnlyGitHubApi({token:'secret-test-value',fetchImpl:async()=>{throw new Error('Upstream included secret-test-value');}});await assert.rejects(()=>api.request('GET','/repos/'+REPO),error=>!error.message.includes('secret-test-value'));});
test('brief lifetime is bounded by the authenticated owner control grant, not only 60 seconds',async()=>{const f=fixture(),value=JSON.parse(f.values.controlReview.body);value.expires_at=iso(f.now+10000);f.values.controlReview.body=JSON.stringify(value);const brief=await guard.inspectRelease({api:f.api,config:f.config,number:2100,token:'fake-test-only'});assert.equal(Date.parse(brief.expiresAt)-Date.parse(brief.observedAt),10000);});
test('bounded pagination rejects an unending link rather than silently accepting partial rules',async()=>{let pages=0;const api=new guard.ReadOnlyGitHubApi({token:'fake'});api.request=async()=>{pages++;return {value:[],hasNext:true};};await assert.rejects(()=>api.list('/repos/'+REPO+'/rulesets',null),/pagination/);assert.equal(pages,12);});
test('pagination does not accept a missing next link when a reported total remains incomplete',async()=>{const api=new guard.ReadOnlyGitHubApi({token:'fake'});api.request=async()=>({value:{total_count:2,check_runs:[{id:1}]},hasNext:false});await assert.rejects(()=>api.list('/repos/'+REPO+'/commits/'+HEAD+'/check-runs','check_runs'),/incomplete/);});
test('local configuration cannot be a directory/symlink and an unprovisioned template blocks',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'g2-release-guard-'));try{const file=path.join(dir,'unprovisioned.json');fs.writeFileSync(file,'{"appId":null}');assert.throws(()=>guard.loadConfig(dir));assert.throws(()=>guard.loadConfig(file));}finally{assert.equal(path.dirname(dir),os.tmpdir());fs.rmSync(dir,{recursive:true,force:true});}});
test('CLI has no apply, merge, token-provisioning or activate option',()=>{const file=path.join(__dirname,'formal-release-guard.cjs');for(const flag of ['--merge','--apply','--activate','--create-token'])assert.notEqual(spawnSync(process.execPath,[file,flag],{encoding:'utf8'}).status,0);});
module.exports={fixture};
