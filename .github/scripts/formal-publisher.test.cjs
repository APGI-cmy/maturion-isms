'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const runtime=require('./formal-publisher.cjs');
const identityRuntime=require('./formal-publisher-identity.cjs');
const hostRuntime=require('./formal-publisher-host.cjs');
const SOURCE='a'.repeat(40),HEAD='b'.repeat(40),SECRET='fixture-webhook-secret-never-a-real-credential';
function config(){return {repository:'APGI-cmy/maturion-isms',repositoryId:1108482416,ownerId:253484265,appId:7654321,installationId:8765432,probePrNumber:2091,sourceSha:SOURCE,baseBranch:'main',mode:'probe',identityAudience:'https://publisher.example.invalid/github/identity',canonSha256:'c'.repeat(64),evidencePolicy:{schema_version:1,repository:'APGI-cmy/maturion-isms',repository_id:1108482416,cs2_user_id:253484265,codexadvisor_user_ids:[],iaa_user_ids:[77],maximum_review_age_seconds:86400,allow_cs2_direct_agent_contract_action:false},workflows:runtime.WORKFLOWS.map((item,index)=>({...structuredClone(item),id:index+101}))};}
function pr(){return {number:2091,user:{id:88},state:'open',draft:false,head:{sha:HEAD,repo:{id:555}},base:{sha:SOURCE,ref:'main',repo:{id:1108482416,full_name:'APGI-cmy/maturion-isms'}}};}
function run(workflow,index){return {id:1001+index,run_number:10,run_attempt:1,repository:{id:1108482416},workflow_id:workflow.id,path:workflow.path,name:workflow.name,event:'pull_request_target',head_sha:HEAD,status:'completed',conclusion:'success',run_started_at:'2099-01-01T00:00:00Z',pull_requests:[{number:2091,head:{sha:HEAD},base:{sha:SOURCE,repo:{id:1108482416}}}]};}
function jobs(workflow,current){return [...workflow.requiredJobs,...workflow.optionalJobs].map((name,index)=>({id:current.id*100+index,run_id:current.id,run_attempt:current.run_attempt,name,status:'completed',conclusion:workflow.optionalJobs.includes(name)?'skipped':'success'}));}
function memory(){return {value:{version:3,deliveries:{},prs:{},proofs:{},events:{},dirty:false},writes:0,save(){this.writes++;}};}
function webhook(event='workflow_run',changes={}){
  const payload={repository:{id:1108482416,full_name:'APGI-cmy/maturion-isms'},installation:{id:8765432},action:'completed',workflow_run:{pull_requests:[{number:2091}]},pull_request:{number:2091},...changes};
  const raw=Buffer.from(JSON.stringify(payload));
  return {raw,headers:{'x-github-event':event,'x-github-delivery':crypto.randomUUID(),'x-hub-signature-256':'sha256='+crypto.createHmac('sha256',SECRET).update(raw).digest('hex')}};
}
function fixture(){
  const settings=config(),state=memory(),currentPr=pr(),runs=settings.workflows.map(run),jobSets=settings.workflows.map((item,index)=>jobs(item,runs[index]));
  const writes=[],reads=[],existing=[];let nextId=4000;
  const reviews=[{id:100,user:{id:77},state:'APPROVED',commit_id:HEAD,submitted_at:new Date(Date.now()-30000).toISOString(),body:JSON.stringify({schema:'apgi-formal-evidence-v1',repository:settings.repository,pr_number:2091,head_sha:HEAD,base_sha:SOURCE,canon_sha256:settings.canonSha256,conclusion:'ASSURANCE-TOKEN',roles:['gate','stop-and-fix'],expires_at:new Date(Date.now()+3600000).toISOString()})}];
  settings.workflows.forEach((workflow,index)=>{const current=runs[index];state.value.proofs[[workflow.id,current.id,current.run_attempt].join(':')]={workflowId:workflow.id,runId:current.id,attempt:current.run_attempt,source:SOURCE,path:workflow.path,prNumber:2091,headSha:HEAD,baseSha:SOURCE};});
  const api={
    serverNow:Date.now(),
    async request(method,route,token,body){
      assert.equal(token,'fixture-installation-token');reads.push({method,route});
      if(method==='GET'&&route.endsWith('/pulls/2091'))return {value:structuredClone(currentPr)};
      if(method==='GET'&&/\/actions\/runs\/\d+$/.test(route)){
        const found=runs.find(item=>route.endsWith('/'+item.id));assert.ok(found);return {value:structuredClone(found)};
      }
      if(['PATCH','POST'].includes(method)&&/\/check-runs(?:\/\d+)?$/.test(route)){
        writes.push({method,route,body:structuredClone(body)});
        const id=method==='POST'?++nextId:Number(route.split('/').at(-1));
        const old=existing.find(check=>check.id===id);
        const result={...(old||{}),...body,id,app:{id:settings.appId},head_sha:body.head_sha||old?.head_sha||HEAD};
        if(old)Object.assign(old,result);else existing.push(result);return {value:structuredClone(result)};
      }
      assert.fail('Unexpected request '+method+' '+route);
    },
    async list(route,key,token){
      assert.equal(token,'fixture-installation-token');reads.push({method:'LIST',route});
      if(key==='workflow_runs'){const id=Number(/workflows\/(\d+)/.exec(route)[1]);return structuredClone(runs.filter(item=>item.workflow_id===id));}
      if(key==='jobs'){const match=/runs\/(\d+)\/attempts\/(\d+)/.exec(route),index=runs.findIndex(item=>item.id===Number(match[1]));assert.equal(Number(match[2]),runs[index].run_attempt);return structuredClone(jobSets[index]);}
      if(key==='check_runs'){const head=/commits\/([a-f0-9]+)/.exec(route)[1];return structuredClone(existing.filter(check=>check.head_sha===head));}
      if(key===null&&route.endsWith('/reviews'))return structuredClone(reviews);
      assert.fail('Unexpected list '+route);
    }
  };
  const publisher=new runtime.Publisher({config:settings,api,state,privateKey:'fixture-unused',webhookSecret:SECRET,tokenFactory:async()=> 'fixture-installation-token'});
  return {settings,state,currentPr,runs,jobSets,reviews,writes,reads,existing,api,publisher};
}
async function send(f,event='workflow_run',changes={}){const message=webhook(event,changes);return f.publisher.handle(message.raw,message.headers);}
function addPassed(f,name=runtime.CONTEXTS[0]){f.existing.push({id:9000+f.existing.length,name,head_sha:HEAD,app:{id:f.settings.appId},status:'completed',conclusion:'success'});}

