'use strict';
// Actual native/immutable observations and confined public challenge reads. No native writes.
const crypto=require('node:crypto');
const https=require('node:https');
const dns=require('node:dns');
const {performance}=require('node:perf_hooks');
const {isDeepStrictEqual}=require('node:util');
const evidence=require('./formal-g1n-evidence.cjs');
const {core,CONTEXTS,B_CONTEXT,fail}=evidence;
const {readRegularBlob}=require('./formal-g2-controls.cjs');
const {publicIPv4}=require('./formal-g1r-closed.cjs');
const BASELINE_HASH='8b9a85708fd0b86c5f3643428244c0e6e4d57af088d7452461861ed976e92466';
const WRITABLE=['name','target','enforcement','conditions','rules','bypass_actors'];
const PREFIX='/repos/'+core.REPOSITORY;
const effectiveClocks=new WeakMap();
function nativePlan(input){
  const config=evidence.validateConfig(input),baseline=core.copy(require('../../docs/security/activation/pr2090/baseline.json').ruleset_payload);
  if(core.hash(baseline)!==BASELINE_HASH)fail('G1N_BASELINE_SOURCE');
  const required=baseline.rules.find(rule=>rule.type==='required_status_checks').parameters.required_status_checks;
  if(required.length!==CONTEXTS.length||!isDeepStrictEqual(required.map(row=>row.context),CONTEXTS))fail('G1N_BASELINE_CONTEXTS');for(const row of required)row.integration_id=config.formalApp.id;
  const conditions={ref_name:{include:['refs/heads/main'],exclude:[]}};
  const overlay={name:'APGI G1N assurance overlay',target:'branch',enforcement:'active',conditions:core.copy(conditions),bypass_actors:[],rules:[{type:'creation'},{type:'deletion'},{type:'non_fast_forward'},{type:'required_status_checks',parameters:{strict_required_status_checks_policy:true,do_not_enforce_on_create:false,required_status_checks:[...CONTEXTS.map(context=>({context,integration_id:config.formalApp.id})),{context:B_CONTEXT,integration_id:config.assuranceApp.id}]}}]};
  const custodyHeld={name:'APGI G1N owner custody',target:'branch',enforcement:'active',conditions:core.copy(conditions),bypass_actors:[],rules:[{type:'update'}]};
  return {baseline,overlay,custodyHeld,custodyOwnerWindow:{...core.copy(custodyHeld),bypass_actors:[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'pull_request'}]}};
}
function normalizedPayload(value){return Object.fromEntries(WRITABLE.map(key=>[key,core.copy(value[key])]));}
function orderEffective(a,b){const left=core.canonical(a.rule),right=core.canonical(b.rule);return a.rulesetId-b.rulesetId||(left<right?-1:left>right?1:0);}
function providerClock(api){
  const wall=Date.now(),tick=performance.now();if(!api||typeof api!=='object'||!core.positive(api.serverNow)||Math.abs(api.serverNow-wall)>300000)fail('G1N_PROVIDER_CLOCK');
  const previous=effectiveClocks.get(api),floor=previous?previous.value+Math.max(0,Math.floor(tick-previous.tick)):wall;
  const value=Math.max(wall,api.serverNow,floor);effectiveClocks.set(api,{value,tick});return value;
}
async function readFile({api,config,commit,file,maximum=core.MAX_BYTES}){try{return await readRegularBlob({api,config:{repository:config.core.repository},commit,file,maximum});}catch{fail('G1N_IMMUTABLE_READ');}}
async function readReference({api,config,ref}){evidence.reference(ref);const bytes=await readFile({api,config,commit:ref.commit,file:ref.path});if(core.hash(bytes)!==ref.sha256)fail('G1N_REFERENCE_DIGEST');return bytes;}
function materializeSelector(selector,sourceSha,selectorBytes){
  core.exact(selector,['schema','mode','enrollment']);if(selector.schema!=='apgi-g1n-selector-v1'||selector.mode!=='native-v1'||selector.enrollment===null)fail('G1N_PROTECTED_SELECTOR');
  const value=core.copy(selector.enrollment);if(Object.hasOwn(value,'selectorSha256')||!value.core||Object.hasOwn(value.core,'sourceSha'))fail('G1N_SELECTOR_CYCLE');value.selectorSha256=core.hash(selectorBytes);value.core.sourceSha=sourceSha;return evidence.validateConfig(value);
}
async function observeNative({api,config:input,subject:expectedSubject,phase}){
  try{
    const config=evidence.validateConfig(input),subject=core.copy(expectedSubject);core.validateSubject(subject,config.core);if(!['held','owner-window','retained-existing'].includes(phase))fail('G1N_NATIVE_PHASE');let selectedPhase=phase;
    const plan=nativePlan(config),get=async route=>(await api.request('GET',PREFIX+route)).value;
    const repo=await get(''),main=await get('/git/ref/heads/main'),pr=await get('/pulls/'+subject.pr);
    if(repo.id!==core.REPOSITORY_ID||repo.full_name!==core.REPOSITORY||repo.private!==false||repo.visibility!=='public'||repo.owner?.id!==core.OWNER_ID||repo.owner.login!=='APGI-cmy'||repo.owner.type!=='User'||repo.default_branch!=='main'||repo.allow_auto_merge!==false||main.object?.sha!==config.core.sourceSha||main.object.type!=='commit')fail('G1N_NATIVE_REPOSITORY');
    if(pr.number!==subject.pr||pr.state!=='open'||pr.merged!==false||typeof pr.draft!=='boolean'||pr.user?.id!==core.OWNER_ID||pr.user.login!=='APGI-cmy'||pr.user.type!=='User'||pr.head?.sha!==subject.head||pr.base?.sha!==subject.base||pr.base.ref!=='main'||pr.base.repo?.id!==core.REPOSITORY_ID||pr.base.repo.full_name!==core.REPOSITORY||pr.auto_merge!==null||!core.positive(pr.commits)||pr.commits>250)fail('G1N_NATIVE_PR');
    const commits=await api.list(PREFIX+'/pulls/'+subject.pr+'/commits',null);
    if(commits.length!==pr.commits||new Set(commits.map(row=>row.sha)).size!==commits.length||!commits.some(row=>row.sha===subject.head)||commits.some(row=>!core.sha(row.sha)||row.author?.id!==core.OWNER_ID||row.committer?.id!==core.OWNER_ID))fail('G1N_NATIVE_PRODUCERS');
    const ids=Object.values(config.rulesetIds),listed=await api.list(PREFIX+'/rulesets?includes_parents=true',null);
    if(listed.length>100||listed.some(row=>!core.positive(row.id)||!['active','disabled','evaluate'].includes(row.enforcement)||!['branch','tag','push'].includes(row.target))||new Set(listed.map(row=>row.id)).size!==listed.length||!isDeepStrictEqual(listed.filter(row=>row.enforcement==='active'&&row.target==='branch').map(row=>row.id).sort((a,b)=>a-b),[...ids].sort((a,b)=>a-b)))fail('G1N_NATIVE_RULESET_INVENTORY');
    const rulesets=[];for(const name of ['baseline','overlay','custody']){
      const id=config.rulesetIds[name],raw=await get('/rulesets/'+id);
      if(raw.id!==id||raw.source_type!=='Repository'||raw.source!==core.REPOSITORY)fail('G1N_NATIVE_RULESET_SOURCE');const payload=normalizedPayload(raw);
      if(name==='custody'&&phase==='retained-existing'){
        if(isDeepStrictEqual(payload,plan.custodyHeld))selectedPhase='held';
        else if(isDeepStrictEqual(payload,plan.custodyOwnerWindow))selectedPhase='owner-window';
        else fail('G1N_NATIVE_RULESET_DRIFT');
      }
      const expected=name==='custody'?(selectedPhase==='held'?plan.custodyHeld:plan.custodyOwnerWindow):plan[name];
      if(!isDeepStrictEqual(payload,expected))fail('G1N_NATIVE_RULESET_DRIFT');rulesets.push({id,payload});
    }
    const rawRules=await get('/rules/branches/main');if(!Array.isArray(rawRules)||rawRules.length>100)fail('G1N_NATIVE_EFFECTIVE');
    const effective=rawRules.map(raw=>{if(!ids.includes(raw.ruleset_id)||raw.ruleset_source!==core.REPOSITORY||raw.ruleset_source_type!=='Repository')fail('G1N_NATIVE_EFFECTIVE_SOURCE');const rule=core.copy(raw);delete rule.ruleset_id;delete rule.ruleset_source;delete rule.ruleset_source_type;return {rulesetId:raw.ruleset_id,rule};}).sort(orderEffective);
    const expectedRules=rulesets.flatMap(row=>row.payload.rules.map(rule=>({rulesetId:row.id,rule}))).sort(orderEffective);if(!isDeepStrictEqual(effective,expectedRules))fail('G1N_NATIVE_EFFECTIVE_DRIFT');
    const collaborators=await api.list(PREFIX+'/collaborators?affiliation=all',null),admins=collaborators.filter(row=>row.permissions?.admin===true);
    if(collaborators.length>100||admins.length!==1||admins[0].id!==core.OWNER_ID||admins[0].login!=='APGI-cmy'||admins[0].type!=='User')fail('G1N_OWNER_ADMIN_INVENTORY');
    const selectorBytes=await readFile({api,config,commit:config.core.sourceSha,file:'.github/formal-g1n-policy.json'}),selector=core.parseCanonical(selectorBytes);
    if(core.hash(selectorBytes)!==config.selectorSha256||!isDeepStrictEqual(materializeSelector(selector,config.core.sourceSha,selectorBytes),config))fail('G1N_SELECTOR_ENROLLMENT');
    const registryBytes=await readFile({api,config,commit:config.core.sourceSha,file:config.core.registryPath});if(core.hash(registryBytes)!==config.core.registrySha256)fail('G1N_REGISTRY_SOURCE');
    const registryEnvelope=core.parseCanonical(registryBytes),enrolled=core.registryFor(config.core,registryEnvelope,providerClock(api));
    for(const role of enrolled.registry.roles){if(core.hash(await readFile({api,config,commit:config.core.sourceSha,file:role.contractPath}))!==role.contractSha256)fail('G1N_ROLE_SOURCE');}
    if(core.hash(await readFile({api,config,commit:config.core.sourceSha,file:'governance/CANON_INVENTORY.json'}))!==config.core.canonSha256)fail('G1N_CANON_SOURCE');
    const build={};for(const file of core.BUILD_PATHS)build[file]=core.hash(await readFile({api,config,commit:config.core.sourceSha,file}));if(core.hash(build)!==config.core.buildSha256)fail('G1N_CORE_BUILD_SOURCE');
    if(core.hash(await readFile({api,config,commit:config.core.sourceSha,file:'.github/workflows/codeql.yml'}))!==config.codeqlWorkflowSha256)fail('G1N_CODEQL_SOURCE');
    for(const workflow of config.workflows){if(core.hash(await readFile({api,config,commit:config.core.sourceSha,file:workflow.path}))!==workflow.sha256)fail('G1N_WORKFLOW_SOURCE');}
    const normalized={repo:{id:repo.id,ownerId:repo.owner.id,visibility:repo.visibility,defaultBranch:repo.default_branch,allowAutoMerge:repo.allow_auto_merge},main:main.object.sha,pr:{number:pr.number,head:pr.head.sha,base:pr.base.sha,creatorId:pr.user.id,autoMerge:pr.auto_merge},commits:commits.map(row=>({sha:row.sha,authorId:row.author.id,committerId:row.committer.id})),rulesets:rulesets.sort((a,b)=>a.id-b.id),effective};
    const held=core.copy(normalized);held.rulesets.find(row=>row.id===config.rulesetIds.custody).payload=core.copy(plan.custodyHeld);
    return {phase:selectedPhase,subject,pr:core.copy(pr),commits:normalized.commits,commitShas:commits.map(row=>row.sha),normalized,nativeDigest:core.hash(normalized),heldNativeDigest:core.hash(held),nativePlanDigest:core.hash(plan),registryEnvelope,registry:core.copy(enrolled.registry),observedAt:providerClock(api),collaborators:core.copy(collaborators)};
  }catch(error){if(typeof error?.code==='string'&&/^G1[NR]_/.test(error.code))throw error;fail('G1N_NATIVE_OBSERVATION_REFUSED');}
}
async function publicBytes({origin,path,query,fetchImpl,maximum=core.MAX_BYTES,timeoutMs=10000}){
  core.origin(origin);if(!['/v1/g1r/current','/v1/g1n/health','/v1/g1n/evidence'].includes(path)||!Number.isSafeInteger(maximum)||maximum<1||maximum>core.MAX_BYTES||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000)fail('G1N_PUBLIC_ROUTE');
  const url=new URL(origin+path);core.canonical(query);if(!query||typeof query!=='object'||Array.isArray(query)||Object.keys(query).length>8||Object.entries(query).some(([key,value])=>!core.id(key)||typeof value!=='string'||value.length>4096))fail('G1N_PUBLIC_QUERY');for(const [key,value]of Object.entries(query))url.searchParams.set(key,value);
  const started=performance.now(),remaining=()=>{const value=timeoutMs-(performance.now()-started);if(value<=0)fail('G1N_PUBLIC_TIMEOUT');return Math.max(1,Math.floor(value));};let bytes,date;
  if(fetchImpl!==undefined){
    if(typeof fetchImpl!=='function')fail('G1N_HTTP_BOUNDARY');const response=await fetchImpl(url.href,{method:'GET',redirect:'error',signal:AbortSignal.timeout(remaining()),headers:{Accept:'application/json','User-Agent':'APGI-G1N-read-only-challenge'}});
    if(!response.ok||response.status<200||response.status>=300||Number(response.headers.get('content-length')||0)>maximum)fail('G1N_PUBLIC_HTTP');const chunks=[];let size=0;for await(const chunk of response.body){remaining();if(!(chunk instanceof Uint8Array))fail('G1N_PUBLIC_BODY');size+=chunk.byteLength;if(size>maximum)fail('G1N_PUBLIC_BOUND');chunks.push(Buffer.from(chunk));}bytes=Buffer.concat(chunks);date=response.headers.get('date');
  }else{
    const raw=await new Promise((resolve,reject)=>{let request,response,settled=false;const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);if(error){response?.destroy();request?.destroy();reject(error);}else resolve(value);};const timer=setTimeout(()=>finish(new core.G1RError('G1N_PUBLIC_TIMEOUT')),timeoutMs);
      Promise.resolve().then(()=>dns.promises.lookup(url.hostname,{all:true,verbatim:true})).then(answers=>{if(settled)return;if(!Array.isArray(answers)||!answers.length||answers.length>32||answers.some(row=>row.family!==4||!publicIPv4(row.address)))fail('G1N_PUBLIC_ADDRESS');const address=answers[0].address;
        request=https.request({protocol:'https:',hostname:url.hostname,port:443,path:url.pathname+url.search,method:'GET',servername:url.hostname,rejectUnauthorized:true,agent:false,headers:{Accept:'application/json','User-Agent':'APGI-G1N-read-only-challenge'},lookup:(host,options,callback)=>{if(host!==url.hostname){callback(new core.G1RError('G1N_PUBLIC_HOST'));return;}if(options.all)callback(null,[{address,family:4}]);else callback(null,address,4);}},incoming=>{response=incoming;if(settled){response.destroy();return;}if(!Number.isInteger(response.statusCode)||response.statusCode<200||response.statusCode>=300||Number(response.headers['content-length']||0)>maximum){finish(new core.G1RError('G1N_PUBLIC_HTTP'));return;}const chunks=[];let size=0;response.on('data',chunk=>{if(settled)return;if(!(chunk instanceof Uint8Array)){finish(new core.G1RError('G1N_PUBLIC_BODY'));return;}size+=chunk.byteLength;if(size>maximum)finish(new core.G1RError('G1N_PUBLIC_BOUND'));else chunks.push(Buffer.from(chunk));});response.on('error',()=>finish(new core.G1RError('G1N_PUBLIC_HTTP')));response.on('aborted',()=>finish(new core.G1RError('G1N_PUBLIC_HTTP')));response.on('end',()=>finish(null,{bytes:Buffer.concat(chunks),date:response.headers.date}));});request.on('error',()=>finish(new core.G1RError('G1N_PUBLIC_HTTP')));request.setTimeout(remaining(),()=>finish(new core.G1RError('G1N_PUBLIC_TIMEOUT')));request.end();
      }).catch(()=>finish(new core.G1RError('G1N_PUBLIC_HTTP')));
    });bytes=raw.bytes;date=raw.date;
  }
  remaining();const serverNow=Date.parse(date);if(!core.positive(serverNow)||Math.abs(serverNow-Date.now())>300000)fail('G1N_PUBLIC_CLOCK');return {bytes,serverNow};
}
async function publicJSON(options){const result=await publicBytes(options);return {...result,value:core.parseCanonical(result.bytes)};}
async function currentCheckpoint({config:input,packet,fetchImpl,now,nonce=crypto.randomBytes(32).toString('hex')}){
  const config=evidence.validateConfig(input);if(!core.id(nonce))fail('G1N_CHALLENGE_NONCE');const result=await publicJSON({origin:config.core.providerOrigin,path:config.core.providerPath,query:{subject:core.hash(packet.subject),control:packet.semantic.controlDigest,nonce},fetchImpl});
  const time=Math.max(Date.now(),now,result.serverNow);if(!core.positive(now)||Math.abs(now-result.serverNow)>30000)fail('G1N_CHALLENGE_CLOCK');
  const enrolled=core.registryFor(config.core,packet.registryEnvelope,time),envelope=result.value;core.exact(envelope,['schema','payload','signature']);if(envelope.schema!=='apgi-g1r-checkpoint-v1'||typeof envelope.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(envelope.signature))fail('G1N_CHECKPOINT_SIGNATURE');const signature=Buffer.from(envelope.signature,'base64');if(signature.length!==64||signature.toString('base64')!==envelope.signature||!crypto.verify(null,Buffer.concat([Buffer.from('APGI-G1R/v1/checkpoint\0'),Buffer.from(core.canonical(envelope.payload))]),enrolled.provider.key,signature))fail('G1N_CHECKPOINT_SIGNATURE');
  const value=envelope.payload;core.exact(value,['subjectDigest','controlDigest','inspectionNonce','ledgerId','stateStoreId','sequence','currentVerdictDigest','status','revokedFingerprints','issuedAt','expiresAt']);const validity=evidence.bounds(value,time,30000);
  if(value.subjectDigest!==core.hash(packet.subject)||!core.digest(value.controlDigest)||!core.digest(value.currentVerdictDigest)||value.inspectionNonce!==nonce||value.ledgerId!==config.core.ledgerId||value.stateStoreId!==config.core.stateStoreId||!core.positive(value.sequence)||value.sequence<packet.semantic.minimumSequence||!['PASS','REJECTION','REVOKED'].includes(value.status)||!Array.isArray(value.revokedFingerprints)||value.revokedFingerprints.length>32||value.revokedFingerprints.some(item=>!core.digest(item))||new Set(value.revokedFingerprints).size!==value.revokedFingerprints.length||validity.issued<enrolled.provider.issued||validity.expires>enrolled.provider.expires)fail('G1N_CHECKPOINT_BINDING');
  // Authentic negative/current-cohort changes retain sequence provenance for a durable hold.
  const revoked=value.revokedFingerprints.some(item=>packet.usedFingerprints.includes(item)),eligible=value.status==='PASS'&&!revoked&&value.controlDigest===packet.semantic.controlDigest&&value.currentVerdictDigest===packet.semantic.verdictDigest;
  const logical={subjectDigest:value.subjectDigest,controlDigest:value.controlDigest,ledgerId:value.ledgerId,stateStoreId:value.stateStoreId,sequence:value.sequence,currentVerdictDigest:value.currentVerdictDigest,status:value.status,revokedFingerprints:[...value.revokedFingerprints].sort()};return {eligible,revoked,status:value.status,logical,receipt:core.copy(envelope),nonce,observedAt:result.serverNow,sequence:value.sequence,expiresAt:validity.expires};
}
async function loadPacket({api,config:input,bundleBytes,controlBytes,subject,native,admittedAt=null}){
  const config=evidence.validateConfig(input),control=core.parseCanonical(controlBytes),bundle=core.parseCanonical(bundleBytes),expectedSubject=core.copy(subject),observed=core.copy({registryEnvelope:native.registryEnvelope,heldNativeDigest:native.heldNativeDigest,commitShas:native.commitShas});core.exact(control,['schema','payload','signature']);
  const inventoryBytes=await readReference({api,config,ref:control.payload.inventoryRef}),hostedProofBytes=control.payload.hostedProofRef===null?null:await readReference({api,config,ref:control.payload.hostedProofRef});
  const arguments_={config,bundleBytes:Buffer.from(core.canonical(bundle)),controlBytes:Buffer.from(core.canonical(control)),registryEnvelope:observed.registryEnvelope,subject:expectedSubject,nativeDigest:observed.heldNativeDigest,commitShas:observed.commitShas,inventoryBytes,hostedProofBytes,now:providerClock(api),admittedAt};
  const packet=evidence.verifyPacket(arguments_);
  const references=[...packet.inventory.identities.flatMap(row=>row.evidence),...packet.inventory.automation.flatMap(row=>row.evidence),...(packet.hostedProof?packet.hostedProof.cases.flatMap(row=>row.evidence):[])];const seen=new Set();for(const ref of references){const id=ref.commit+':'+ref.path+':'+ref.sha256;if(!seen.has(id)){seen.add(id);await readReference({api,config,ref});}}
  for(const row of bundle.evidence){const bytes=await readFile({api,config,commit:expectedSubject.head,file:row.path});if(core.hash(bytes)!==row.sha256)fail('G1N_SEMANTIC_EVIDENCE');}
  return evidence.verifyPacket({...arguments_,now:providerClock(api)});
}
module.exports={nativePlan,observeNative,readFile,readReference,materializeSelector,publicBytes,publicJSON,currentCheckpoint,loadPacket,providerClock,normalizedPayload,orderEffective};
