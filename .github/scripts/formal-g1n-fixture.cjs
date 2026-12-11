'use strict';
// Synthetic HTTP/signature state only. All signing keys are generated in memory.
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const coreFixture=require('./formal-g1r-fixture.cjs');
const {WORKFLOWS}=require('./formal-publisher.cjs');
const {boundAudience}=require('./formal-publisher-identity.cjs');
const {canonical,hash,fingerprint,REPOSITORY,REPOSITORY_ID,OWNER_ID,SOURCE,HEAD,REGISTRY_PATH}=coreFixture;
const ROOT=path.resolve(__dirname,'../..'),INVENTORY_COMMIT='c'.repeat(40),HOSTED_COMMIT='d'.repeat(40),MERGE='e'.repeat(40),COLLECTOR_COMMIT='f'.repeat(40);
const QA_ROOT=process.platform==='win32'?'C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210':path.join(os.tmpdir(),'apgi-pr2090-g1n-qa');
const CONTEXTS=['merge-gate/verdict','governance/alignment','stop-and-fix/enforcement','agent-contract/authority-check'];
const B_CONTEXT='assurance/independent-verdict';
const HOSTED_CASES=['five-check-app-source-conjunction','same-head-pass-to-rejection','missing-b-and-wrong-source-denial','duplicate-owned-check-denial','partial-publication-recovery','cold-corrupt-state-denial','head-base-policy-epoch-advance','same-sha-cross-pr-denial','provider-revocation-and-replay','b-health-outage-before-window','outage-during-window-owner-close','held-custody-no-bypass','owner-pr-window-no-direct-push','codeql-analysis-alert-diagnostic-block','owner-credential-quarantine','protected-router-legacy-native','oidc-source-run-attempt-replay','conditional-head-owner-protocol','actual-check-update-ordering','health-origin-and-deadline','public-billing-codeql-preserved'];
const A_PERMISSIONS={actions:'read',checks:'write',pull_requests:'read',contents:'read',issues:'read',metadata:'read'},B_PERMISSIONS={checks:'write',contents:'read',pull_requests:'read',metadata:'read'};
let rsaKeys;
function rsa(){return crypto.generateKeyPairSync('rsa',{modulusLength:2048});}
function sharedRsa(){if(!rsaKeys)rsaKeys={formal:rsa(),assurance:rsa(),oidc:rsa()};return rsaKeys;}
function pub(pair){return pair.publicKey.export({format:'der',type:'spki'}).toString('base64');}
function pem(pair){return pair.privateKey.export({format:'pem',type:'pkcs8'}).toString();}
function sourceBytes(file){return Buffer.from(fs.readFileSync(path.join(ROOT,file),'utf8').replace(/\r\n/g,'\n'));}
function realSourceFactory(selectorBytes,protectedFiles){
  const base=QA_ROOT;fs.mkdirSync(base,{recursive:true});
  const workspace=fs.mkdtempSync(path.join(base,'protected-source-'));
  for(const [file,bytes]of protectedFiles){assert.equal(path.isAbsolute(file),false);assert.equal(file.split('/').includes('..'),false);const target=path.join(workspace,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}
  assert.deepEqual(fs.readFileSync(path.join(workspace,'.github/formal-g1n-policy.json')),selectorBytes);
  const git=args=>{const result=spawnSync('git',args,{cwd:workspace,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();};
  git(['init','-q']);git(['config','core.autocrlf','false']);git(['add','--all']);git(['-c','core.hooksPath=','-c','user.name=G1N QA Fixture','-c','user.email=g1n-qa@example.invalid','commit','-qm','Frozen protected source fixture']);
  return {sourceSha:git(['rev-parse','HEAD']),workspace};
}
function expectedPlan(config){
  const baseline=JSON.parse(sourceBytes('docs/security/activation/pr2090/baseline.json')).ruleset_payload;
  for(const check of baseline.rules.find(rule=>rule.type==='required_status_checks').parameters.required_status_checks)if(CONTEXTS.includes(check.context))check.integration_id=config.formalApp.id;
  const conditions={ref_name:{include:['refs/heads/main'],exclude:[]}};
  const overlay={name:'APGI G1N assurance overlay',target:'branch',enforcement:'active',conditions:structuredClone(conditions),bypass_actors:[],rules:[{type:'creation'},{type:'deletion'},{type:'non_fast_forward'},{type:'required_status_checks',parameters:{strict_required_status_checks_policy:true,do_not_enforce_on_create:false,required_status_checks:[...CONTEXTS.map(context=>({context,integration_id:config.formalApp.id})),{context:B_CONTEXT,integration_id:config.assuranceApp.id}]}}]};
  const custodyHeld={name:'APGI G1N owner custody',target:'branch',enforcement:'active',conditions:structuredClone(conditions),bypass_actors:[],rules:[{type:'update'}]};
  const custodyOwnerWindow={...structuredClone(custodyHeld),bypass_actors:[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'pull_request'}]};
  return {baseline,overlay,custodyHeld,custodyOwnerWindow};
}
function makeFixture(edits={}){
  let actualSource=SOURCE,sourceWorkspace=ROOT;
  const old=coreFixture.makeFixture(),now=old.now,time=delta=>new Date(now+delta).toISOString(),keys={};
  // Opt-in HTTP/JWT clock movement never changes existing signed evidence times.
  let serverNow=now;const serverTime=delta=>new Date(serverNow+delta).toISOString();
  for(const name of ['root','provider','control','producer','iaa','health'])keys[name]=crypto.generateKeyPairSync('ed25519');
  const rsa_=sharedRsa(),files=old.files,registry=structuredClone(old.registry);
  registry.providerKey.publicKey=pub(keys.provider);registry.ownerControlKey.publicKey=pub(keys.control);
  registry.roles[0].key.publicKey=pub(keys.producer);registry.roles[1].key.publicKey=pub(keys.iaa);
  if(edits.registry)edits.registry(registry);
  function sign(domain,kind,payload,keyName){return {schema:'apgi-'+domain+'-'+kind+'-v1',payload:structuredClone(payload),signature:crypto.sign(null,Buffer.concat([Buffer.from('APGI-'+domain.toUpperCase()+'/v1/'+kind+'\0'),Buffer.from(canonical(payload))]),keys[keyName].privateKey).toString('base64')};}
  const registryEnvelope=sign('g1r','registry',registry,'root'),registryBytes=Buffer.from(canonical(registryEnvelope));
  files.set(SOURCE+':'+REGISTRY_PATH,registryBytes);
  if(edits.sourceFactory){for(const name of fs.readdirSync(__dirname).filter(file=>file.endsWith('.cjs')&&!file.includes('test')&&!file.includes('fixture'))){const file='.github/scripts/'+name;files.set(SOURCE+':'+file,sourceBytes(file));}files.set(SOURCE+':docs/security/activation/pr2090/baseline.json',sourceBytes('docs/security/activation/pr2090/baseline.json'));}
  const core={...structuredClone(old.manifest),rootPublicKey:pub(keys.root),rootFingerprint:fingerprint(pub(keys.root)),registrySha256:hash(registryBytes),custodyRulesetId:28000003};
  if(edits.sourceFactory)core.buildSha256=hash(Object.fromEntries(['.github/scripts/formal-g1r-closed.cjs','.github/scripts/formal-g1r-evidence.cjs'].map(file=>[file,hash(files.get(SOURCE+':'+file))])));
  const config={schema:'apgi-g1n-config-v1',core,formalApp:{id:77770001,installationId:88880001},assuranceApp:{id:77770002,installationId:88880002},identityAudience:'https://formal.apgi.example/github/identity',healthKey:{id:'assurance-host-health',publicKey:pub(keys.health),notBefore:time(-60000),expiresAt:time(7200000),custodyId:'assurance-host-health-custody'},healthOrigin:'https://assurance.apgi.example',healthPath:'/v1/g1n/health',rulesetIds:{baseline:12682591,overlay:28000002,custody:28000003},workflows:WORKFLOWS.map((workflow,index)=>{
    const bytes=sourceBytes(workflow.path);files.set(SOURCE+':'+workflow.path,bytes);return {...structuredClone(workflow),id:[233506286,239866721,260185734][index],sha256:hash(bytes)};
  }),codeqlWorkflowId:245612273,codeqlWorkflowSha256:hash(files.get(SOURCE+':.github/workflows/codeql.yml')),codeqlJobNames:['Analyze (javascript-typescript)','Analyze (python)'],selectorSha256:'0'.repeat(64)};
  if(edits.config)edits.config(config);
  const template=structuredClone(config);delete template.selectorSha256;delete template.core.sourceSha;
  const selector={schema:'apgi-g1n-selector-v1',mode:'native-v1',enrollment:template};
  if(edits.selector)edits.selector(selector);
  const selectorBytes=Buffer.from(canonical(selector));config.selectorSha256=hash(selectorBytes);files.set(SOURCE+':.github/formal-g1n-policy.json',selectorBytes);
  if(edits.sourceFactory){const protectedFiles=new Map([...files].filter(([key])=>key.startsWith(SOURCE+':')).map(([key,bytes])=>[key.slice(41),Buffer.from(bytes)])),created=edits.sourceFactory(selectorBytes,protectedFiles);assert.match(created.sourceSha,/^[a-f0-9]{40}$/);actualSource=created.sourceSha;sourceWorkspace=created.workspace;config.core.sourceSha=actualSource;for(const [file,bytes]of protectedFiles)files.set(actualSource+':'+file,bytes);}
  const subject={...structuredClone(old.subject),registrySha256:config.core.registrySha256,buildSha256:config.core.buildSha256,base:config.core.sourceSha,source:config.core.sourceSha};
  const plan=expectedPlan(config),native=old.native;
  native.main.ref='refs/heads/main';native.main.object.sha=actualSource;native.pr.base.sha=actualSource;native.pr.head.repo={id:REPOSITORY_ID,full_name:REPOSITORY};native.pr.merge_commit_sha=MERGE;native.pr.changed_files=1;
  native.rulesets=[['baseline',plan.baseline],['overlay',plan.overlay],['custody',plan.custodyHeld]].map(([name,payload])=>({id:config.rulesetIds[name],source_type:'Repository',source:REPOSITORY,...structuredClone(payload)}));
  function refreshEffective(){native.effective=native.rulesets.flatMap(set=>set.rules.map(rule=>({...structuredClone(rule),ruleset_id:set.id,ruleset_source:REPOSITORY,ruleset_source_type:'Repository'})));}
  refreshEffective();
  const nativeDigest=hash(old.nativeSnapshot()),evidence=structuredClone(old.bundle.evidence);
  const runtimes=registry.roles.map((role,index)=>sign('g1r','runtime',{subject,agent:role.agent,instanceId:'g1n-instance-'+index,sessionId:'g1n-session-'+index,invocationId:'g1n-invocation-'+index,runId:1000+index,attempt:1,signerFingerprint:fingerprint(role.key.publicKey),custodyId:role.custodyId,issuedAt:time(-5000),expiresAt:time(600000)},'provider'));
  const provenance=sign('g1r','provenance',{subject,closureId:'g1n-complete-closure',producerRuntimeDigests:[hash(runtimes[0])],creatorId:OWNER_ID,commits:[{sha:HEAD,authorId:OWNER_ID,committerId:OWNER_ID,sessionIds:[runtimes[0].payload.sessionId]}],issuedAt:time(-4000),expiresAt:time(600000)},'provider');
  let bundle,control,purpose='closed-commissioning',grantId='g1n-commission-grant-01';
  const providerState={status:'PASS',sequence:10,revokedFingerprints:[],available:true},checks=[],requests=[],writes=[],publishers={};
  const collectorRef={commit:COLLECTOR_COMMIT,path:'.agent-admin/evidence/g1n-collector.json',sha256:hash(Buffer.from('Synthetic credential collector record; no live isolation claim.'))};files.set(collectorRef.commit+':'+collectorRef.path,Buffer.from('Synthetic credential collector record; no live isolation claim.'));
  const identities=[
    {id:'owner',kind:'owner',issuer:'APGI-cmy',scope:['administration'],consumers:['supervised-owner'],custody:'owner-device',state:'isolated',evidence:[collectorRef]},
    {id:'formal-app',kind:'app',issuer:'APGI-cmy',scope:['checks:write','actions:read','contents:read','pull_requests:read','issues:read'],consumers:['formal-host'],custody:'formal-host-custody',state:'isolated',evidence:[collectorRef]},
    {id:'assurance-app',kind:'app',issuer:'APGI-cmy',scope:['checks:write','contents:read','pull_requests:read'],consumers:['assurance-host'],custody:'assurance-host-custody',state:'isolated',evidence:[collectorRef]}
  ];
  const inventory={schema:'apgi-g1n-inventory-v1',repositoryId:REPOSITORY_ID,ownerId:OWNER_ID,observedAt:time(-1000),expiresAt:time(600000),identities,automation:[],unknowns:[],sourceDigest:hash({identities,automation:[],unknowns:[]})};
  const initialInventoryDigest=inventory.sourceDigest;
  if(edits.inventory)edits.inventory(inventory);
  if(inventory.sourceDigest===initialInventoryDigest)inventory.sourceDigest=hash({identities:inventory.identities,automation:inventory.automation,unknowns:inventory.unknowns});
  const inventoryBytes=Buffer.from(canonical(inventory)),inventoryRef={commit:INVENTORY_COMMIT,path:'.agent-admin/evidence/g1n-inventory.json',sha256:hash(inventoryBytes)};
  files.set(inventoryRef.commit+':'+inventoryRef.path,inventoryBytes);
  const hosted={schema:'apgi-g1n-hosted-v1',repositoryId:REPOSITORY_ID,sourceSha:actualSource,configDigest:hash(config),apps:{formalApp:structuredClone(config.formalApp),assuranceApp:structuredClone(config.assuranceApp)},cases:HOSTED_CASES.map(id=>({id,subjectDigest:hash(subject),observedAt:time(-1000),evidence:[collectorRef]}))};
  if(edits.hosted)edits.hosted(hosted);
  const hostedProofBytes=Buffer.from(canonical(hosted)),hostedRef={commit:HOSTED_COMMIT,path:'.agent-admin/evidence/g1n-hosted.json',sha256:hash(hostedProofBytes)};
  files.set(hostedRef.commit+':'+hostedRef.path,hostedProofBytes);
  function semantic(verdict='PASS'){
    const digest=hash({subject,runtimes,provenance,evidence});
    const verdictEnvelope=sign('g1r','verdict',{subject,runtimeDigest:hash(runtimes[1]),provenanceDigest:hash(provenance),evidenceDigest:digest,nativeDigest,verdictId:'g1n-iaa-'+verdict.toLowerCase(),verdict,reasonDigest:evidence[0].sha256,issuedAt:time(-3000),expiresAt:time(600000)},'iaa');
    const coreControl=sign('g1r','control',{subject,purpose:'closed-commissioning',configDigest:hash(config.core),evidenceDigest:digest,verdictDigest:hash(verdictEnvelope),provenanceDigest:hash(provenance),nativeDigest,grantNonce:'g1n-core-grant',minimumSequence:10,issuedAt:time(-2000),expiresAt:time(600000)},'control');
    bundle={schema:'apgi-g1r-bundle-v1',subject,runtimes,provenance,evidence,verdict:verdictEnvelope,control:coreControl};
    providerState.status=verdict==='PASS'?'PASS':'REJECTION';providerState.verdictDigest=hash(verdictEnvelope);providerState.coreControlDigest=hash(coreControl);providerState.subjectDigest=hash(subject);
  }
  semantic();if(edits.bundle)edits.bundle(bundle);
  function ownerControl(nextPurpose=purpose,nextGrant=grantId){purpose=nextPurpose;grantId=nextGrant;const payload={subject,purpose,configDigest:hash(config),bundleDigest:hash(bundle),nativePlanDigest:hash(plan),inventoryRef,hostedProofRef:purpose==='closed-commissioning'?null:hostedRef,grantId,issuedAt:time(-500),expiresAt:time(purpose==='closed-commissioning'?600000:50000)};if(edits.control)edits.control(payload);control=sign('g1n','control',payload,'control');return Buffer.from(canonical(control));}
  ownerControl();
  const runs=config.workflows.map((workflow,index)=>({id:5000+index,run_number:1,run_attempt:1,repository:{id:REPOSITORY_ID},workflow_id:workflow.id,path:workflow.path,name:workflow.name,event:'pull_request_target',head_sha:HEAD,status:'completed',conclusion:'success',pull_requests:[{number:subject.pr,head:{sha:HEAD},base:{sha:actualSource,repo:{id:REPOSITORY_ID}}}],run_started_at:time(-60000),updated_at:time(-1000)}));
  const jobs=runs.map((run,index)=>[...config.workflows[index].requiredJobs,...config.workflows[index].optionalJobs].map((name,j)=>({id:run.id*100+j,name,run_id:run.id,run_attempt:1,status:'completed',conclusion:config.workflows[index].optionalJobs.includes(name)?'skipped':'success'})));
  const codeqlRun={id:6000,workflow_id:config.codeqlWorkflowId,run_number:1,run_attempt:1,repository:{id:REPOSITORY_ID},head_sha:HEAD,path:'.github/workflows/codeql.yml',name:'CodeQL',event:'pull_request',status:'completed',conclusion:'success',run_started_at:time(-60000),updated_at:time(-1000)};
  const codeqlJobs=config.codeqlJobNames.map((name,index)=>({id:6100+index,name,run_id:6000,run_attempt:1,status:'completed',conclusion:'success'}));
  const analyses=['javascript-typescript','python'].map((language,index)=>({id:6200+index,category:'/language:'+language,commit_sha:MERGE,tool:{name:'CodeQL'},created_at:time(-10000),analysis_key:'.github/workflows/codeql.yml:analyze',environment:JSON.stringify({language}),ref:'refs/pull/'+subject.pr+'/merge',error:''}));
  const alerts=[];files.set(HEAD+':.github/workflows/codeql.yml',files.get(SOURCE+':.github/workflows/codeql.yml'));
  function buildGit(){
    old.buildGit();
    for(const commit of [...(actualSource===SOURCE?[]:[actualSource]),INVENTORY_COMMIT,HOSTED_COMMIT,COLLECTOR_COMMIT]){
      const rows=[...files].filter(([name])=>name.startsWith(commit+':')).map(([name,bytes])=>({parts:name.slice(41).split('/'),bytes}));
      function tree(items){const entries=[],groups=new Map();for(const item of items){if(item.parts.length===1){const sha=coreFixture.gitBlob(item.bytes);old.blobs.set(sha,{sha,encoding:'base64',size:item.bytes.length,content:item.bytes.toString('base64')});entries.push({path:item.parts[0],type:'blob',mode:'100644',sha,size:item.bytes.length});}else{const name=item.parts[0];if(!groups.has(name))groups.set(name,[]);groups.get(name).push({parts:item.parts.slice(1),bytes:item.bytes});}}for(const [name,children]of groups)entries.push({path:name,type:'tree',mode:'040000',sha:tree(children)});entries.sort((a,b)=>Buffer.compare(Buffer.from(a.path+(a.type==='tree'?'/':'')),Buffer.from(b.path+(b.type==='tree'?'/':''))));const raw=Buffer.concat(entries.map(entry=>Buffer.concat([Buffer.from((entry.mode==='040000'?'40000':entry.mode)+' '+entry.path+'\0'),Buffer.from(entry.sha,'hex')]))),sha=crypto.createHash('sha1').update('tree '+raw.length+'\0').update(raw).digest('hex');old.trees.set(sha,{sha,truncated:false,tree:entries});return sha;}
      old.commits.set(commit,{sha:commit,tree:{sha:tree(rows)}});
    }
    old.commits.set(MERGE,{sha:MERGE,parents:[{sha:actualSource},{sha:HEAD}]});
  }
  buildGit();
  function oidc(index,changes={}){const run=runs[index],workflow=config.workflows[index],seconds=Math.floor(now/1000),claims={iss:'https://token.actions.githubusercontent.com',aud:boundAudience(config.identityAudience,{prNumber:subject.pr,headSha:HEAD,baseSha:actualSource,runId:run.id,attempt:run.run_attempt}),sub:'repo:'+REPOSITORY+':pull_request',iat:seconds-5,nbf:seconds-5,exp:seconds+300,jti:'g1n-oidc-source-'+index,repository:REPOSITORY,repository_id:String(REPOSITORY_ID),repository_owner_id:String(OWNER_ID),event_name:'pull_request_target',workflow_ref:REPOSITORY+'/'+workflow.path+'@refs/heads/main',workflow_sha:actualSource,run_id:String(run.id),run_attempt:String(run.run_attempt),...changes};const body=Buffer.from(JSON.stringify({alg:'RS256',kid:'g1n-test-oidc',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url');return body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),rsa_.oidc.privateKey).toString('base64url');}
  const response=(value,status=200,headers={})=>new Response(Buffer.isBuffer(value)||typeof value==='string'?value:canonical(value),{status,headers:{date:new Date(serverNow).toUTCString(),'content-type':'application/json',...headers}});
  // HTTP adapter is added below; it never substitutes a verifier/custody Boolean.
  const f={old,now,time,config,selector,selectorBytes,registry,registryEnvelope,registryBytes,subject,plan,native,nativeDigest,inventory,inventoryBytes,inventoryRef,hosted,hostedProofBytes,hostedRef,providerState,checks,requests,writes,publishers,files,runs,jobs,codeqlRun,codeqlJobs,analyses,alerts,sign,oidc,response,buildGit,refreshEffective,
    privateKey:role=>pem(rsa_[role]),healthPrivateKey:()=>pem(keys.health),
    advanceServerClock(milliseconds){assert.ok(Number.isSafeInteger(milliseconds)&&milliseconds>=0);serverNow+=milliseconds;},
    get bundle(){return bundle;},get bundleBytes(){return Buffer.from(canonical(bundle));},get control(){return control;},get controlBytes(){return Buffer.from(canonical(control));},
    setSemantic(value){semantic(value);ownerControl();},setControl(value,id_){return ownerControl(value,id_);},
    setPhase(value){native.rulesets[2]={id:config.rulesetIds.custody,source_type:'Repository',source:REPOSITORY,...structuredClone(value==='owner-window'?plan.custodyOwnerWindow:plan.custodyHeld)};refreshEffective();},
    packetArgs(extra={}){return {config,bundleBytes:Buffer.from(canonical(bundle)),controlBytes:Buffer.from(canonical(control)),registryEnvelope,subject,nativeDigest,commitShas:[HEAD],inventoryBytes,hostedProofBytes:purpose==='closed-commissioning'?null:hostedProofBytes,now,admittedAt:null,...extra};}
  };
  const apps={formal:{id:config.formalApp.id,owner:{id:OWNER_ID,login:'APGI-cmy',type:'User'},permissions:structuredClone(A_PERMISSIONS)},assurance:{id:config.assuranceApp.id,owner:{id:OWNER_ID,login:'APGI-cmy',type:'User'},permissions:structuredClone(B_PERMISSIONS)}};
  const installations=Object.fromEntries(['formal','assurance'].map(role=>{const app=config[role==='formal'?'formalApp':'assuranceApp'];return [role,{id:app.installationId,app_id:app.id,account:{id:OWNER_ID,login:'APGI-cmy',type:'User'},repository_selection:'selected',suspended_at:null,permissions:structuredClone(apps[role].permissions)}];}));
  const tokens={formal:'g1n-fixture-formal-token',assurance:'g1n-fixture-assurance-token'},failures={createContext:null,patch:false,github:false,health:false,provider:false};
  let nextCheck=10000;
  function roleFor(options){const header=Object.entries(options.headers||{}).find(([name])=>name.toLowerCase()==='authorization')?.[1]||'';const token=header.replace(/^Bearer /,'');return Object.keys(tokens).find(role=>tokens[role]===token)||null;}
  function appForJwt(options){
    const token=Object.entries(options.headers||{}).find(([name])=>name.toLowerCase()==='authorization')?.[1]?.replace(/^Bearer /,'')||'',parts=token.split('.');
    if(parts.length!==3)return null;
    let header,claims;try{header=JSON.parse(Buffer.from(parts[0],'base64url'));claims=JSON.parse(Buffer.from(parts[1],'base64url'));}catch{return null;}
    const role=Object.keys(apps).find(name=>config[name==='formal'?'formalApp':'assuranceApp'].id===Number(claims.iss));
    if(!role||header.alg!=='RS256'||!crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),rsa_[role].publicKey,Buffer.from(parts[2],'base64url'))||claims.exp<=Math.floor(serverNow/1000)||claims.iat>Math.floor(serverNow/1000)+30)return null;
    return role;
  }
  async function fetchImpl(input,options={}){
    const url=new URL(input),method=options.method||'GET',role=roleFor(options),body=options.body===undefined?undefined:JSON.parse(options.body);
    const request={url:url.href,method,role,body,headers:structuredClone(options.headers||{})};requests.push(request);
    if(edits.onFetch)await edits.onFetch(request,f);
    if(url.origin===config.core.providerOrigin){
      assert.equal(method,'GET');assert.equal(url.pathname,config.core.providerPath);assert.equal(Object.keys(options.headers||{}).some(name=>name.toLowerCase()==='authorization'),false);
      if(failures.provider||!providerState.available)return response({unavailable:true},503);
      const payload={subjectDigest:providerState.subjectDigest,controlDigest:providerState.coreControlDigest,inspectionNonce:url.searchParams.get('nonce'),ledgerId:config.core.ledgerId,stateStoreId:config.core.stateStoreId,sequence:providerState.sequence,currentVerdictDigest:providerState.verdictDigest,status:providerState.status,revokedFingerprints:providerState.revokedFingerprints,issuedAt:serverTime(0),expiresAt:serverTime(10000)};
      if(edits.checkpoint)edits.checkpoint(payload,f);return response(sign('g1r','checkpoint',payload,'provider'));
    }
    if(url.origin===config.healthOrigin){
      assert.equal(method,'GET');assert.equal(url.pathname,config.healthPath);assert.equal(Object.keys(options.headers||{}).some(name=>name.toLowerCase()==='authorization'),false);
      assert.equal(url.searchParams.get('subject'),hash(subject));assert.equal(url.searchParams.get('config'),hash(config));assert.ok(url.searchParams.get('nonce'));
      if(failures.health||!publishers.assurance)return response({unavailable:true},503);
      return response(await publishers.assurance.health(url.searchParams.get('nonce')));
    }
    if(url.origin===new URL(config.identityAudience).origin){
      assert.equal(method,'GET');assert.equal(url.pathname,'/v1/g1n/evidence');assert.equal(Object.keys(options.headers||{}).some(name=>name.toLowerCase()==='authorization'),false);
      assert.equal(url.searchParams.get('subject'),hash(subject));
      return response({schema:'apgi-g1n-source-packet-v1',bundle,control});
    }
    if(url.origin==='https://token.actions.githubusercontent.com'){
      assert.equal(method,'GET');assert.equal(url.pathname,'/.well-known/jwks');const jwk=rsa_.oidc.publicKey.export({format:'jwk'});return response({keys:[{...jwk,kid:'g1n-test-oidc',use:'sig',alg:'RS256'}]});
    }
    assert.equal(url.origin,'https://api.github.com','Only fixed simulated provider origins');
    if(failures.github)return response({message:'unavailable'},503);
    const prefix='/repos/'+REPOSITORY,route=url.pathname;
    if(route==='/app'){const jwtRole=appForJwt(options);return jwtRole?response(apps[jwtRole]):response({message:'invalid JWT'},401);}
    if(route.startsWith('/app/installations/')){
      const jwtRole=appForJwt(options),installation=jwtRole&&installations[jwtRole];
      if(!installation||!route.startsWith('/app/installations/'+installation.id))return response({message:'wrong installation'},403);
      if(method==='GET')return response(installation);
      if(method==='POST'&&route.endsWith('/access_tokens')){
        assert.deepEqual(body.repository_ids,[REPOSITORY_ID]);
        return response({token:tokens[jwtRole],expires_at:time(3600000),permissions:structuredClone(apps[jwtRole].permissions),repository_selection:'selected',repositories:[{id:REPOSITORY_ID,full_name:REPOSITORY}]},201);
      }
    }
    if(route==='/installation/repositories'){assert.ok(role);return response({total_count:1,repositories:[{id:REPOSITORY_ID,full_name:REPOSITORY}]});}
    if(route===prefix+'/check-runs'&&method==='POST'){
      assert.ok(role,'Check publication requires actual scoped App token');
      if(failures.createContext===body.name)return response({message:'create failed'},503);
      const check={id:nextCheck++,...structuredClone(body),app:{id:apps[role].id},head_sha:body.head_sha,started_at:body.started_at||time(0),completed_at:body.completed_at||null,conclusion:body.conclusion||null};checks.push(check);writes.push({method,role,id:check.id,body:structuredClone(body),journal:publishers[role]?.journal?.value?structuredClone(publishers[role].journal.value):null});return response(check,201);
    }
    if(route.startsWith(prefix+'/check-runs/')){
      const check=checks.find(item=>item.id===Number(route.split('/').at(-1)));if(!check)return response({message:'missing check'},404);
      if(method==='GET')return response(check);
      assert.equal(method,'PATCH');assert.ok(role);assert.equal(check.app.id,apps[role].id);
      if(failures.patch)return response({message:'patch failed'},503);
      Object.assign(check,structuredClone(body));writes.push({method,role,id:check.id,body:structuredClone(body),journal:publishers[role]?.journal?.value?structuredClone(publishers[role].journal.value):null});return response(check);
    }
    if(route===prefix+'/commits/'+HEAD+'/check-runs')return response({total_count:checks.length,check_runs:checks});
    if(route==='/graphql'){
      assert.equal(method,'POST');assert.match(body.query,/^query /);assert.doesNotMatch(body.query,/mutation/);
      return response({data:{repository:{databaseId:REPOSITORY_ID,nameWithOwner:REPOSITORY,pullRequest:{number:subject.pr,state:'OPEN',isDraft:false,headRefOid:native.pr.head.sha,baseRefOid:native.pr.base.sha,reviewDecision:null,mergeable:'MERGEABLE',mergeStateStatus:f.phase==='owner-window'?'CLEAN':'BLOCKED',autoMergeRequest:null}}}});
    }
    assert.equal(method,'GET','No fixture merge/settings/window mutation route');
    if(route===prefix+'/pulls/'+subject.pr+'/files')return response([{filename:'.github/scripts/formal-g1n-fixture-subject.cjs',status:'modified',sha:HEAD}]);
    if(route===prefix+'/collaborators')return response([{id:OWNER_ID,login:'APGI-cmy',type:'User',role_name:'admin',permissions:{admin:true,push:true,maintain:true}}]);
    if(route===prefix+'/actions/runs')return response({total_count:runs.length+1+(f.diagnostics?.length||0),workflow_runs:[...runs,codeqlRun,...(f.diagnostics||[])]});
    if(route.startsWith(prefix+'/actions/workflows/')){
      const id=Number(route.split('/')[6]),workflow=config.workflows.find(row=>row.id===id),run=runs.find(row=>row.workflow_id===id);
      if(route.endsWith('/runs'))return response({total_count:run?1:0,workflow_runs:run?[run]:[]});
      return response(workflow?{id,path:workflow.path,name:workflow.name,state:'active'}:{id:config.codeqlWorkflowId,path:'.github/workflows/codeql.yml',name:'CodeQL',state:'active'});
    }
    if(route.startsWith(prefix+'/actions/runs/')){
      const id=Number(route.split('/')[6]),index=runs.findIndex(run=>run.id===id);
      if(route.endsWith('/jobs'))return response({total_count:index>=0?jobs[index].length:codeqlJobs.length,jobs:index>=0?jobs[index]:codeqlJobs});
      return response(index>=0?runs[index]:codeqlRun);
    }
    if(route===prefix+'/git/ref/pull/'+subject.pr+'/merge')return response({ref:'refs/pull/'+subject.pr+'/merge',object:{sha:MERGE,type:'commit'}});
    if(route===prefix+'/code-scanning/analyses')return response(analyses);
    if(route===prefix+'/code-scanning/alerts')return response(alerts);
    return old.fetchImpl(url.href,{...options,method});
  }
  f.fetchImpl=fetchImpl;f.apps=apps;f.installations=installations;f.failures=failures;f.phase='held';
  const phase=f.setPhase;f.setPhase=value=>{f.phase=value;phase(value);};
  f.publisherOptions=(role,stateDirectory)=>({role,config,bundleBytes:f.bundleBytes,controlBytes:f.controlBytes,stateDirectory,privateKey:pem(rsa_[role]),...(role==='assurance'?{healthPrivateKey:pem(keys.health)}:{}),fetchImpl});
  f.guardArgs=stage=>({config,bundleBytes:f.bundleBytes,controlBytes:f.controlBytes,token:'g1n-fixture-read-only-token',stage,fetchImpl});
  f.sourceEnvironment=()=>{
    const base=QA_ROOT;fs.mkdirSync(base,{recursive:true});const directory=fs.mkdtempSync(path.join(base,'target-event-')),eventPath=path.join(directory,'event.json');
    fs.writeFileSync(eventPath,canonical({repository:{id:REPOSITORY_ID,full_name:REPOSITORY,owner:{id:OWNER_ID,login:'APGI-cmy'}},pull_request:structuredClone(native.pr)}));
    return {GITHUB_EVENT_NAME:'pull_request_target',GITHUB_REPOSITORY:REPOSITORY,GITHUB_SHA:actualSource,GITHUB_WORKFLOW_SHA:actualSource,GITHUB_WORKSPACE:sourceWorkspace,GITHUB_EVENT_PATH:eventPath,FORMAL_GATE_READ_TOKEN:'g1n-fixture-read-only-token',FORMAL_GATE_REPOSITORY:REPOSITORY,FORMAL_GATE_PR_NUMBER:String(subject.pr),FORMAL_GATE_HEAD_SHA:HEAD,FORMAL_GATE_BASE_SHA:actualSource,FORMAL_GATE_BASE_REF:'main',GATE_PR_NUMBER:String(subject.pr),GATE_PR_HEAD_SHA:HEAD,GATE_PR_BASE_SHA:actualSource,GATE_PR_BASE_REF:'main'};
  };
  // Keep keys private to this test fixture closure; no key is written to disk.
  f._rsaPublic=role=>rsa_[role].publicKey;
  return f;
}
module.exports={makeFixture,realSourceFactory,expectedPlan,canonical,hash,fingerprint,CONTEXTS,B_CONTEXT,HOSTED_CASES,A_PERMISSIONS,B_PERMISSIONS,REPOSITORY,REPOSITORY_ID,OWNER_ID,SOURCE,HEAD,MERGE,QA_ROOT};