test('unprovisioned manifest and arbitrary policy cannot configure authority',()=>{
  for(const mutation of [x=>x.appId=null,x=>x.appId=15368,x=>x.repository='other/repo',x=>x.repositoryId=1,x=>x.ownerId=1,x=>x.sourceSha='main',x=>x.installationId=null,x=>x.baseBranch='evil',x=>x.workflows[0].requiredJobs=[],x=>x.workflows[0].id=x.workflows[1].id]){
    const value=config();mutation(value);assert.throws(()=>runtime.validateConfig(value));
  }
  assert.equal(runtime.validateConfig(config()).mode,'probe');
});
test('enforce is hard disabled even with approval-shaped booleans',()=>{
  const value=config();value.mode='enforce';value.enforcementApproval={allHostedProofsPassed:true,notificationGapDisposition:'owner-approved-hosted-evidence',recordId:'A4-fictional',reviewedSourceSha:SOURCE,hostedEvidenceSha256:'c'.repeat(64)};
  assert.throws(()=>runtime.validateConfig(value),/cancellation race/);
});
test('raw-body signature authenticates exact bytes and rejects routing and parsing confusion',()=>{
  const message=webhook();assert.equal(runtime.verifyWebhook(message.raw,message.headers,SECRET).event,'workflow_run');
  for(const mutation of [x=>x.raw=Buffer.concat([x.raw,Buffer.from(' ')]),x=>x.headers['x-hub-signature-256']='sha256=aa',x=>x.headers['x-github-event']='issue_comment',x=>x.headers['x-github-delivery']='../escape']){
    const changed={raw:message.raw,headers:{...message.headers}};mutation(changed);assert.throws(()=>runtime.verifyWebhook(changed.raw,changed.headers,SECRET));
  }
  assert.throws(()=>runtime.verifyWebhook(Buffer.alloc(1024*1024+1),message.headers,SECRET));
  assert.throws(()=>runtime.verifyWebhook(message.raw,message.headers,'short'));
});
test('valid completed exact-source workflows publish only probe names with provenance',async()=>{
  const f=fixture();await send(f);
  assert.equal(f.writes.length,4);assert.ok(f.writes.every(item=>item.body.name.startsWith('formal-gate-probe/')&&item.body.conclusion==='success'));
  assert.ok(f.writes.every(item=>JSON.parse(item.body.output.summary).head===HEAD));
  assert.equal(f.state.value.dirty,false);assert.ok(f.state.writes>4);
});
for(const [name,mutation] of [
  ['failed run',f=>f.runs[0].conclusion='failure'],['cancelled rerun',f=>{f.runs[0].conclusion='cancelled';f.runs[0].run_attempt=2;}],['in-progress rerun',f=>f.runs[0].status='in_progress'],
  ['wrong event',f=>f.runs[0].event='pull_request'],['base substituted for API head',f=>f.runs[0].head_sha=SOURCE],['missing signed source proof',f=>f.state.value.proofs={}],['wrong signed source proof',f=>Object.values(f.state.value.proofs)[0].source=HEAD],['wrong workflow path',f=>f.runs[0].path='.github/workflows/evil.yml'],['wrong repository',f=>f.runs[0].repository.id=123],
  ['wrong PR head association',f=>f.runs[0].pull_requests[0].head.sha='c'.repeat(40)],['wrong base association',f=>f.runs[0].pull_requests[0].base.sha='c'.repeat(40)],['missing association',f=>f.runs[0].pull_requests=[]],
  ['missing required job',f=>f.jobSets[0].pop()],['duplicate required job',f=>f.jobSets[0][1].name=f.jobSets[0][0].name],['skipped required job',f=>f.jobSets[0][0].conclusion='skipped'],['cancelled required job',f=>f.jobSets[0][0].conclusion='cancelled'],
  ['wrong job attempt',f=>f.jobSets[0][0].run_attempt=2],['wrong job run',f=>f.jobSets[0][0].run_id=55],['unknown extra job',f=>f.jobSets[0].push({name:'evil',id:99,run_id:f.runs[0].id,run_attempt:1,status:'completed',conclusion:'success'})],
  ['failed optional job',f=>f.jobSets[1].at(-1).conclusion='failure'],['draft PR',f=>f.currentPr.draft=true],['closed PR',f=>f.currentPr.state='closed'],['unpinned base',f=>f.currentPr.base.sha='c'.repeat(40)]
])test(name+' never creates a passing probe',async()=>{
  const f=fixture();mutation(f);await send(f);assert.equal(f.writes.length,4);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('same-name checks from a wrong App are never trusted, altered or reused',async()=>{
  const f=fixture();f.existing.push({id:200,name:runtime.CONTEXTS[0],head_sha:HEAD,app:{id:15368},conclusion:'success'});await send(f);
  assert.equal(f.existing.find(item=>item.id===200).conclusion,'success');assert.ok(f.writes.every(item=>item.route!=='/repos/APGI-cmy/maturion-isms/check-runs/200'));
});
test('old formal success is invalidated before any replacement probe is published',async()=>{
  const f=fixture();runtime.CONTEXTS.forEach(name=>addPassed(f,name));f.runs[0].conclusion='cancelled';await send(f);
  assert.ok(f.writes.slice(0,4).every(item=>item.body.conclusion==='failure'&&!item.body.name));assert.ok(f.writes.slice(4).every(item=>item.body.name.startsWith('formal-gate-probe/')));
  assert.ok(f.existing.filter(item=>runtime.CONTEXTS.includes(item.name)).every(item=>item.conclusion==='failure'));
});
test('review dismissal invalidates and requires newly started runs, not old complete jobs',async()=>{
  const f=fixture();await send(f);f.runs.forEach(item=>item.run_started_at='2020-01-01T00:00:00Z');f.writes.length=0;
  await send(f,'pull_request_review',{action:'dismissed'});assert.equal(f.state.value.prs['2091'].eligible,false);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
  f.writes.length=0;await send(f);assert.equal(f.state.value.prs['2091'].eligible,false);
  f.runs.forEach(item=>item.run_started_at='2099-01-01T00:00:00Z');await send(f);assert.equal(f.state.value.prs['2091'].eligible,true);
});
test('completed delivery replay is idempotent, failed pending delivery is retryable',async()=>{
  const f=fixture(),message=webhook();await f.publisher.handle(message.raw,message.headers);const before=f.writes.length;
  assert.deepEqual(await f.publisher.handle(message.raw,message.headers),{duplicate:true});assert.equal(f.writes.length,before);
  f.state.value.deliveries[message.headers['x-github-delivery']]='pending';f.state.value.dirty=true;await f.publisher.handle(message.raw,message.headers);assert.ok(f.writes.length>before);
});
test('out-of-order webhook does not override the current API failure',async()=>{
  const f=fixture();f.runs[0].conclusion='cancelled';await send(f,'workflow_run',{action:'completed',workflow_run:{conclusion:'success',run_attempt:1,pull_requests:[{number:2091}]}});
  assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('run-attempt regression is rejected after invalidation',async()=>{
  const f=fixture();f.runs.forEach((item,index)=>{item.run_attempt=2;f.jobSets[index].forEach(job=>job.run_attempt=2);f.state.value.proofs[[f.settings.workflows[index].id,item.id,2].join(':')]={source:SOURCE,path:f.settings.workflows[index].path,prNumber:2091,headSha:HEAD,baseSha:SOURCE};});await send(f);
  f.runs[0].run_attempt=1;await assert.rejects(()=>send(f),/regressed/);assert.equal(f.state.value.dirty,true);
});
test('PR race at final refresh blocks every result',async()=>{
  const f=fixture(),original=f.api.request.bind(f.api);let count=0;
  f.api.request=async(...args)=>{const result=await original(...args);if(args[0]==='GET'&&args[1].endsWith('/pulls/2091')&&++count===2)result.value.head.sha='c'.repeat(40);return result;};
  await send(f);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('attempt race at final refresh blocks every result',async()=>{
  const f=fixture(),original=f.api.request.bind(f.api);let count=0;
  f.api.request=async(...args)=>{const result=await original(...args);if(args[0]==='GET'&&args[1].endsWith('/actions/runs/1001')&&++count===2)result.value.run_attempt++;return result;};
  await send(f);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('cross-repository and cross-installation signed webhooks do no API work',async()=>{
  for(const change of [{repository:{id:12,full_name:'wrong/repo'}},{installation:{id:999}}]){
    const f=fixture();await assert.rejects(()=>send(f,'workflow_run',change));assert.equal(f.reads.length,0);assert.equal(f.writes.length,0);
  }
});
test('ordinary check update loop is ignored; rerequest invalidates and requires fresh runs',async()=>{
  const f=fixture();assert.deepEqual(await send(f,'check_run',{action:'completed',check_run:{pull_requests:[{number:2091}]}}),{ignored:true});assert.equal(f.reads.length,0);
  f.runs.forEach(item=>item.run_started_at='2020-01-01T00:00:00Z');await send(f,'check_run',{action:'rerequested',check_run:{pull_requests:[{number:2091}]}});assert.equal(f.state.value.prs['2091'].eligible,false);
});
test('periodic reconciliation invalidates a previously complete cancelled run',async()=>{
  const f=fixture();await send(f);f.runs[0].conclusion='cancelled';f.writes.length=0;assert.deepEqual(await f.publisher.reconcileAll(),{reconciled:1});assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('dirty restart invalidates all tracked PR state before considering new success',async()=>{
  const f=fixture();await send(f);f.state.value.dirty=true;f.runs.forEach(item=>item.run_started_at='2020-01-01T00:00:00Z');f.writes.length=0;
  await f.publisher.reconcileAll();assert.equal(f.state.value.prs['2091'].eligible,false);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('serialized webhook processing never overlaps API reconciliations',async()=>{
  const f=fixture(),original=f.api.request.bind(f.api);let active=0,maximum=0;
  f.api.request=async(...args)=>{active++;maximum=Math.max(maximum,active);await new Promise(resolve=>setTimeout(resolve,1));try{return await original(...args);}finally{active--;}};
  await Promise.all([send(f),send(f),send(f)]);assert.equal(maximum,1);
});
test('network/API publication failure leaves durable dirty state, never fabricated completion',async()=>{
  const f=fixture();f.api.request=async()=>{throw new Error('fixture network failure');};await assert.rejects(()=>send(f));assert.equal(f.state.value.dirty,true);assert.equal(Object.values(f.state.value.deliveries)[0],'pending');
});
test('GitHub HTTP wrapper pins host, disallows redirects and bounds response size',async()=>{
  let observed;const api=new runtime.GitHubApi({fetchImpl:async(url,options)=>{observed={url,options};return new Response(JSON.stringify({ok:true}),{status:200,headers:{date:new Date().toUTCString()}});}});
  assert.deepEqual((await api.request('GET','/app','fixture-token')).value,{ok:true});assert.equal(observed.url,'https://api.github.com/app');assert.equal(observed.options.redirect,'error');
  for(const route of ['https://evil.invalid','//evil.invalid','/a/../b','/app\r\nX: injected','/a\\b'])await assert.rejects(()=>api.request('GET',route,'fixture-token'));
  const huge=new runtime.GitHubApi({fetchImpl:async()=>new Response('x'.repeat(1024*1024+1),{status:200})});await assert.rejects(()=>huge.request('GET','/app','fixture-token'),/bound/);
});
test('pagination does not silently accept truncated results',async()=>{
  const api=new runtime.GitHubApi();let calls=0;api.request=async()=>{calls++;return {value:{jobs:[]},hasNext:true};};await assert.rejects(()=>api.list('/jobs','jobs','fixture-token'),/pagination/);assert.equal(calls,10);
});
test('App JWT is short-lived RS256 and contains no private key material',()=>{
  const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});const pem=privateKey.export({format:'pem',type:'pkcs8'});const jwt=runtime.createJwt(123,pem,1800000000000),[header,payload,signature]=jwt.split('.');
  const value=JSON.parse(Buffer.from(payload,'base64url'));assert.equal(value.iss,123);assert.equal(value.exp-value.iat,540);assert.equal(crypto.verify('RSA-SHA256',Buffer.from(header+'.'+payload),publicKey,Buffer.from(signature,'base64url')),true);assert.doesNotMatch(jwt,/PRIVATE KEY/);
});
test('permission validation rejects extra grants and wrong access levels',()=>{
  runtime.validatePermissions({...runtime.PERMISSIONS});for(const changed of [{...runtime.PERMISSIONS,contents:'write'},{...runtime.PERMISSIONS,actions:'write'},{checks:'write'}])assert.throws(()=>runtime.validatePermissions(changed));
});
test('installation token is requested for exactly one repository and verifies returned identity',async()=>{
  const {privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),pem=privateKey.export({format:'pem',type:'pkcs8'}),settings=config(),calls=[];
  const api={async request(method,route,token,body){calls.push({method,route,body});if(route==='/app')return {value:{id:settings.appId,permissions:runtime.PERMISSIONS}};
    if(route.endsWith('/access_tokens'))return {value:{token:'fixture-issued-token',expires_at:new Date(Date.now()+3500000).toISOString(),permissions:runtime.PERMISSIONS}};
    return {value:{id:settings.installationId,app_id:settings.appId,account:{id:settings.ownerId},repository_selection:'selected',suspended_at:null,permissions:runtime.PERMISSIONS}};},async list(){return [{id:settings.repositoryId,full_name:settings.repository}];}};
  assert.equal(await runtime.installationToken(api,settings,pem),'fixture-issued-token');assert.deepEqual(calls.at(-1).body.repository_ids,[settings.repositoryId]);assert.deepEqual(calls.at(-1).body.permissions,{actions:'read',checks:'write',pull_requests:'read'});
  api.list=async()=>[{id:1,full_name:'wrong/repo'}];await assert.rejects(()=>runtime.installationToken(api,settings,pem),/scope/);
});
test('durable state is exclusive, dirty at startup, and survives restart without claiming completion',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'isms-publisher-state-'));let state;
  try{state=new runtime.DiskState(directory);assert.equal(state.value.dirty,true);assert.throws(()=>new runtime.DiskState(directory));state.value.prs['2091']={head:HEAD};state.save();state.close();state=new runtime.DiskState(directory);assert.equal(state.recoveryRequired,true);assert.equal(state.value.prs['2091'].head,HEAD);}
  finally{if(state)state.close();assert.equal(path.dirname(directory),path.resolve(os.tmpdir()));assert.ok(path.basename(directory).startsWith('isms-publisher-state-'));fs.rmSync(directory,{recursive:true,force:true});}
});
test('timer rejects an unbounded or ineffective polling interval',()=>{
  for(const intervalMs of [0,999,60001,Infinity])assert.throws(()=>runtime.startReconciler({reconcileAll:async()=>{}},{intervalMs}));
  const stop=runtime.startReconciler({reconcileAll:async()=>{}},{intervalMs:1000});stop();
});
test('review expiry is checked without a webhook and again at final API refresh',async()=>{
  const f=fixture();await send(f);const value=JSON.parse(f.reviews[0].body);value.expires_at=new Date(Date.now()-1).toISOString();f.reviews[0].body=JSON.stringify(value);f.writes.length=0;
  await f.publisher.reconcileAll();assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
  const race=fixture(),original=race.api.list.bind(race.api);let calls=0;const envelope=JSON.parse(race.reviews[0].body);envelope.expires_at=new Date(Date.now()+30000).toISOString();race.reviews[0].body=JSON.stringify(envelope);
  race.api.list=async(...args)=>{const result=await original(...args);if(args[0].endsWith('/reviews')&&++calls===2)race.api.serverNow=Date.now()+31000;return result;};
  await send(race);assert.ok(race.writes.every(item=>item.body.conclusion==='failure'));
});
test('periodic review dismissal is discovered without relying on webhook delivery',async()=>{
  const f=fixture();await send(f);f.reviews[0].state='DISMISSED';f.writes.length=0;await f.publisher.reconcileAll();assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('review digest change requires new runs even when every old run remains successful',async()=>{
  const f=fixture();await send(f);f.runs.forEach(item=>item.run_started_at='2020-01-01T00:00:00Z');const value=JSON.parse(f.reviews[0].body);value.expires_at=new Date(Date.now()+3500000).toISOString();f.reviews[0].body=JSON.stringify(value);f.writes.length=0;
  await f.publisher.reconcileAll();assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('fast acknowledgement follows durable enqueue and does not wait for provider API',async()=>{
  const f=fixture(),message=webhook();let release;f.publisher.tokenFactory=()=>new Promise(resolve=>{release=resolve;});
  assert.deepEqual(f.publisher.enqueue(message.raw,message.headers),{queued:true});assert.ok(f.state.writes>0);assert.equal(Object.keys(f.state.value.events).length,1);assert.equal(f.writes.length,0);
  await new Promise(resolve=>setImmediate(resolve));assert.equal(typeof release,'function');release('fixture-installation-token');await f.publisher.queue;assert.equal(Object.keys(f.state.value.events).length,0);
});
test('durable pending event for a previously unknown PR is recovered after a token outage',async()=>{
  const f=fixture(),message=webhook();f.publisher.tokenFactory=async()=>{throw new Error('fixture token outage');};f.publisher.enqueue(message.raw,message.headers);await f.publisher.queue;
  assert.equal(Object.keys(f.state.value.events).length,1);assert.equal(Object.keys(f.state.value.prs).length,0);
  f.publisher.tokenFactory=async()=> 'fixture-installation-token';await f.publisher.recoverQueued();assert.equal(Object.keys(f.state.value.events).length,0);assert.equal(f.state.value.deliveries[message.headers['x-github-delivery']],'complete');
});
test('ignored invalidation response is rejected before a replacement success',async()=>{
  const f=fixture();addPassed(f);const original=f.api.request.bind(f.api);f.api.request=async(...args)=>{const response=await original(...args);if(args[0]==='PATCH')response.value.conclusion='success';return response;};
  await assert.rejects(()=>send(f),/invalidation/);assert.ok(f.writes.every(item=>!item.body.name));
});
test('PATCH never sends immutable head_sha and verifies provider conclusion',async()=>{
  const f=fixture();await send(f);f.writes.length=0;await send(f);assert.ok(f.writes.every(item=>item.method!=='PATCH'||!Object.hasOwn(item.body,'head_sha')));
  const original=f.api.request.bind(f.api);f.api.request=async(...args)=>{const response=await original(...args);if(args[3]?.name)response.value.conclusion='neutral';return response;};await assert.rejects(()=>send(f),/Published check identity/);
});
test('a signed source proof for another PR sharing the same head is rejected',async()=>{
  const f=fixture();Object.values(f.state.value.proofs).forEach(proof=>proof.prNumber=2092);await send(f);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
const oidcKeys=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
function oidcFixture(mutate=()=>{}){
  const settings=config(),now=Math.floor(Date.now()/1000),workflow=settings.workflows[0];
  const claims={iss:'https://token.actions.githubusercontent.com',aud:identityRuntime.boundAudience(settings.identityAudience,{prNumber:2091,headSha:HEAD,baseSha:SOURCE,runId:1001,attempt:1}),iat:now-5,nbf:now-5,exp:now+295,workflow_ref:settings.repository+'/'+workflow.path+'@refs/heads/main',workflow_sha:SOURCE,repository:settings.repository,repository_id:String(settings.repositoryId),repository_owner_id:String(settings.ownerId),event_name:'pull_request_target',sub:'repo:'+settings.repository+':ref:refs/heads/main',run_id:'1001',run_attempt:'1',jti:crypto.randomUUID()};
  const header={alg:'RS256',kid:'fixture-github-key',typ:'JWT'};mutate(claims,header);
  const text=Buffer.from(JSON.stringify(header)).toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url');
  const token=text+'.'+crypto.sign('RSA-SHA256',Buffer.from(text),oidcKeys.privateKey).toString('base64url');
  const jwk={...oidcKeys.publicKey.export({format:'jwk'}),kid:'fixture-github-key',alg:'RS256',use:'sig'};let requests=0;
  const verifier=new runtime.OidcVerifier({fetchImpl:async(url,options)=>{requests++;assert.equal(url,'https://token.actions.githubusercontent.com/.well-known/jwks');assert.equal(options.redirect,'error');return new Response(JSON.stringify({keys:[jwk]}),{status:200,headers:{date:new Date().toUTCString()}});}});
  return {settings,claims,token,verifier,requests:()=>requests};
}
test('signed OIDC claims bind protected source and exact triggering PR/head/base/run/attempt',async()=>{
  const f=oidcFixture(),proof=await f.verifier.verify(f.token,f.settings);assert.equal(proof.prNumber,2091);assert.equal(proof.source,SOURCE);assert.equal(proof.headSha,HEAD);assert.equal(proof.runId,1001);assert.equal(f.requests(),1);
  await f.verifier.verify(f.token,f.settings);assert.equal(f.requests(),1);
});
for(const [name,mutation] of [
  ['wrong issuer',claims=>claims.iss='https://evil.invalid'],['wrong audience',claims=>claims.aud='https://evil.invalid/github/identity'],['wrong owner',claims=>claims.repository_owner_id='123'],['wrong repository ID',claims=>claims.repository_id='123'],['wrong workflow source',claims=>claims.workflow_sha=HEAD],['head-side workflow ref',claims=>claims.workflow_ref=claims.workflow_ref.replace('@refs/heads/main','@refs/heads/evil')],['wrong event',claims=>claims.event_name='pull_request'],['expired token',claims=>claims.exp=Math.floor(Date.now()/1000)-1],['future token',claims=>claims.iat=Math.floor(Date.now()/1000)+1000],['unbounded lifetime',claims=>claims.exp+=1000],['wrong run',claims=>claims.run_id='2222'],['wrong attempt',claims=>claims.run_attempt='2'],['wrong signed base',claims=>claims.aud=claims.aud.replace('base='+SOURCE,'base='+HEAD)],['unsigned algorithm',(_,header)=>header.alg='none'],['unknown key',(_,header)=>header.kid='unknown'],['untrusted subject',claims=>claims.sub='repo:other/repo:ref:refs/heads/main']
])test('OIDC rejects '+name,async()=>{const f=oidcFixture(mutation);await assert.rejects(()=>f.verifier.verify(f.token,f.settings));});
test('OIDC accepts the explicitly bound immutable-ID subject format',async()=>{
  const f=oidcFixture(claims=>claims.sub='repo:APGI-cmy@253484265/maturion-isms@1108482416:ref:refs/heads/main');assert.equal((await f.verifier.verify(f.token,f.settings)).source,SOURCE);
});
test('tampered JWT signature and algorithm confusion never authenticate',async()=>{
  const f=oidcFixture();const pieces=f.token.split('.');pieces[1]=Buffer.from(JSON.stringify({...f.claims,workflow_sha:HEAD})).toString('base64url');await assert.rejects(()=>f.verifier.verify(pieces.join('.'),f.settings));
});
test('identity receipt persists verified claims without storing the raw token',async()=>{
  const proofFixture=oidcFixture(),f=fixture();f.publisher.oidcVerifier=proofFixture.verifier;await f.publisher.acceptIdentity(proofFixture.token);
  const recorded=f.state.value.proofs['101:1001:1'];assert.equal(recorded.prNumber,2091);assert.equal(JSON.stringify(recorded).includes(proofFixture.token),false);
});
test('proof emitter binds event PR identity in the issuer-signed audience without printing credentials',async()=>{
  const calls=[],eventData={repository:{id:1108482416,full_name:'APGI-cmy/maturion-isms'},pull_request:{number:2091,head:{sha:HEAD},base:{sha:SOURCE}}};
  const environment={GITHUB_EVENT_NAME:'pull_request_target',GITHUB_REPOSITORY:'APGI-cmy/maturion-isms',GITHUB_RUN_ID:'1001',GITHUB_RUN_ATTEMPT:'1',FORMAL_GATE_BROKER_URL:'https://publisher.example.invalid',ACTIONS_ID_TOKEN_REQUEST_URL:'https://pipelines.actions.githubusercontent.com/idtoken?api-version=2.0',ACTIONS_ID_TOKEN_REQUEST_TOKEN:'fixture-oidc-request-token'};
  const result=await identityRuntime.emitIdentity(environment,{eventData,fetchImpl:async(url,options)=>{calls.push({url,options});return calls.length===1?new Response(JSON.stringify({value:'fixture-jwt'}),{status:200}):new Response('accepted',{status:200});}});
  assert.equal(result.source_identity_received,true);const audience=new URL(calls[0].url).searchParams.get('audience');assert.equal(audience,identityRuntime.boundAudience(config().identityAudience,{prNumber:2091,headSha:HEAD,baseSha:SOURCE,runId:1001,attempt:1}));assert.equal(calls[1].url,config().identityAudience);assert.deepEqual(JSON.parse(calls[1].options.body),{token:'fixture-jwt'});
  for(const origin of ['http://evil.invalid','https://user:password@host.invalid','https://host.invalid/path','https://host.invalid?x=1'])assert.throws(()=>identityRuntime.identityUrl(origin));
});
test('host adapter requires explicit bounded settings and refuses default startup',()=>{
  assert.throws(()=>hostRuntime.cliOptions([]));assert.throws(()=>hostRuntime.cliOptions(['--config','x','--port','3000','--private-key-file','x','--state','x','--wrong','x']));
  const value=hostRuntime.cliOptions(['--config','a','--port','3000','--private-key-file','b','--state','c','--webhook-secret-file','d']);assert.equal(value.port,3000);assert.equal(value.privateKeyPath,'b');
});
test('expired current CS2 grant blocks even when IAA reviews and old jobs remain successful',async()=>{
  const f=fixture();const expired={...structuredClone(f.reviews[0]),id:101,user:{id:f.settings.ownerId},body:JSON.stringify({...JSON.parse(f.reviews[0].body),roles:['cs2'],expires_at:new Date(Date.now()-1).toISOString()})};f.reviews.push(expired);
  await send(f);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
test('probe scope ignores other PRs and refuses additional persisted populations',async()=>{
  const f=fixture();assert.deepEqual(await send(f,'workflow_run',{workflow_run:{pull_requests:[{number:2092}]}}),{ignored:true});assert.equal(f.reads.length,0);
  f.state.value.prs['2092']={head:HEAD};assert.throws(()=>new runtime.Publisher({config:f.settings,api:f.api,state:f.state,privateKey:'fixture',webhookSecret:SECRET}),/single-canary/);
});
test('every frozen baseline bypass App is rejected as a publisher',()=>{
  for(const appId of [8329,14658,946600,1143301,1144995])assert.throws(()=>runtime.validateConfig({...config(),appId}),/bypass-capable/);
});
test('host secrets are rejected inside any Git checkout before reading their values',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'isms-publisher-secret-'));
  try{const filename=path.join(directory,'fake-secret.txt');fs.writeFileSync(filename,'fake-only');hostRuntime.assertSecretOutsideGit(filename);fs.writeFileSync(path.join(directory,'.git'),'gitdir: fake-worktree');assert.throws(()=>hostRuntime.assertSecretOutsideGit(filename),/outside every Git/);}
  finally{assert.equal(path.dirname(directory),path.resolve(os.tmpdir()));assert.ok(path.basename(directory).startsWith('isms-publisher-secret-'));fs.rmSync(directory,{recursive:true,force:true});}
});
test('periodic discovery recovers only the approved canary when its first webhook never arrived',async()=>{
  const f=fixture();f.runs.forEach(item=>item.run_started_at='2020-01-01T00:00:00Z');assert.equal(Object.keys(f.state.value.prs).length,0);assert.equal(Object.keys(f.state.value.events).length,0);
  assert.deepEqual(await f.publisher.reconcileAll(),{reconciled:1});assert.deepEqual(Object.keys(f.state.value.prs),['2091']);assert.equal(f.state.value.prs['2091'].eligible,false);assert.ok(f.writes.every(item=>item.body.conclusion==='failure'));
});
