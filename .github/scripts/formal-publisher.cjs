'use strict';
// External, independently deployed GitHub App broker. Never import PR code/data as policy.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const crypto=require('node:crypto');
const {reviewEnvelope,latestReviews,validatePolicy}=require('./formal-evidence.cjs');
const {boundAudience}=require('./formal-publisher-identity.cjs');
const CONTEXTS=Object.freeze(['merge-gate/verdict','governance/alignment','stop-and-fix/enforcement','agent-contract/authority-check']);
const PERMISSIONS=Object.freeze({actions:'read',checks:'write',pull_requests:'read',metadata:'read'});
const WORKFLOWS=Object.freeze([
  {path:'.github/workflows/merge-gate-interface.yml',name:'Merge Gate Interface',requiredJobs:['Classify PR Type','merge-gate/verdict','governance/alignment','agent-contract/self-modification-prevention','stop-and-fix/enforcement','governance/artifact-path-enforcement','formal-source/identity'],optionalJobs:[]},
  {path:'.github/workflows/agent-contract-audit.yml',name:'Agent Contract Audit',requiredJobs:['agent-contract/diff-report','agent-contract/authority-check','formal-source/identity'],optionalJobs:['agent-contract/cs2-authorization','agent-contract/actor-authority','agent-contract/iaa-assurance-token']},
  {path:'.github/workflows/agent-contract-format-gate.yml',name:'Agent Contract Format Gate',requiredJobs:['agent-contract-format/detect','agent-contract-format/verdict','formal-source/identity'],optionalJobs:['agent-contract-format/yaml-validation','agent-contract-format/placeholder-check']}
]);
const EVENTS=Object.freeze(['workflow_run','pull_request','pull_request_review','check_run','check_suite']);
const MAX_BODY=1024*1024, MAX_STATE=4*1024*1024;
function fail(message='Publisher verification failed'){throw new Error(message);}
function integer(value){return Number.isSafeInteger(value)&&value>0;}
function sha(value){return typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function exactKeys(value,keys){return value&&typeof value==='object'&&!Array.isArray(value)&&same(Object.keys(value).sort(),[...keys].sort());}
function validateConfig(config){
  if(config.repository!=='APGI-cmy/maturion-isms'||config.repositoryId!==1108482416||config.ownerId!==253484265||!integer(config.appId)||[15368,8329,14658,946600,1143301,1144995].includes(config.appId)||!integer(config.installationId))fail('Unprovisioned, bypass-capable or invalid publisher identity');
  if(!integer(config.probePrNumber))fail('An explicitly approved single probe PR is required');
  if(!sha(config.sourceSha)||config.baseBranch!=='main'||!['probe','enforce'].includes(config.mode))fail('Invalid reviewed source or mode');
  if(!Array.isArray(config.workflows)||config.workflows.length!==WORKFLOWS.length)fail('Invalid workflow manifest');
  config.workflows.forEach((item,index)=>{
    const expected=WORKFLOWS[index];
    if(!integer(item.id)||!same(item.path,expected.path)||!same(item.name,expected.name)||!same(item.requiredJobs,expected.requiredJobs)||!same(item.optionalJobs,expected.optionalJobs))fail('Workflow manifest differs from reviewed contract');
  });
  if(new Set(config.workflows.map(x=>x.id)).size!==3)fail('Duplicate workflow identities');
  let audience;try{audience=new URL(config.identityAudience);}catch{fail('Invalid identity audience');}
  if(audience.protocol!=='https:'||audience.username||audience.password||audience.search||audience.hash||audience.pathname!=='/github/identity')fail('Invalid identity audience');
  if(!/^[a-f0-9]{64}$/.test(config.canonSha256||''))fail('Missing reviewed canonical binding');
  validatePolicy(config.evidencePolicy,{repository:config.repository});
  if(config.evidencePolicy.repository_id!==config.repositoryId||config.evidencePolicy.cs2_user_id!==config.ownerId)fail('Invalid reviewed issuer policy');
  // Webhook delivery and API reads/writes cannot atomically revoke a previous native
  // success when a rerun is cancelled. An approval-shaped boolean cannot solve that.
  // This candidate deliberately contains NO enforcing mode or formal success path.
  if(config.mode==='enforce')fail('Enforcing publication is unavailable: native cancellation race is unresolved');
  return config;
}
function verifyWebhook(raw,headers,secret){
  if(!Buffer.isBuffer(raw)||raw.length>MAX_BODY||typeof secret!=='string'||Buffer.byteLength(secret)<32)fail('Invalid webhook envelope');
  const signature=headers['x-hub-signature-256'];
  if(typeof signature!=='string'||!/^sha256=[a-f0-9]{64}$/.test(signature))fail('Invalid webhook authentication');
  const supplied=Buffer.from(signature.slice(7),'hex');
  const expected=crypto.createHmac('sha256',secret).update(raw).digest();
  if(!crypto.timingSafeEqual(supplied,expected))fail('Invalid webhook authentication');
  const delivery=headers['x-github-delivery'],event=headers['x-github-event'];
  if(typeof delivery!=='string'||!/^[A-Za-z0-9-]{8,100}$/.test(delivery)||!EVENTS.includes(event))fail('Invalid webhook routing');
  let payload;try{payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{fail('Invalid webhook JSON');}
  return {delivery,event,payload};
}
function createJwt(appId,privateKey,now=Date.now()){
  if(!integer(appId)||typeof privateKey!=='string'||privateKey.length>32768)fail('Invalid App signing input');
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const issued=Math.floor(now/1000)-30;
  const text=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iat:issued,exp:issued+540,iss:appId});
  return text+'.'+crypto.sign('RSA-SHA256',Buffer.from(text),privateKey).toString('base64url');
}
class GitHubApi{
  constructor({fetchImpl=globalThis.fetch}={}){this.fetch=fetchImpl;}
  async request(method,route,token,body){
    if(!['GET','POST','PATCH'].includes(method)||typeof route!=='string'||!route.startsWith('/')||route.startsWith('//')||/[\r\n\\#]/.test(route)||route.includes('..'))fail('Invalid API request');
    if(typeof token!=='string'||!token||/[\r\n]/.test(token))fail('Missing API credential');
    const response=await this.fetch('https://api.github.com'+route,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'APGI-formal-publisher','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
    if(!response.ok||response.status<200||response.status>=300)fail('GitHub API request failed');
    const reader=response.body.getReader();let total=0;const pieces=[];
    try{while(true){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>MAX_BODY)fail('API response exceeds bound');pieces.push(Buffer.from(part.value));}}finally{await reader.cancel();}
    const serverNow=Date.parse(response.headers.get('date'));if(!Number.isFinite(serverNow))fail('API server clock absent');this.serverNow=serverNow;
    let value;try{value=JSON.parse(Buffer.concat(pieces).toString('utf8'));}catch{fail('Invalid API response');}
    return {value,hasNext:/(?:^|,)\s*<[^>]+>;\s*rel="next"/.test(response.headers.get('link')||'')};
  }
  async list(route,key,token){
    const output=[];
    for(let page=1;page<=10;page++){
      const result=await this.request('GET',route+(route.includes('?')?'&':'?')+'per_page=100&page='+page,token);
      const items=key===null?result.value:result.value[key];
      if(!Array.isArray(items)||items.length>100)fail('Invalid paginated API response');
      output.push(...items);if(!result.hasNext)return output;
    }
    fail('API pagination exceeds bound');
  }
}
class DiskState{
  constructor(directory){
    const real=fs.realpathSync(directory);
    if(fs.lstatSync(directory).isSymbolicLink()||/(?:^|[\\/])OneDrive(?:[\\/]|$)/i.test(real))fail('State must be a protected external regular directory');
    this.directory=real;this.file=path.join(real,'publisher-state.json');this.lockFile=path.join(real,'publisher-state.lock');
    this.lock=fs.openSync(this.lockFile,'wx',0o600);
    fs.writeSync(this.lock,JSON.stringify({pid:process.pid,started:new Date().toISOString()}));fs.fsyncSync(this.lock);
    try{
      if(fs.existsSync(this.file)){
        if(fs.lstatSync(this.file).isSymbolicLink()||fs.statSync(this.file).size>MAX_STATE)fail('Invalid persisted state');
        this.value=JSON.parse(fs.readFileSync(this.file,'utf8'));
        if(this.value.version!==3||!exactKeys(this.value,['version','deliveries','prs','proofs','events','dirty'])||typeof this.value.deliveries!=='object'||typeof this.value.prs!=='object'||typeof this.value.proofs!=='object'||typeof this.value.events!=='object')fail('Invalid persisted state');
      }else this.value={version:3,deliveries:{},prs:{},proofs:{},events:{},dirty:false};
      // Persist a dirty startup marker before any API publication; restart requires reconciliation.
      this.recoveryRequired=this.value.dirty;this.value.dirty=true;this.save();
    }catch(error){this.close();throw error;}
  }
  save(){
    const data=Buffer.from(JSON.stringify(this.value));if(data.length>MAX_STATE)fail('State bound reached; owner maintenance required');
    const temporary=path.join(this.directory,'publisher-state.next');
    const descriptor=fs.openSync(temporary,'wx',0o600);
    try{fs.writeFileSync(descriptor,data);fs.fsyncSync(descriptor);}finally{fs.closeSync(descriptor);}
    fs.renameSync(temporary,this.file);
    if(process.platform!=='win32'){const directory=fs.openSync(this.directory,'r');try{fs.fsyncSync(directory);}finally{fs.closeSync(directory);}}
  }
  close(){if(this.lock!==undefined){fs.closeSync(this.lock);this.lock=undefined;fs.unlinkSync(this.lockFile);}}
}
function validatePermissions(permissions){
  if(!exactKeys(permissions,Object.keys(PERMISSIONS))||!Object.entries(PERMISSIONS).every(([key,value])=>permissions[key]===value))fail('Unexpected App permissions');
}
async function installationToken(api,config,privateKey){
  const jwt=createJwt(config.appId,privateKey);
  const app=(await api.request('GET','/app',jwt)).value;
  if(app.id!==config.appId)fail('App identity mismatch');validatePermissions(app.permissions);
  const installation=(await api.request('GET','/app/installations/'+config.installationId,jwt)).value;
  if(installation.app_id!==config.appId||installation.id!==config.installationId||installation.account?.id!==config.ownerId||installation.repository_selection!=='selected'||installation.suspended_at!==null)fail('Installation identity or scope mismatch');
  validatePermissions(installation.permissions);
  const access=(await api.request('POST','/app/installations/'+config.installationId+'/access_tokens',jwt,{repository_ids:[config.repositoryId],permissions:{actions:'read',checks:'write',pull_requests:'read'}})).value;
  if(typeof access.token!=='string'||!access.token||!Number.isFinite(Date.parse(access.expires_at))||Date.parse(access.expires_at)<=Date.now()||Date.parse(access.expires_at)>Date.now()+3660000)fail('Invalid installation token');
  validatePermissions(access.permissions);
  const repositories=await api.list('/installation/repositories','repositories',access.token);
  if(repositories.length!==1||repositories[0].id!==config.repositoryId||repositories[0].full_name!==config.repository)fail('Installation token exceeds repository scope');
  return access.token;
}
function validatePr(pr,config){
  if(!integer(pr.number)||pr.base?.repo?.id!==config.repositoryId||pr.base.repo.full_name!==config.repository||pr.base.ref!==config.baseBranch||!sha(pr.head?.sha)||!sha(pr.base.sha)||!integer(pr.head?.repo?.id))fail('Invalid PR identity');
  return {number:pr.number,head:pr.head.sha,base:pr.base.sha,open:pr.state==='open'&&pr.draft===false};
}
function validateRun(run,workflow,identity,config){
  const association=run.pull_requests?.filter(x=>x.number===identity.number);
  return integer(run.id)&&integer(run.run_number)&&integer(run.run_attempt)&&run.repository?.id===config.repositoryId&&run.workflow_id===workflow.id&&run.path===workflow.path&&run.name===workflow.name&&run.event==='pull_request_target'&&run.head_sha===identity.head&&identity.base===config.sourceSha&&association?.length===1&&association[0].head?.sha===identity.head&&association[0].base?.sha===identity.base&&association[0].base?.repo?.id===config.repositoryId;
}
function evaluateJobs(jobs,workflow,run){
  if(!Array.isArray(jobs)||jobs.length!==workflow.requiredJobs.length+workflow.optionalJobs.length)return false;
  const names=jobs.map(x=>x.name);if(new Set(names).size!==names.length)return false;
  if(!jobs.every(job=>integer(job.id)&&job.run_id===run.id&&job.run_attempt===run.run_attempt&&job.status==='completed'))return false;
  if(!workflow.requiredJobs.every(name=>jobs.some(job=>job.name===name&&job.conclusion==='success')))return false;
  return jobs.every(job=>workflow.requiredJobs.includes(job.name)?job.conclusion==='success':workflow.optionalJobs.includes(job.name)&&['success','skipped'].includes(job.conclusion));
}
function affectedPrNumbers(event,payload){
  if(event==='pull_request'||event==='pull_request_review')return [payload.pull_request?.number];
  const object=event==='workflow_run'?payload.workflow_run:event==='check_run'?payload.check_run:payload.check_suite;
  if(!Array.isArray(object?.pull_requests)||object.pull_requests.length>100)fail('Missing bounded PR association');
  return object.pull_requests.map(pr=>pr.number);
}
function currentReviewsEligible(reviews,identity,pr,config,now){
  if(!Number.isFinite(now)||Math.abs(Date.now()-now)>300000)return false;
  let gate=false,stop=false;
  try{
    for(const review of latestReviews(reviews)){
      if(![config.evidencePolicy.cs2_user_id,...config.evidencePolicy.iaa_user_ids].includes(review.user.id))continue;
      // Conservatively recheck every current privileged review, including CS2 grant
      // expiry; unchanged old successful jobs cannot extend an expired grant.
      const envelope=reviewEnvelope(review,identity,config.canonSha256,config.evidencePolicy,now+120000);
      if(!config.evidencePolicy.iaa_user_ids.includes(review.user.id))continue;
      if(review.user.id===pr.user?.id)fail('Self-assurance is forbidden');
      gate=gate||envelope.roles.includes('gate');stop=stop||envelope.roles.includes('stop-and-fix');
    }
  }catch{return false;}
  return gate&&stop;
}
class OidcVerifier{
  constructor({fetchImpl=globalThis.fetch}={}){this.fetch=fetchImpl;this.keys=[];this.loadedAt=0;this.serverOffset=0;}
  async loadKeys(){
    const response=await this.fetch('https://token.actions.githubusercontent.com/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
    if(!response.ok)fail('OIDC key retrieval failed');
    const serverNow=Date.parse(response.headers.get('date'));if(!Number.isFinite(serverNow))fail('OIDC key server clock absent');
    const reader=response.body.getReader();let length=0;const chunks=[];
    try{while(true){const result=await reader.read();if(result.done)break;length+=result.value.byteLength;if(length>131072)fail('OIDC key response exceeds bound');chunks.push(Buffer.from(result.value));}}finally{await reader.cancel();}
    let value;try{value=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail('Invalid OIDC key response');}
    if(!Array.isArray(value.keys)||!value.keys.length||value.keys.length>32||new Set(value.keys.map(key=>key.kid)).size!==value.keys.length)fail('Invalid OIDC key set');
    this.keys=value.keys;this.loadedAt=Date.now();this.serverOffset=serverNow-this.loadedAt;
  }
  async verify(token,config){
    if(typeof token!=='string'||token.length>16384||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))fail('Invalid OIDC token');
    const parts=token.split('.');let header,claims;
    try{header=JSON.parse(Buffer.from(parts[0],'base64url'));claims=JSON.parse(Buffer.from(parts[1],'base64url'));}catch{fail('Invalid OIDC claims');}
    if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>200||header.crit!==undefined)fail('Invalid OIDC signing algorithm');
    if(Date.now()-this.loadedAt>300000)await this.loadKeys();
    let jwk=this.keys.find(key=>key.kid===header.kid);
    if(!jwk){await this.loadKeys();jwk=this.keys.find(key=>key.kid===header.kid);}
    if(!jwk||jwk.kty!=='RSA'||jwk.alg!==undefined&&jwk.alg!=='RS256'||jwk.use!==undefined&&jwk.use!=='sig')fail('Unknown OIDC signing key');
    const key=crypto.createPublicKey({key:jwk,format:'jwk'});
    if(key.asymmetricKeyDetails?.modulusLength<2048||!crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),key,Buffer.from(parts[2],'base64url')))fail('Invalid OIDC signature');
    const now=Math.floor((Date.now()+this.serverOffset)/1000);
    let audience;try{audience=new URL(claims.aud);}catch{fail('Invalid OIDC audience');}
    const prNumber=Number(audience.searchParams.get('pr')),headSha=audience.searchParams.get('head'),baseSha=audience.searchParams.get('base');
    if(claims.iss!=='https://token.actions.githubusercontent.com'||claims.aud!==boundAudience(config.identityAudience,{prNumber,headSha,baseSha,runId:Number(claims.run_id),attempt:Number(claims.run_attempt)})||baseSha!==config.sourceSha||!Number.isSafeInteger(claims.iat)||!Number.isSafeInteger(claims.exp)||!Number.isSafeInteger(claims.nbf)||claims.iat>now+30||claims.nbf>now+30||claims.exp<=now||claims.exp>claims.iat+600||claims.iat<now-600)fail('Invalid OIDC audience or lifetime');
    const workflow=config.workflows.find(item=>claims.workflow_ref===config.repository+'/'+item.path+'@refs/heads/main');
    const subjects=['repo:'+config.repository+':','repo:APGI-cmy@'+config.ownerId+'/maturion-isms@'+config.repositoryId+':'];
    if(!workflow||claims.workflow_sha!==config.sourceSha||claims.repository!==config.repository||claims.repository_id!==String(config.repositoryId)||claims.repository_owner_id!==String(config.ownerId)||claims.event_name!=='pull_request_target'||typeof claims.sub!=='string'||!subjects.some(prefix=>claims.sub.startsWith(prefix))||!/^\d+$/.test(claims.run_id)||!/^\d+$/.test(claims.run_attempt)||!integer(Number(claims.run_id))||!integer(Number(claims.run_attempt))||typeof claims.jti!=='string'||claims.jti.length<8||claims.jti.length>200)fail('Untrusted OIDC source or run identity');
    return {workflowId:workflow.id,path:workflow.path,source:claims.workflow_sha,prNumber,headSha,baseSha,runId:Number(claims.run_id),attempt:Number(claims.run_attempt),jti:claims.jti,issuedAt:claims.iat,tokenSha256:crypto.createHash('sha256').update(token).digest('hex')};
  }
}
class Publisher{
  constructor({config,api,state,privateKey,webhookSecret,tokenFactory=installationToken,oidcVerifier=new OidcVerifier()}){
    this.config=validateConfig(config);this.api=api;this.state=state;this.privateKey=privateKey;this.webhookSecret=webhookSecret;this.tokenFactory=tokenFactory;this.oidcVerifier=oidcVerifier;this.queue=Promise.resolve();this.pending=0;
    if(Object.keys(state.value.prs).some(number=>Number(number)!==config.probePrNumber))fail('Persisted state exceeds the approved single-canary scope');
  }
  async acceptIdentity(token){
    if(this.pending>=20)fail('Publisher queue bound reached');this.pending++;
    const execute=async()=>{
      const proof=await this.oidcVerifier.verify(token,this.config);
      if(proof.prNumber!==this.config.probePrNumber)fail('Source proof is outside the approved probe PR');
      const key=[proof.workflowId,proof.runId,proof.attempt].join(':');
      const prior=this.state.value.proofs[key];
      if(prior&&prior.source!==proof.source)fail('Source proof identity changed');
      if(Object.keys(this.state.value.proofs).length>=10000&&!prior)fail('Source proof bound reached');
      this.state.value.proofs[key]=proof;this.state.save();return {accepted:true};
    };
    const result=this.queue.then(execute,execute).finally(()=>{this.pending--;});this.queue=result.catch(()=>{});return result;
  }
  async handle(raw,headers){
    const envelope=verifyWebhook(raw,headers,this.webhookSecret);
    if(this.pending>=20)fail('Publisher queue bound reached');this.pending++;
    const execute=()=>this.process(envelope);
    const result=this.queue.then(execute,execute).finally(()=>{this.pending--;});this.queue=result.catch(()=>{});return result;
  }
  validateEnvelope({event,payload}){
    if(payload.repository?.id!==this.config.repositoryId||payload.repository.full_name!==this.config.repository||payload.installation?.id!==this.config.installationId)fail('Webhook repository/installation mismatch');
    if(event==='check_run'&&payload.action!=='rerequested'||event==='check_suite'&&!['requested','rerequested'].includes(payload.action))return [];
    const numbers=affectedPrNumbers(event,payload);
    if(!numbers.length||numbers.some(x=>!integer(x))||new Set(numbers).size!==numbers.length)fail('Missing unique PR identity');
    return numbers.filter(number=>number===this.config.probePrNumber);
  }
  enqueue(raw,headers){
    const envelope=verifyWebhook(raw,headers,this.webhookSecret),numbers=this.validateEnvelope(envelope);
    if(!numbers.length)return {ignored:true};
    if(this.state.value.deliveries[envelope.delivery]==='complete'&&this.state.value.dirty===false)return {duplicate:true};
    if(Object.keys(this.state.value.events).length>=1000&&!this.state.value.events[envelope.delivery])fail('Durable webhook queue bound reached');
    // Persist routing metadata only, never arbitrary PR bodies or webhook conclusions.
    const payload={repository:{id:this.config.repositoryId,full_name:this.config.repository},installation:{id:this.config.installationId},action:envelope.payload.action};
    if(['pull_request','pull_request_review'].includes(envelope.event))payload.pull_request={number:numbers[0]};
    else payload[envelope.event==='workflow_run'?'workflow_run':envelope.event==='check_run'?'check_run':'check_suite']={pull_requests:numbers.map(number=>({number}))};
    this.state.value.events[envelope.delivery]={delivery:envelope.delivery,event:envelope.event,payload};
    this.state.value.deliveries[envelope.delivery]='pending';this.state.save();
    // Acknowledge only after the fsynced record; failures are retried by the local
    // durable worker, not by an assumed GitHub automatic redelivery mechanism.
    void this.recoverQueued().catch(()=>{});return {queued:true};
  }
  async recoverQueued(){
    if(this.draining)return this.draining;
    const execute=async()=>{for(const envelope of Object.values(this.state.value.events))await this.process(envelope);};
    const result=this.queue.then(execute,execute);this.draining=result.finally(()=>{this.draining=null;});this.queue=this.draining.catch(()=>{});return this.draining;
  }
  async process({delivery,event,payload}){
    const config=this.config;
    const numbers=this.validateEnvelope({event,payload});
    if(this.state.value.deliveries[delivery]==='complete'&&this.state.value.dirty===false)return {duplicate:true};
    if(!numbers.length)return {ignored:true};
    if(Object.keys(this.state.value.deliveries).length>=10000||Object.keys(this.state.value.prs).length+numbers.length>1000)fail('Persistent state bound reached');
    const recoveryNeeded=this.state.value.dirty===true;
    this.state.value.deliveries[delivery]='pending';this.state.value.dirty=true;this.state.save();
    const token=await this.tokenFactory(this.api,config,this.privateKey);
    // An interrupted request or dirty restart invalidates every previously tracked PR before success.
    const recovery=recoveryNeeded?Object.keys(this.state.value.prs).map(Number):[];
    for(const number of new Set([...recovery,...numbers]))await this.reconcile(number,token,{event,delivery,invalidating:event!=='workflow_run'||numbers.includes(number)===false});
    this.state.value.deliveries[delivery]='complete';delete this.state.value.events[delivery];this.state.value.dirty=false;this.state.save();
    return {processed:true,mode:config.mode};
  }
  async reconcileAll(){
    if(this.pending>=20)fail('Publisher queue bound reached');this.pending++;
    const execute=async()=>{
      // The exact approved canary is also discovered when its first webhook was
      // never delivered. This does not enumerate or expand to other repository PRs.
      const numbers=[...new Set([this.config.probePrNumber,...Object.keys(this.state.value.prs).map(Number)])];
      const recovery=this.state.value.dirty===true;this.state.value.dirty=true;this.state.save();
      const token=await this.tokenFactory(this.api,this.config,this.privateKey);
      for(const number of numbers)await this.reconcile(number,token,{event:'periodic-reconciliation',delivery:'periodic-'+Date.now(),invalidating:recovery});
      this.state.value.dirty=false;this.state.save();return {reconciled:numbers.length};
    };
    const result=this.queue.then(execute,execute).finally(()=>{this.pending--;});this.queue=result.catch(()=>{});return result;
  }
  async invalidateHead(number,head,token){
    const route='/repos/'+this.config.repository;
    const checks=await this.api.list(route+'/commits/'+head+'/check-runs?filter=all','check_runs',token);
    const names=CONTEXTS.flatMap(name=>[name,'formal-gate-probe/'+name]);
    for(const check of checks){
      if(check.app?.id!==this.config.appId||!names.includes(check.name))continue;
      if(!integer(check.id)||check.head_sha!==head)fail('Unexpected existing check identity');
      const result=await this.api.request('PATCH',route+'/check-runs/'+check.id,token,{status:'completed',conclusion:'failure',completed_at:new Date().toISOString(),output:{title:'Evaluation invalidated',summary:'A fresh exact-identity evaluation is required. PR '+number+'.'}});
      if(result.value.id!==check.id||result.value.app?.id!==this.config.appId||result.value.head_sha!==head||result.value.name!==check.name||result.value.status!=='completed'||result.value.conclusion!=='failure')fail('Check invalidation was not confirmed');
    }
    return checks;
  }
  async reconcile(number,token,{event,delivery,invalidating}){
    const config=this.config,route='/repos/'+config.repository;
    const pr=(await this.api.request('GET',route+'/pulls/'+number,token)).value;
    const identity=validatePr(pr,config);
    if(identity.number!==number)fail('PR request mismatch');
    const key=String(number),previous=this.state.value.prs[key];
    if(previous?.head&&previous.head!==identity.head)await this.invalidateHead(number,previous.head,token);
    const checks=await this.invalidateHead(number,identity.head,token);
    const reviews=await this.api.list(route+'/pulls/'+number+'/reviews',null,token);
    const reviewsDigest=crypto.createHash('sha256').update(JSON.stringify(reviews)).digest('hex');
    const reviewsChanged=!previous||previous.reviewsDigest!==reviewsDigest;
    const record={head:identity.head,base:identity.base,checks:{},runs:{},reviewsDigest,invalidatedBy:delivery,requiresNewRuns:invalidating||reviewsChanged?true:previous?.requiresNewRuns===true,barrier:invalidating||reviewsChanged?new Date().toISOString():previous?.barrier||null};
    this.state.value.prs[key]=record;this.state.save();
    let eligible=identity.open&&identity.base===config.sourceSha;
    const evidenceIdentity={repository:config.repository,prNumber:number,headSha:identity.head,baseSha:identity.base,baseRef:'main'};
    // The immutable-head artifact checks already executed in the pinned evaluator.
    // Revalidate current native review identity/lifetime here; any edit/dismissal
    // changes the digest and requires fresh evaluations, including after restart.
    if(!currentReviewsEligible(reviews,evidenceIdentity,pr,config,this.api.serverNow))eligible=false;
    for(const workflow of config.workflows){
      const listed=await this.api.list(route+'/actions/workflows/'+workflow.id+'/runs?event=pull_request_target&head_sha='+identity.head,'workflow_runs',token);
      const candidates=listed.filter(run=>run.pull_requests?.some(item=>item.number===number));
      candidates.sort((a,b)=>b.run_number-a.run_number||b.run_attempt-a.run_attempt);
      const latest=candidates[0];
      if(!latest){eligible=false;continue;}
      const run=(await this.api.request('GET',route+'/actions/runs/'+latest.id,token)).value;
      const prior=previous?.runs?.[String(workflow.id)];
      if(prior&&(run.run_number<prior.number||run.run_number===prior.number&&run.run_attempt<prior.attempt))fail('Run identity regressed');
      record.runs[String(workflow.id)]={id:run.id,number:run.run_number,attempt:run.run_attempt};this.state.save();
      const proof=this.state.value.proofs[[workflow.id,run.id,run.run_attempt].join(':')];
      if(!proof||proof.source!==config.sourceSha||proof.path!==workflow.path||proof.prNumber!==number||proof.headSha!==identity.head||proof.baseSha!==identity.base||!validateRun(run,workflow,identity,config)||run.status!=='completed'||run.conclusion!=='success'||record.barrier&&!(Date.parse(run.run_started_at)>=Date.parse(record.barrier))){eligible=false;continue;}
      const jobs=await this.api.list(route+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs','jobs',token);
      if(!evaluateJobs(jobs,workflow,run))eligible=false;
    }
    // Refresh every selected run and the PR immediately before publication. Never trust webhook conclusions.
    for(const workflow of config.workflows){
      const observed=record.runs[String(workflow.id)];if(!observed){eligible=false;continue;}
      const fresh=(await this.api.request('GET',route+'/actions/runs/'+observed.id,token)).value;
      if(fresh.run_attempt!==observed.attempt||fresh.status!=='completed'||fresh.conclusion!=='success'||!validateRun(fresh,workflow,identity,config))eligible=false;
    }
    const freshIdentity=validatePr((await this.api.request('GET',route+'/pulls/'+number,token)).value,config);
    if(!same(identity,freshIdentity))eligible=false;
    const freshReviews=await this.api.list(route+'/pulls/'+number+'/reviews',null,token);
    if(crypto.createHash('sha256').update(JSON.stringify(freshReviews)).digest('hex')!==reviewsDigest||!currentReviewsEligible(freshReviews,evidenceIdentity,pr,config,this.api.serverNow))eligible=false;
    for(const context of CONTEXTS){
      const name='formal-gate-probe/'+context;
      const existing=checks.filter(check=>check.app?.id===config.appId&&check.name===name&&check.head_sha===identity.head).sort((a,b)=>b.id-a.id)[0];
      const data={name,head_sha:identity.head,status:'completed',conclusion:eligible?'success':'failure',completed_at:new Date().toISOString(),external_id:[config.repositoryId,number,identity.head,identity.base,config.mode].join(':'),output:{title:eligible?'Exact-identity evaluation passed':'Evaluation blocked',summary:JSON.stringify({repository:config.repository,pr:number,head:identity.head,base:identity.base,source:config.sourceSha,runs:record.runs,mode:config.mode,event,delivery})}};
      const update={...data};if(existing)delete update.head_sha;
      const result=await this.api.request(existing?'PATCH':'POST',route+'/check-runs'+(existing?'/'+existing.id:''),token,update);
      if(result.value.app?.id!==config.appId||result.value.head_sha!==identity.head||result.value.name!==name||!integer(result.value.id)||result.value.status!=='completed'||result.value.conclusion!==data.conclusion)fail('Published check identity mismatch');
      record.checks[context]=result.value.id;this.state.save();
    }
    if(eligible){record.requiresNewRuns=false;record.barrier=null;}record.eligible=eligible;this.state.save();
  }
}
function serverFor(publisher){
  return http.createServer(async(request,response)=>{
    if(request.method!=='POST'||!['/github/webhook','/github/identity'].includes(request.url)||request.headers['content-type']!=='application/json'){response.writeHead(404);response.end();return;}
    request.setTimeout(15000,()=>request.destroy());
    let size=0;const pieces=[];
    try{
      for await(const part of request){size+=part.length;if(size>MAX_BODY)fail('Webhook bound exceeded');pieces.push(part);}
      if(request.url==='/github/identity'){
        const value=JSON.parse(Buffer.concat(pieces).toString('utf8'));if(!exactKeys(value,['token']))fail('Invalid identity request');
        await publisher.acceptIdentity(value.token);
      }else publisher.enqueue(Buffer.concat(pieces),request.headers);
      response.writeHead(200);response.end('accepted');
    }catch{response.writeHead(503);response.end('Publisher verification failed; retry required.');}
  });
}
function startReconciler(publisher,{intervalMs=60000,onFailure=()=>{}}={}){
  if(!Number.isSafeInteger(intervalMs)||intervalMs<1000||intervalMs>60000)fail('Invalid reconciliation interval');
  let stopped=false;
  let active=false;
  const tick=async()=>{if(active)return;active=true;try{await publisher.recoverQueued();await publisher.reconcileAll();}catch{onFailure('Publisher reconciliation failed; authority remains unavailable.');}finally{active=false;}};
  const timer=setInterval(()=>{if(!stopped)void tick();},intervalMs);timer.unref();
  return ()=>{stopped=true;clearInterval(timer);};
}
if(require.main===module){
  // This does not auto-start during tests or workflow execution. No default credentials or identities.
  console.error('No deployment command is provided. Import serverFor only in the separately reviewed, owner-approved external host adapter.');
  process.exitCode=1;
}
module.exports={CONTEXTS,PERMISSIONS,WORKFLOWS,EVENTS,validateConfig,verifyWebhook,createJwt,GitHubApi,DiskState,validatePermissions,installationToken,validatePr,validateRun,evaluateJobs,currentReviewsEligible,OidcVerifier,Publisher,serverFor,startReconciler};
