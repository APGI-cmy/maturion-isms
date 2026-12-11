'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const admission=require('./formal-admission.cjs');
const publisher=require('./formal-publisher.cjs');
const BASE='a'.repeat(40),HEAD='b'.repeat(40),OWNER=253484265,IAA=200;
function fixture(){
  const now=Date.now();const submitted=new Date(Math.floor((now-60000)/1000)*1000).toISOString().replace('.000Z','Z');
  const config={mode:'supervised-commissioning',repository:'APGI-cmy/maturion-isms',repositoryId:1108482416,ownerId:OWNER,appId:77777777,installationId:88888888,canaryPrNumber:2100,sourceSha:BASE,baseBranch:'main',iaaId:IAA,iaaLogin:'real-independent-iaa',identityAudience:'https://broker.example.invalid/github/identity',evidencePolicy:{schema_version:1,repository:'APGI-cmy/maturion-isms',repository_id:1108482416,cs2_user_id:OWNER,codexadvisor_user_ids:[100],iaa_user_ids:[IAA],maximum_review_age_seconds:86400,allow_cs2_direct_agent_contract_action:true},workflows:publisher.WORKFLOWS.map((w,i)=>({...structuredClone(w),id:101+i}))};
  const canon=Buffer.from('{"canons":[{"path":"governance/canon/POLICY.md"}]}');config.canonSha256=admission.bytesHash(canon);
  const pr={number:2100,state:'open',draft:false,user:{id:100},commits:1,changed_files:1,head:{sha:HEAD,repo:{id:900}},base:{sha:BASE,ref:'main',repo:{id:1108482416,full_name:config.repository}}};
  const commits=[{sha:HEAD,author:{id:100},committer:{id:100}}],files=[{filename:'README.md',status:'modified',sha:'d'.repeat(40)}];
  const evidenceBytes=Buffer.from('Genuine completed assurance fixture.');
  const envelope={schema:'apgi-formal-evidence-v1',repository:config.repository,pr_number:2100,head_sha:HEAD,base_sha:BASE,canon_sha256:config.canonSha256,roles:['gate','stop-and-fix','iaa'],conclusion:'ASSURANCE-TOKEN',expires_at:new Date(now+3600000).toISOString(),evidence_path:'.agent-admin/assurance/iaa-token-test.md',evidence_sha256:admission.bytesHash(evidenceBytes),checks:{prehandover:true,stop_and_fix:true,governance_alignment:true}};
  const reviews=[{id:10,user:{id:IAA},state:'APPROVED',commit_id:HEAD,submitted_at:submitted,body:JSON.stringify(envelope)}];
  const runs=config.workflows.map((w,i)=>({id:1001+i,run_number:1,run_attempt:1,repository:{id:1108482416},workflow_id:w.id,path:w.path,name:w.name,event:'pull_request_target',head_sha:HEAD,status:'completed',conclusion:'success',pull_requests:[{number:2100,head:{sha:HEAD},base:{sha:BASE,repo:{id:1108482416}}}]}));
  const jobs=config.workflows.map((w,i)=>[...w.requiredJobs,...w.optionalJobs].map((name,n)=>({id:runs[i].id*10+n,run_id:runs[i].id,run_attempt:1,name,status:'completed',conclusion:w.optionalJobs.includes(name)?'skipped':'success'})));
  const journal={value:{version:1,records:{},proofs:{}},saves:0,save(){this.saves++;}};
  config.workflows.forEach((w,i)=>{journal.value.proofs[[w.id,runs[i].id,1].join(':')]={workflowId:w.id,path:w.path,runId:runs[i].id,attempt:1,source:BASE,prNumber:2100,headSha:HEAD,baseSha:BASE,jti:'fixture-proof-'+i,issuedAt:Math.floor(now/1000),tokenSha256:'c'.repeat(64)};});
  const base=new Map([['.github/formal-evidence-policy.json',Buffer.from(JSON.stringify(config.evidencePolicy))],['governance/CANON_INVENTORY.json',canon]]),head=new Map([['governance/CANON_INVENTORY.json',canon],[envelope.evidence_path,evidenceBytes]]);
  const writes=[],reads=[],checks=[],issues=new Map();let nextId=4000,controlsCalls=0;
  const api={serverNow:now,
    async request(method,route,token,body){
      assert.equal(token,'fixture-token');reads.push({method,route});this.serverNow=Date.now();
      if(method==='GET'&&route==='/repos/'+config.repository)return {value:{id:1108482416,full_name:config.repository,private:false,owner:{id:OWNER,type:'User'},default_branch:'main',allow_auto_merge:false}};
      if(method==='GET'&&route.endsWith('/pulls/2100'))return {value:structuredClone(pr)};
      if(method==='GET'&&/\/issues\/\d+$/.test(route)){const issue=issues.get(Number(route.split('/').at(-1)));assert.ok(issue);return {value:structuredClone(issue)};}
      if(method==='GET'&&/\/actions\/runs\/\d+$/.test(route)){const current=runs.find(r=>route.endsWith('/'+r.id));assert.ok(current);return {value:structuredClone(current)};}
      if(method==='POST'&&route.endsWith('/check-runs')){writes.push({method,route,body:structuredClone(body)});const value={...structuredClone(body),id:++nextId,app:{id:config.appId}};checks.push(value);return {value:structuredClone(value)};}
      if(method==='PATCH'&&/\/check-runs\/\d+$/.test(route)){writes.push({method,route,body:structuredClone(body)});const value=checks.find(c=>route.endsWith('/'+c.id));assert.ok(value);Object.assign(value,structuredClone(body));return {value:structuredClone(value)};}
      assert.fail('Unexpected API mutation/read '+method+' '+route);
    },
    async list(route,key,token){
      assert.equal(token,'fixture-token');reads.push({method:'LIST',route});this.serverNow=Date.now();
      if(route.endsWith('/reviews'))return structuredClone(reviews);
      if(route.endsWith('/commits'))return structuredClone(commits);
      if(route.endsWith('/files'))return structuredClone(files);
      if(key==='workflow_runs'){const id=Number(/workflows\/(\d+)/.exec(route)[1]);return structuredClone(runs.filter(r=>r.workflow_id===id));}
      if(key==='jobs'){const id=Number(/runs\/(\d+)/.exec(route)[1]);return structuredClone(jobs[runs.findIndex(r=>r.id===id)]);}
      if(key==='check_runs')return structuredClone(checks);
      assert.fail('Unexpected API enumeration '+route);
    }
  };
  const publicData={async snapshot(commit){assert.ok([BASE,HEAD].includes(commit));return commit===BASE?base:head;},async blob(tree,name){if(!tree.has(name))throw new Error('Missing immutable data');return tree.get(name);}};
  const controlsVerifier=async()=>{controlsCalls++;api.serverNow=Date.now();return {snapshot_sha256:'e'.repeat(64),observed_at:api.serverNow};};
  const engine=new admission.AdmissionEngine({config,api,journal,publicData,controlsVerifier,privateKey:'never-used-fixture',tokenFactory:async()=> 'fixture-token'});
  return {config,pr,commits,files,reviews,envelope,runs,jobs,journal,base,head,writes,reads,checks,issues,api,publicData,controlsVerifier,engine,get controlsCalls(){return controlsCalls;}};
}
function contractFixture(){
  const f=fixture(),file='.github/agents/api-builder.md',bytes=Buffer.from('Candidate contract data.');f.files[0]={filename:file,status:'modified',sha:'d'.repeat(40)};f.head.set(file,bytes);
  const authorizedFiles=[{path:file,sha256:admission.bytesHash(bytes)}];
  const authorization={schema:'apgi-formal-evidence-v1',repository:f.config.repository,pr_number:2100,head_sha:HEAD,base_sha:BASE,canon_sha256:f.config.canonSha256,role:'layer-down',policy:'AGENT_CONTRACT_FILE_PROTECTION_POLICY.md',authorized_actor_id:100,files:authorizedFiles};
  const issue={number:42,state:'open',user:{id:OWNER},body:JSON.stringify(authorization)};f.issues.set(42,issue);
  const body={...f.envelope,roles:['cs2'],layer_down_issue:42,layer_down_issue_sha256:admission.bytesHash(Buffer.from(issue.body)),authorized_actor_id:100,authorized_files:authorizedFiles};
  f.reviews.push({id:11,user:{id:OWNER},state:'APPROVED',commit_id:HEAD,submitted_at:f.reviews[0].submitted_at,body:JSON.stringify(body)});return f;
}
function record(f){return Object.values(f.journal.value.records)[0];}
test('genuine first admission publishes all four App-bound names only after durable certificate and placeholders',async()=>{
  const f=fixture();const result=await f.engine.admit(2100);assert.equal(result.admitted,true);assert.equal(result.merge_authorized,false);assert.equal(result.live_release_authority,false);
  assert.equal(f.writes.length,8);assert.ok(f.writes.slice(0,4).every(w=>w.method==='POST'&&w.body.status==='in_progress'&&w.body.conclusion===undefined));assert.ok(f.writes.slice(4).every(w=>w.method==='PATCH'&&w.body.conclusion==='success'&&w.body.head_sha===undefined));
  const r=record(f);assert.equal(r.publication,'complete');assert.equal(r.certificate_sha256,admission.hash(r.certificate));assert.ok(f.controlsCalls>=5);
  for(const check of f.checks){const payload=JSON.parse(check.output.summary);assert.equal(payload.schema,'apgi-g2-check-v1');assert.equal(payload.certificate_sha256,r.certificate_sha256);assert.deepEqual(payload.certificate,r.certificate);assert.equal(check.external_id,'g2:'+r.certificate_sha256+':'+check.name);}
});
test('changed contract admission requires real current CS2 scope and independent IAA roles',async()=>{const f=contractFixture();await f.engine.admit(2100);assert.deepEqual(record(f).certificate.reviews.map(r=>r.role),['gate','stop-and-fix','cs2','iaa']);});
test('direct owner contract action preserves canonical exemption but still consumes general independent assurance',async()=>{const f=contractFixture();f.pr.user.id=OWNER;f.reviews.splice(1);await f.engine.admit(2100);assert.deepEqual(record(f).certificate.reviews.map(r=>r.role),['gate','stop-and-fix']);});
for(const [name,mutate] of [
  ['missing owner grant',f=>f.reviews.splice(1)],
  ['wrong granted actor',f=>{const value=JSON.parse(f.reviews[1].body);value.authorized_actor_id=101;f.reviews[1].body=JSON.stringify(value);}],
  ['supporting owner issue changed',f=>f.issues.get(42).body='Different scope'],
  ['owner issue from other person',f=>f.issues.get(42).user.id=101],
  ['IAA contract role absent',f=>{const value=JSON.parse(f.reviews[0].body);value.roles=['gate','stop-and-fix'];f.reviews[0].body=JSON.stringify(value);}],
  ['CodexAdvisor own-contract modification',f=>{const old=f.files[0].filename,newFile='.github/agents/CodexAdvisor-agent.md';f.files[0].filename=newFile;f.head.set(newFile,f.head.get(old));}],
  ['deleted contract',f=>f.head.delete(f.files[0].filename)],
])test('changed contract rejects '+name,async()=>{const f=contractFixture();mutate(f);await assert.rejects(f.engine.admit(2100));assert.equal(f.writes.length,0);});
test('accepted admission is immutable and does not renew after expired reviews or diagnostic rerun cancellation',async()=>{
  const f=fixture();await f.engine.admit(2100);const before=structuredClone(record(f));f.reviews[0].state='DISMISSED';f.runs[0].conclusion='cancelled';f.envelope.expires_at='2000-01-01T00:00:00.000Z';f.reviews[0].body=JSON.stringify(f.envelope);
  const result=await f.engine.admit(2100);assert.equal(result.already_admitted,true);assert.equal(f.writes.length,8);assert.deepEqual(record(f),before);assert.equal(result.merge_authorized,false);
});
test('new head cannot inherit an old admitted certificate',async()=>{const f=fixture();await f.engine.admit(2100);f.pr.head.sha='f'.repeat(40);await assert.rejects(f.engine.admit(2100));assert.equal(Object.keys(f.journal.value.records).length,1);});
test('new PR cannot inherit a head-scoped check certificate',async()=>{const f=fixture();await assert.rejects(f.engine.admit(2101));assert.equal(f.writes.length,0);});
test('known counterevidence is a durable hold and never silently cleared by later admission',async()=>{const f=fixture();await f.engine.admit(2100);const result=await f.engine.recordCounterevidence(2100,HEAD,'genuine-new-failure');assert.equal(result.native_stop_required,true);await assert.rejects(f.engine.admit(2100),/hold/);assert.deepEqual(record(f).holds,['genuine-new-failure']);assert.equal(f.writes.length,8);});
test('partial publication resumes without replacing admission time, certificate or check identities',async()=>{
  const f=fixture(),request=f.api.request.bind(f.api);let fail=true;
  f.api.request=async(method,route,token,body)=>{if(fail&&method==='PATCH'&&f.writes.filter(w=>w.method==='PATCH').length===1)throw new Error('Network failed after partial success');return request(method,route,token,body);};
  await assert.rejects(f.engine.admit(2100));const cert=structuredClone(record(f).certificate),ids=structuredClone(record(f).checkIds);assert.equal(record(f).publication,'pending');assert.equal(f.checks.filter(c=>c.conclusion==='success').length,1);
  fail=false;f.reviews[0].state='DISMISSED';await f.engine.admit(2100);assert.deepEqual(record(f).certificate,cert);assert.deepEqual(record(f).checkIds,ids);assert.equal(f.writes.filter(w=>w.method==='POST').length,4);assert.equal(record(f).publication,'complete');
});
test('POST accepted by provider before journal readback is recovered by immutable external ID',async()=>{
  const f=fixture(),request=f.api.request.bind(f.api);let fail=true;
  f.api.request=async(method,route,token,body)=>{const result=await request(method,route,token,body);if(fail&&method==='POST'){fail=false;throw new Error('Lost POST response');}return result;};
  await assert.rejects(f.engine.admit(2100));assert.equal(f.checks.length,1);await f.engine.admit(2100);assert.equal(f.checks.length,4);assert.equal(f.writes.filter(w=>w.method==='POST').length,4);
});
test('a conflicting formal check from the selected App on the same head causes a preserved hold',async()=>{
  const f=fixture();f.checks.push({id:33,app:{id:f.config.appId},name:admission.CONTEXTS[0],head_sha:HEAD,status:'completed',conclusion:'success',external_id:'another-PR-or-certificate'});
  await assert.rejects(f.engine.admit(2100));assert.deepEqual(record(f).holds,['conflicting-formal-check-on-head']);assert.equal(f.writes.length,0);
});
test('mismatched provider App identity/readback cannot become accepted',async()=>{
  const f=fixture(),request=f.api.request.bind(f.api);f.api.request=async(...args)=>{const result=await request(...args);if(args[0]==='POST')result.value.app.id=1;return result;};await assert.rejects(f.engine.admit(2100));assert.equal(record(f).publication,'pending');
});
for(const [name,mutate] of [
  ['generic Actions App',f=>f.config.appId=15368],['baseline bypass App',f=>f.config.appId=8329],['missing installed App',f=>f.config.installationId=null],['old enforcing mode',f=>f.config.mode='enforce'],['different repository',f=>f.config.repository='attacker/repo'],['missing independent IAA',f=>f.config.iaaId=null],['IAA is owner',f=>f.config.iaaId=OWNER],['ambiguous multiple IAA identities',f=>f.config.evidencePolicy.iaa_user_ids.push(201)],['widened workflow job acceptance',f=>f.config.workflows[0].requiredJobs=[]],['duplicate workflow IDs',f=>f.config.workflows[0].id=f.config.workflows[1].id],['unprovisioned audience',f=>f.config.identityAudience=null]
])test('configuration rejects '+name,()=>{const f=fixture();mutate(f);assert.throws(()=>admission.validateConfig(f.config));});
for(const [name,mutate] of [
  ['closed PR',f=>f.pr.state='closed'],['draft PR',f=>f.pr.draft=true],['base changed',f=>f.pr.base.sha='c'.repeat(40)],['unknown GitHub producer',f=>f.commits[0].author=null],['incomplete commit enumeration',f=>f.pr.commits=2],['incomplete file enumeration',f=>f.pr.changed_files=2],['duplicate changed files',f=>{f.files.push(f.files[0]);f.pr.changed_files=2;}],['IAA is PR author',f=>f.pr.user.id=IAA],['IAA is known commit author',f=>f.commits[0].author.id=IAA],['IAA is known committer',f=>f.commits[0].committer.id=IAA],['unknown authenticated committer',f=>f.commits[0].committer=null],['review dismissed',f=>f.reviews[0].state='DISMISSED'],['review requests changes',f=>f.reviews[0].state='CHANGES_REQUESTED'],['review wrong head',f=>f.reviews[0].commit_id='c'.repeat(40)],['missing review',f=>f.reviews.length=0],['narrative keyword instead of review',f=>f.reviews[0].body='ASSURANCE-TOKEN approved'],['expired evidence',f=>{f.envelope.expires_at='2000-01-01T00:00:00.000Z';f.reviews[0].body=JSON.stringify(f.envelope);}],['old review',f=>f.reviews[0].submitted_at='2000-01-01T00:00:00Z'],['review wrong canon',f=>{f.envelope.canon_sha256='f'.repeat(64);f.reviews[0].body=JSON.stringify(f.envelope);}],['deleted candidate evidence',f=>f.head.delete(f.envelope.evidence_path)],['candidate canon degraded',f=>f.head.set('governance/CANON_INVENTORY.json',Buffer.from('{}'))],['candidate policy cannot replace base issuer policy',f=>f.base.set('.github/formal-evidence-policy.json',Buffer.from('{}'))],['base canon hash changed',f=>f.base.set('governance/CANON_INVENTORY.json',Buffer.from('{"canons":[1]}'))],['workflow cancelled',f=>f.runs[0].conclusion='cancelled'],['trusted job failure',f=>f.jobs[0][0].conclusion='failure'],['trusted job skipped',f=>f.jobs[0][0].conclusion='skipped'],['missing source proof',f=>f.journal.value.proofs={}],['wrong source proof',f=>Object.values(f.journal.value.proofs)[0].source='c'.repeat(40)],['another PR shares head but source proof is foreign',f=>Object.values(f.journal.value.proofs)[0].prNumber=2101],['old signed attempt proof',f=>f.runs[0].run_attempt=2]
])test('initial assessment rejects '+name,async()=>{const f=fixture();mutate(f);await assert.rejects(f.engine.admit(2100));assert.equal(f.writes.length,0);assert.equal(Object.keys(f.journal.value.records).length,0);});
test('native commissioning verifier failure prevents any App check mutation',async()=>{const f=fixture();f.engine.controlsVerifier=async()=>{throw new Error('Actual custody is open');};await assert.rejects(f.engine.admit(2100));assert.equal(f.writes.length,0);});
test('a stale control read cannot be represented as a current native snapshot',async()=>{const f=fixture();f.engine.controlsVerifier=async()=>({snapshot_sha256:'a'.repeat(64),observed_at:Date.now()-120000});await assert.rejects(f.engine.admit(2100));assert.equal(f.writes.length,0);});
test('racing head mutation before the final admission stops certificate creation',async()=>{const f=fixture(),request=f.api.request.bind(f.api);let count=0;f.api.request=async(...args)=>{if(args[0]==='GET'&&args[1].endsWith('/pulls/2100')&&++count===3)f.pr.head.sha='f'.repeat(40);return request(...args);};await assert.rejects(f.engine.admit(2100));assert.equal(Object.keys(f.journal.value.records).length,0);assert.equal(f.writes.length,0);});
test('certificate validator rejects missing identities and accepts elapsed time only as historical admission semantics',async()=>{const f=fixture();await f.engine.admit(2100);const cert=record(f).certificate;assert.equal(admission.validateCertificate(cert),cert);for(const mutate of [x=>x.iaaId=null,x=>x.prNumber=null,x=>x.baseSha='f'.repeat(40),x=>x.producerIds.push(x.iaaId),x=>x.runs.pop(),x=>x.reviews=[]]){const copy=structuredClone(cert);mutate(copy);assert.throws(()=>admission.validateCertificate(copy));}});
test('journal takes an exclusive lock and preserves immutable certificate across process restart',async()=>{
  const f=fixture();await f.engine.admit(2100);const directory=fs.mkdtempSync(path.join(os.tmpdir(),'g2-admission-journal-'));let store;
  try{store=new admission.AdmissionJournal(directory);store.value=structuredClone(f.journal.value);store.save();assert.throws(()=>new admission.AdmissionJournal(directory));store.close();store=new admission.AdmissionJournal(directory);assert.deepEqual(store.value,f.journal.value);}finally{if(store)store.close();assert.equal(path.dirname(directory),path.resolve(os.tmpdir()));assert.match(path.basename(directory),/^g2-admission-journal-/);fs.rmSync(directory,{recursive:true,force:true});}
});
test('corrupt journal is rejected without automatic deletion or invented replacement certificate',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'g2-admission-journal-'));
  try{fs.writeFileSync(path.join(directory,'admission-journal.json'),'{"version":1,"records":{"bad":{}},"proofs":{}}');assert.throws(()=>new admission.AdmissionJournal(directory));assert.ok(fs.existsSync(path.join(directory,'admission-journal.json')));}finally{assert.equal(path.dirname(directory),path.resolve(os.tmpdir()));fs.rmSync(directory,{recursive:true,force:true});}
});
for(const [name,mutate] of [
  ['assessment data changed',value=>Object.values(value.records)[0].assessment.scope[0].filename='apps/hidden.py'],
  ['record has hidden extra fields',value=>Object.values(value.records)[0].authority=true],
  ['record hash key changed',value=>{const key=Object.keys(value.records)[0];value.records['a'.repeat(64)]=value.records[key];delete value.records[key];}],
  ['unknown publication state',value=>Object.values(value.records)[0].publication='approved'],
  ['complete record lacks a check',value=>delete Object.values(value.records)[0].checkIds[admission.CONTEXTS[0]]],
  ['check IDs duplicated',value=>{const ids=Object.values(value.records)[0].checkIds;ids[admission.CONTEXTS[1]]=ids[admission.CONTEXTS[0]];}],
  ['hold metadata malformed',value=>Object.values(value.records)[0].holds=['a\nb']],
  ['proof wrong key',value=>{const key=Object.keys(value.proofs)[0];value.proofs['wrong']=value.proofs[key];delete value.proofs[key];}],
  ['proof missing signed digest',value=>delete Object.values(value.proofs)[0].tokenSha256]
])test('persisted journal rejects '+name,async()=>{const f=fixture();await f.engine.admit(2100);const value=structuredClone(f.journal.value);mutate(value);assert.throws(()=>admission.validateJournalState(value));});
test('Git public data independently binds exact bytes, mode and commit/tree identity',async()=>{
  const bytes=Buffer.from('real\n'),blobSha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex'),treeSha='d'.repeat(40),calls=[];
  const data=new admission.PublicGitData({fetchImpl:async(url,options)=>{calls.push({url,options});let value;
    if(url.endsWith('/git/commits/'+BASE))value={sha:BASE,tree:{sha:treeSha}};
    else if(url.endsWith('/git/trees/'+treeSha+'?recursive=1'))value={sha:treeSha,truncated:false,tree:[{path:'proof.md',mode:'100644',type:'blob',sha:blobSha,size:bytes.length}]};
    else if(url.endsWith('/git/blobs/'+blobSha))value={sha:blobSha,encoding:'base64',size:bytes.length,content:bytes.toString('base64')};else assert.fail(url);
    return new Response(JSON.stringify(value),{status:200});}});
  const snapshot=await data.snapshot(BASE);assert.deepEqual(await data.blob(snapshot,'proof.md'),bytes);assert.ok(calls.every(c=>c.options.redirect==='error'&&!c.options.headers.Authorization));snapshot.get('proof.md').mode='120000';await assert.rejects(data.blob(snapshot,'proof.md'));
});
test('new G2 App token request verifies exact additional read scopes without modifying the old probe publisher',async()=>{
  const config=fixture().config,key=crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'}).toString();
  const permissions=structuredClone(admission.G2_PERMISSIONS),calls=[];
  const api={async request(method,route,token,body){calls.push({method,route,body});assert.match(token,/^[^.]+\.[^.]+\.[^.]+$/);
    if(route==='/app')return {value:{id:config.appId,permissions}};
    if(route.endsWith('/access_tokens'))return {value:{token:'fixture-new-g2-token',expires_at:new Date(Date.now()+3600000).toISOString(),permissions}};
    return {value:{id:config.installationId,app_id:config.appId,account:{id:OWNER},repository_selection:'selected',suspended_at:null,permissions}};
  },async list(route,field,token){assert.equal(route,'/installation/repositories');assert.equal(token,'fixture-new-g2-token');return [{id:1108482416,full_name:config.repository}];}};
  assert.equal(await admission.admissionInstallationToken(api,config,key),'fixture-new-g2-token');
  assert.deepEqual(calls.find(call=>call.method==='POST').body,{repository_ids:[1108482416],permissions:{actions:'read',checks:'write',pull_requests:'read',contents:'read',issues:'read'}});
  permissions.contents='write';await assert.rejects(admission.admissionInstallationToken(api,config,key),/permissions/);
});
for(const [name,mutate] of [
  ['wrong App identity',x=>x.app.id=1],['wrong installation',x=>x.installation.id=1],['wrong owner',x=>x.installation.account.id=1],['all repositories installation',x=>x.installation.repository_selection='all'],['suspended installation',x=>x.installation.suspended_at='2026-01-01'],['missing Contents read',x=>delete x.access.permissions.contents],['Actions write',x=>x.app.permissions.actions='write'],['invalid token expiry',x=>x.access.expires_at='not-a-date'],['oversized token lifetime',x=>x.access.expires_at=new Date(Date.now()+7200000).toISOString()],['another token repository',x=>x.repositories.push({id:2,full_name:'other/repo'})]
])test('G2 token rejects '+name,async()=>{
  const config=fixture().config,key=crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'}).toString(),value={app:{id:config.appId,permissions:structuredClone(admission.G2_PERMISSIONS)},installation:{id:config.installationId,app_id:config.appId,account:{id:OWNER},repository_selection:'selected',suspended_at:null,permissions:structuredClone(admission.G2_PERMISSIONS)},access:{token:'fixture-g2-token',expires_at:new Date(Date.now()+3600000).toISOString(),permissions:structuredClone(admission.G2_PERMISSIONS)},repositories:[{id:1108482416,full_name:config.repository}]};mutate(value);
  const api={async request(method,route){return {value:route==='/app'?value.app:route.endsWith('/access_tokens')?value.access:value.installation};},async list(){return value.repositories;}};
  await assert.rejects(admission.admissionInstallationToken(api,config,key));
});
test('there is no live command-line admission, merge or activation switch',()=>{const result=spawnSync(process.execPath,[path.join(__dirname,'formal-admission.cjs'),'--activate'],{encoding:'utf8'});assert.notEqual(result.status,0);assert.match(result.stderr,/No live admission CLI/);});
