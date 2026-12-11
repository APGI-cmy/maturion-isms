'use strict';
// CLOSED-ONLY read inspection. No check publisher, native mutation or release path.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const https=require('node:https');
const dns=require('node:dns');
const net=require('node:net');
const {performance}=require('node:perf_hooks');
const {isDeepStrictEqual}=require('node:util');
const {ReadOnlyGitHubApi}=require('./formal-release-guard.cjs');
const {readRegularBlob}=require('./formal-g2-controls.cjs');
const e=require('./formal-g1r-evidence.cjs');
const BASELINE_ID=12682591,BASELINE_HASH='8b9a85708fd0b86c5f3643428244c0e6e4d57af088d7452461861ed976e92466';
const CODEQL_HASH='5261dbdebd1711aa5b82e86675fa2dd3523d2b2bf4c46b19a679885d9e2352c2';
const PREFIX='/repos/'+e.REPOSITORY;
const WRITABLE=['name','target','enforcement','conditions','rules','bypass_actors'];
function payload(value){return Object.fromEntries(WRITABLE.map(key=>[key,e.copy(value[key])]));}
function compare(a,b){const left=e.canonical(a.rule),right=e.canonical(b.rule);return a.rulesetId-b.rulesetId||(left<right?-1:left>right?1:0);}
function custody(){return {name:'APGI G1-R closed custody',target:'branch',enforcement:'active',conditions:{ref_name:{include:['refs/heads/main'],exclude:[]}},bypass_actors:[],rules:[{type:'update'},{type:'deletion'},{type:'non_fast_forward'}]};}
function baseline(){const value=require('../../docs/security/activation/pr2090/baseline.json').ruleset_payload;if(e.hash(value)!==BASELINE_HASH)e.fail('G1R_BASELINE_SOURCE');return e.copy(value);}
async function snapshot(api,manifest,bundle){
  const get=async route=>(await api.request('GET',PREFIX+route)).value;
  const repo=await get(''),main=await get('/git/ref/heads/main'),pr=await get('/pulls/'+manifest.canaryPrNumber);
  if(repo.id!==e.REPOSITORY_ID||repo.full_name!==e.REPOSITORY||repo.private!==false||repo.visibility!=='public'||repo.owner?.id!==e.OWNER_ID||repo.owner.login!=='APGI-cmy'||repo.owner.type!=='User'||repo.default_branch!=='main'||repo.allow_auto_merge!==false||main.object?.sha!==manifest.sourceSha||main.object.type!=='commit')e.fail('G1R_NATIVE_REPOSITORY');
  if(pr.number!==manifest.canaryPrNumber||pr.state!=='open'||pr.merged!==false||typeof pr.draft!=='boolean'||pr.user?.id!==e.OWNER_ID||pr.user.login!=='APGI-cmy'||pr.user.type!=='User'||pr.head?.sha!==bundle.subject.head||!e.sha(pr.head.sha)||pr.base?.sha!==manifest.sourceSha||pr.base.ref!=='main'||pr.base.repo?.id!==e.REPOSITORY_ID||pr.base.repo.full_name!==e.REPOSITORY||pr.auto_merge!==null||!e.positive(pr.commits)||pr.commits>250)e.fail('G1R_NATIVE_PR');
  const commits=await api.list(PREFIX+'/pulls/'+manifest.canaryPrNumber+'/commits',null);
  if(commits.length!==pr.commits||new Set(commits.map(item=>item.sha)).size!==commits.length||!commits.some(item=>item.sha===pr.head.sha)||commits.some(item=>!e.sha(item.sha)||item.author?.id!==e.OWNER_ID||item.committer?.id!==e.OWNER_ID))e.fail('G1R_NATIVE_PRODUCERS');
  const ids=[BASELINE_ID,manifest.custodyRulesetId,...manifest.additionalRulesets.map(item=>item.id)],listed=await api.list(PREFIX+'/rulesets?includes_parents=true',null);
  if(listed.length>100||listed.some(item=>!e.positive(item.id)||!['active','disabled','evaluate'].includes(item.enforcement)||!['branch','tag','push'].includes(item.target))||new Set(listed.map(item=>item.id)).size!==listed.length)e.fail('G1R_NATIVE_RULESETS');
  const active=listed.filter(item=>item.enforcement==='active'&&item.target==='branch');
  if(!isDeepStrictEqual(active.map(item=>item.id).sort((a,b)=>a-b),[...ids].sort((a,b)=>a-b)))e.fail('G1R_NATIVE_RULESETS');
  const rulesets=[];
  for(const id of ids){
    const observed=await get('/rulesets/'+id);
    if(observed.id!==id||observed.source_type!=='Repository'||observed.source!==e.REPOSITORY)e.fail('G1R_NATIVE_RULESET_SOURCE');
    const normalized=payload(observed);
    if(id===BASELINE_ID){if(!isDeepStrictEqual(normalized,baseline()))e.fail('G1R_NATIVE_BASELINE');}
    else if(id===manifest.custodyRulesetId){if(!isDeepStrictEqual(normalized,custody()))e.fail('G1R_NATIVE_CUSTODY');}
    else{
      const expected=manifest.additionalRulesets.find(item=>item.id===id);
      if(e.hash(normalized)!==expected.payloadSha256||normalized.target!=='branch'||normalized.enforcement!=='active'||!isDeepStrictEqual(normalized.bypass_actors,[])||!isDeepStrictEqual(normalized.conditions,{ref_name:{include:['refs/heads/main'],exclude:[]}})||!Array.isArray(normalized.rules)||!normalized.rules.length)e.fail('G1R_NATIVE_ADDITIONAL_RULESET');
    }
    rulesets.push({id,payload:normalized});
  }
  const effectiveRaw=await get('/rules/branches/main');if(!Array.isArray(effectiveRaw)||effectiveRaw.length>100)e.fail('G1R_NATIVE_EFFECTIVE');
  const effective=effectiveRaw.map(item=>{if(!ids.includes(item.ruleset_id)||item.ruleset_source!==e.REPOSITORY||item.ruleset_source_type!=='Repository')e.fail('G1R_NATIVE_EFFECTIVE_SOURCE');const rule=e.copy(item);delete rule.ruleset_id;delete rule.ruleset_source;delete rule.ruleset_source_type;return {rulesetId:item.ruleset_id,rule};}).sort(compare);
  const expected=rulesets.flatMap(item=>item.payload.rules.map(rule=>({rulesetId:item.id,rule}))).sort(compare);
  if(!isDeepStrictEqual(effective,expected))e.fail('G1R_NATIVE_EFFECTIVE');
  const normalized={repo:{id:repo.id,ownerId:repo.owner.id,visibility:repo.visibility,defaultBranch:repo.default_branch,allowAutoMerge:repo.allow_auto_merge},main:main.object.sha,pr:{number:pr.number,head:pr.head.sha,base:pr.base.sha,creatorId:pr.user.id,autoMerge:pr.auto_merge},commits:commits.map(item=>({sha:item.sha,authorId:item.author.id,committerId:item.committer.id})),rulesets:rulesets.sort((a,b)=>a.id-b.id),effective};
  return {value:normalized,digest:e.hash(normalized),observedAt:api.serverNow};
}
function publicIPv4(address){
  if(net.isIP(address)!==4)return false;
  const [a,b,c]=address.split('.').map(Number);
  return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||(b===0&&(c===0||c===2))||(b===88&&c===99)))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
}
async function publicHttpsGet(url,remaining){
  e.origin(url.origin);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/v1/g1r/current')e.fail('G1R_PROVIDER_ORIGIN');
  const duration=Math.min(10000,Math.floor(remaining()));if(!e.positive(duration))e.fail('G1R_PROVIDER_TIMEOUT');
  return new Promise((resolve,reject)=>{
    let request,response,settled=false;
    const finish=(error,value)=>{
      if(settled)return;settled=true;clearTimeout(timer);
      if(error){if(response)response.destroy();if(request)request.destroy();reject(error instanceof e.G1RError?error:new e.G1RError('G1R_PROVIDER_HTTP'));}else resolve(value);
    };
    // Absolute wall deadline covers DNS, connect/TLS and continuously active streams.
    const timer=setTimeout(()=>finish(new e.G1RError('G1R_PROVIDER_TIMEOUT')),duration);
    Promise.resolve().then(()=>dns.promises.lookup(url.hostname,{all:true,verbatim:true})).then(answers=>{
      if(settled)return;
      if(!Array.isArray(answers)||!answers.length||answers.length>32||answers.some(item=>item.family!==4||!publicIPv4(item.address)))e.fail('G1R_PROVIDER_ADDRESS');
      const address=answers[0].address;
      request=https.request({protocol:'https:',hostname:url.hostname,port:443,path:url.pathname+url.search,method:'GET',servername:url.hostname,rejectUnauthorized:true,agent:false,headers:{Accept:'application/json','User-Agent':'APGI-G1R-closed-inspection'},lookup:(hostname,options,callback)=>{if(hostname!==url.hostname){callback(new e.G1RError('G1R_PROVIDER_HOST'));return;}if(options.all)callback(null,[{address,family:4}]);else callback(null,address,4);}},incoming=>{
        response=incoming;if(settled){response.destroy();return;}const chunks=[];let size=0;
        if(!Number.isInteger(response.statusCode)||response.statusCode<200||response.statusCode>=300||Number(response.headers['content-length']||0)>e.MAX_BYTES){finish(new e.G1RError('G1R_PROVIDER_HTTP'));return;}
        response.on('data',chunk=>{if(settled)return;if(!(chunk instanceof Uint8Array)){finish(new e.G1RError('G1R_PROVIDER_BOUND'));return;}size+=chunk.byteLength;if(size>e.MAX_BYTES)finish(new e.G1RError('G1R_PROVIDER_BOUND'));else chunks.push(Buffer.from(chunk));});
        response.on('error',()=>finish(new e.G1RError('G1R_PROVIDER_HTTP')));
        response.on('aborted',()=>finish(new e.G1RError('G1R_PROVIDER_HTTP')));
        response.on('end',()=>finish(null,{bytes:Buffer.concat(chunks),date:response.headers.date}));
      });
      request.setTimeout(duration,()=>finish(new e.G1RError('G1R_PROVIDER_TIMEOUT')));
      request.on('error',()=>finish(new e.G1RError('G1R_PROVIDER_HTTP')));request.end();
    }).catch(error=>finish(error));
  });
}
async function checkpoint(manifest,result,fetchImpl,remaining,githubNow){
  const nonce=crypto.randomBytes(32).toString('hex'),url=new URL(manifest.providerOrigin+manifest.providerPath);
  url.searchParams.set('subject',e.hash(result.subject));url.searchParams.set('control',result.controlDigest);url.searchParams.set('nonce',nonce);
  let raw;
  if(fetchImpl){
    const response=await fetchImpl(url.href,{method:'GET',redirect:'error',signal:AbortSignal.timeout(Math.min(10000,remaining())),headers:{Accept:'application/json','User-Agent':'APGI-G1R-closed-inspection'}});
    if(!response.ok||response.status<200||response.status>=300||Number(response.headers.get('content-length')||0)>e.MAX_BYTES)e.fail('G1R_PROVIDER_HTTP');
    const chunks=[];let size=0;for await(const chunk of response.body){if(!(chunk instanceof Uint8Array))e.fail('G1R_PROVIDER_BOUND');size+=chunk.byteLength;if(size>e.MAX_BYTES)e.fail('G1R_PROVIDER_BOUND');chunks.push(Buffer.from(chunk));}
    raw={bytes:Buffer.concat(chunks),date:response.headers.get('date')};
  }else raw=await publicHttpsGet(url,remaining);
  remaining();const providerNow=Date.parse(raw.date);
  if(!Number.isFinite(providerNow)||Math.abs(providerNow-Date.now())>300000||Math.abs(providerNow-githubNow)>30000)e.fail('G1R_PROVIDER_CLOCK');
  const envelope=e.parseCanonical(raw.bytes),now=Math.max(providerNow,githubNow);
  return {...e.verifyCheckpoint({envelope,manifest,result,nonce,now}),observedAt:providerNow,nonce};
}
async function inspectClosed(input){
  try{
    if(!input)e.fail('G1R_INSPECTION_OPTIONS');e.exact(input,['bundleBytes','fetchImpl','manifest','token'].filter(key=>key!=='fetchImpl'||Object.hasOwn(input,key)));
    const manifest=e.copy(e.validateManifest(input.manifest)),bundle=e.copy(e.bundleShape(e.parseCanonical(input.bundleBytes),manifest));
    const token=input.token,fetchImpl=input.fetchImpl;
    if(typeof token!=='string'||!token||token.length>8192||/[\r\n]/.test(token)||fetchImpl!==undefined&&typeof fetchImpl!=='function')e.fail('G1R_READ_CREDENTIAL');
    const started=performance.now(),remaining=()=>{const value=45000-(performance.now()-started);if(!Number.isFinite(value)||value<=0)e.fail('G1R_INSPECTION_BUDGET');return Math.max(1,Math.floor(value));};
    const actualFetch=fetchImpl||globalThis.fetch;
    const api=new ReadOnlyGitHubApi({token,fetchImpl:async(url,options)=>{const limit=remaining(),signal=AbortSignal.any([options.signal,AbortSignal.timeout(limit)]),response=await actualFetch(url,{...options,signal});remaining();return response;}});
    const first=await snapshot(api,manifest,bundle);
    if(!Number.isSafeInteger(first.observedAt))e.fail('G1R_NATIVE_CLOCK');
    const read=async(file,ref)=>{remaining();const bytes=await readRegularBlob({api,config:{repository:e.REPOSITORY},commit:ref,file});remaining();return bytes;};
    const registryBytes=await read(manifest.registryPath,manifest.sourceSha);
    if(e.hash(registryBytes)!==manifest.registrySha256)e.fail('G1R_REGISTRY_DIGEST');
    const registryEnvelope=e.parseCanonical(registryBytes),enrolled=e.registryFor(manifest,registryEnvelope,api.serverNow);
    for(const role of enrolled.registry.roles){if(e.hash(await read(role.contractPath,manifest.sourceSha))!==role.contractSha256)e.fail('G1R_CONTRACT_SOURCE');}
    if(e.hash(await read('governance/CANON_INVENTORY.json',manifest.sourceSha))!==manifest.canonSha256||e.hash(await read('.github/workflows/codeql.yml',manifest.sourceSha))!==CODEQL_HASH)e.fail('G1R_CANON_CODEQL_SOURCE');
    const build={};for(const file of e.BUILD_PATHS)build[file]=e.hash(await read(file,manifest.sourceSha));if(e.hash(build)!==manifest.buildSha256)e.fail('G1R_BUILD_SOURCE');
    for(const entry of bundle.evidence){if(e.hash(await read(entry.path,bundle.subject.head))!==entry.sha256)e.fail('G1R_SUPPORTING_EVIDENCE');}
    const verify=now=>e.verifyClosedEvidence({manifest,registryEnvelope,bundle,subject:bundle.subject,nativeDigest:first.digest,producerCommitShas:first.value.commits.map(item=>item.sha),now});
    let result=verify(api.serverNow);
    const checkpoint1=await checkpoint(manifest,result,fetchImpl,remaining,api.serverNow);
    const second=await snapshot(api,manifest,bundle);
    if(first.digest!==second.digest||!isDeepStrictEqual(first.value,second.value)||!Number.isSafeInteger(second.observedAt)||second.observedAt<first.observedAt||second.observedAt-first.observedAt>45000)e.fail('G1R_NATIVE_CHANGED');
    result=verify(Math.max(api.serverNow,checkpoint1.observedAt));
    const checkpoint2=await checkpoint(manifest,result,fetchImpl,remaining,api.serverNow);
    if(checkpoint1.nonce===checkpoint2.nonce||!isDeepStrictEqual(checkpoint1.logical,checkpoint2.logical)||checkpoint2.observedAt<checkpoint1.observedAt)e.fail('G1R_CURRENT_STATE_CHANGED');
    const finalNow=Math.max(api.serverNow,checkpoint1.observedAt,checkpoint2.observedAt);result=verify(finalNow);
    for(const item of [checkpoint1,checkpoint2])e.verifyCheckpoint({envelope:item.receipt,manifest,result,nonce:item.nonce,now:finalNow});remaining();
    return {status:'closed-assessment-observed',subject:result.subject,evidenceDigest:result.evidenceDigest,verdictDigest:result.verdictDigest,controlDigest:result.controlDigest,nativeDigest:result.nativeDigest,checkpoints:[checkpoint1.receipt,checkpoint2.receipt],nativeObservedAt:[new Date(first.observedAt).toISOString(),new Date(second.observedAt).toISOString()],providerObservedAt:[new Date(checkpoint1.observedAt).toISOString(),new Date(checkpoint2.observedAt).toISOString()],build_fingerprint_scope:'two-new-modules-only; full runtime/image integrity not established',...e.closedOnlyOutcome()};
  }catch(error){if(error instanceof e.G1RError)throw error;e.fail('G1R_INSPECTION_REFUSED');}
}
function externalFile(filename){
  if(typeof filename!=='string'||!filename)e.fail('G1R_FILE');
  const original=fs.lstatSync(filename),resolved=fs.realpathSync(filename),stat=fs.statSync(resolved);
  if(original.isSymbolicLink()||!original.isFile()||!stat.isFile()||stat.size<1||stat.size>e.MAX_BYTES||/(?:^|[\\/])OneDrive[^\\/]*(?:[\\/]|$)/i.test(resolved))e.fail('G1R_EXTERNAL_FILE');
  let directory=path.dirname(resolved);while(true){if(fs.existsSync(path.join(directory,'.git')))e.fail('G1R_EXTERNAL_FILE');const parent=path.dirname(directory);if(parent===directory)break;directory=parent;}
  const bytes=fs.readFileSync(resolved);if(bytes.length!==stat.size)e.fail('G1R_FILE_CHANGED');return bytes;
}
function options(args){if(args.length!==4||args[0]!=='--manifest-file'||args[2]!=='--bundle-file'||!args[1]||!args[3])e.fail('G1R_CLI_OPTIONS');return {manifestPath:args[1],bundlePath:args[3]};}
if(require.main===module){
  (async()=>{const token=process.env.G1R_READ_TOKEN;delete process.env.G1R_READ_TOKEN;const selected=options(process.argv.slice(2)),manifest=e.parseCanonical(externalFile(selected.manifestPath)),bundleBytes=externalFile(selected.bundlePath);console.log(JSON.stringify(await inspectClosed({manifest,bundleBytes,token}),null,2));})().catch(()=>{console.error('G1R_INSPECTION_BLOCKED: no publication, release, merge or activation authority.');process.exitCode=1;});
}
module.exports={inspectClosed,publicIPv4,publicHttpsGet,externalFile,options};
