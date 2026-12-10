'use strict';
// Prospective role-isolated native publishers. Importing this module has no effects.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {isDeepStrictEqual:same}=require('node:util');
const evidence=require('./formal-g1n-evidence.cjs');
const controls=require('./formal-g1n-controls.cjs');
const {ReadOnlyGitHubApi}=require('./formal-release-guard.cjs');
const {GitHubApi,createJwt,OidcVerifier,validateRun,evaluateJobs}=require('./formal-publisher.cjs');
const {core,fail,CONTEXTS,B_CONTEXT}=evidence;
const PREFIX='/repos/'+core.REPOSITORY;
const NETWORK_INTERVAL_MS=300000,MAX_FAILURES=6;
const closed=()=>({merge_authorized:false,activation_authorized:false,live_authority:false});
function typed(error,code='G1N_RUNTIME_REFUSED'){if(typeof error?.code==='string'&&/^G1[NR]_/.test(error.code))return error;return new core.G1RError(code);}
function externalPath(input,{directory=false,code='G1N_EXTERNAL_PATH'}={}){
  try{
    if(typeof input!=='string'||!input||fs.lstatSync(input).isSymbolicLink())fail(code);
    const real=fs.realpathSync(input),stat=fs.statSync(real);
    if(directory?!stat.isDirectory():!stat.isFile()||stat.size>core.MAX_BYTES)fail(code);
    if(/(?:^|[\\/])OneDrive(?:[\\/]|$)/i.test(real))fail(code);
    let cursor=directory?real:path.dirname(real);
    while(true){if(fs.existsSync(path.join(cursor,'.git')))fail(code);const parent=path.dirname(cursor);if(parent===cursor)break;cursor=parent;}
    return real;
  }catch{fail(code);}
}
function minimumExpiry(now,values,code='G1N_CURRENT_EXPIRY'){
  if(!core.positive(now)||!Array.isArray(values)||!values.length||values.some(value=>!core.positive(value)||value<=now))fail(code);return Math.min(...values);
}
function installationExpiry(value){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value))fail('G1N_TOKEN_SCOPE');
  const parsed=Date.parse(value);if(!Number.isFinite(parsed))fail('G1N_TOKEN_SCOPE');const canonical=new Date(parsed).toISOString(),expected=value.includes('.')?canonical:canonical.replace(/\.000Z$/,'Z'),now=Date.now();
  if(value!==expected||parsed<=now||parsed>now+3660000)fail('G1N_TOKEN_SCOPE');return parsed;
}
function inputDigest(bundleBytes,controlBytes){return core.hash({bundleSha256:core.hash(bundleBytes),controlSha256:core.hash(controlBytes)});}
class NativeJournal{
  constructor({directory,role,configDigest,sourceSha}){
    if(!['formal','assurance'].includes(role)||!core.digest(configDigest)||!core.sha(sourceSha))fail('G1N_JOURNAL_IDENTITY');
    const real=externalPath(directory,{directory:true,code:'G1N_JOURNAL_DIRECTORY'});
    this.directory=real;this.file=path.join(real,'native-journal.json');this.lockFile=path.join(real,'native-journal.lock');this.next=path.join(real,'native-journal.next');
    try{this.lock=fs.openSync(this.lockFile,'wx',0o600);fs.writeFileSync(this.lock,String(process.pid));fs.fsyncSync(this.lock);}catch{fail('G1N_JOURNAL_LOCK');}
    try{
      if(fs.existsSync(this.next))fail('G1N_JOURNAL_PARTIAL');
      if(fs.existsSync(this.file)){
        if(fs.lstatSync(this.file).isSymbolicLink()||fs.statSync(this.file).size>core.MAX_BYTES)fail('G1N_JOURNAL_FILE');this.value=core.parseCanonical(fs.readFileSync(this.file));
        const legacy=['schema','role','configDigest','sourceSha','proofs','admission','checkIds','sequence','held','holdCode','history','dirty'];
        if(!Object.hasOwn(this.value,'rate')){core.exact(this.value,legacy);this.value.rate={notBefore:0,failures:0,stopped:false};}
        core.exact(this.value,[...legacy,'rate']);core.exact(this.value.rate,['notBefore','failures','stopped']);
        if(!Number.isSafeInteger(this.value.rate.notBefore)||this.value.rate.notBefore<0||!Number.isSafeInteger(this.value.rate.failures)||this.value.rate.failures<0||this.value.rate.failures>MAX_FAILURES||typeof this.value.rate.stopped!=='boolean'||this.value.rate.failures===MAX_FAILURES&&!this.value.rate.stopped)fail('G1N_JOURNAL_RATE');
        if(this.value.schema!=='apgi-g1n-journal-v1'||this.value.role!==role||this.value.configDigest!==configDigest||this.value.sourceSha!==sourceSha||!Array.isArray(this.value.proofs)||!Array.isArray(this.value.checkIds)||!Array.isArray(this.value.history)||this.value.history.length>200||typeof this.value.held!=='boolean'||typeof this.value.dirty!=='boolean'||!Number.isSafeInteger(this.value.sequence)||this.value.sequence<0||this.value.checkIds.some(id=>!core.positive(id))||new Set(this.value.checkIds).size!==this.value.checkIds.length)fail('G1N_JOURNAL_SCHEMA');
        // A restart never resumes an in-memory authority. Recovery needs a new closed assessment.
        this.value.held=true;this.value.holdCode='G1N_HELD_NEEDS_NEW_HEAD';
      }else this.value={schema:'apgi-g1n-journal-v1',role,configDigest,sourceSha,proofs:[],admission:null,checkIds:[],sequence:0,held:false,holdCode:null,history:[],dirty:false,rate:{notBefore:0,failures:0,stopped:false}};
      this.value.dirty=true;this.save();
    }catch(error){this.close();throw typed(error,'G1N_JOURNAL_CORRUPT');}
  }
  save(){
    const bytes=Buffer.from(core.canonical(this.value));if(bytes.length>core.MAX_BYTES)fail('G1N_JOURNAL_BOUND');
    const fd=fs.openSync(this.next,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(this.next,this.file);
    if(process.platform!=='win32'){const directory=fs.openSync(this.directory,'r');try{fs.fsyncSync(directory);}finally{fs.closeSync(directory);}}
  }
  close(){if(this.lock!==undefined){fs.closeSync(this.lock);this.lock=undefined;fs.unlinkSync(this.lockFile);}}
}
function subjectFor(bytes,config){const value=core.parseCanonical(bytes);core.validateSubject(value.subject,config.core);return core.copy(value.subject);}
function checkDigest(check){return core.hash({id:check.id,name:check.name,head_sha:check.head_sha,appId:check.app?.id,status:check.status,conclusion:check.conclusion,external_id:check.external_id,summary:check.output?.summary,started_at:check.started_at,completed_at:check.completed_at});}
function certificate(check,config,subject,role){
  const summary=core.parseCanonical(Buffer.from(check.output?.summary||''));core.exact(summary,['schema','role','certificate','certificateSha256']);const cert=summary.certificate;
  core.exact(cert,['schema','role','subject','configDigest','bundleDigest','heldNativeDigest','inventoryDigest','commissionControl','admittedAt','providerSequence','verdictDigest','runs','admissionId']);
  const copy=core.copy(cert);delete copy.admissionId;
  if(summary.schema!=='apgi-g1n-check-v1'||summary.role!==role||cert.schema!=='apgi-g1n-admission-v1'||cert.role!==role||!same(cert.subject,subject)||cert.configDigest!==core.hash(config)||!core.digest(cert.bundleDigest)||!core.digest(cert.heldNativeDigest)||!core.digest(cert.inventoryDigest)||!core.positive(cert.providerSequence)||!core.positive(cert.admittedAt)||cert.admissionId!==core.hash(copy)||summary.certificateSha256!==core.hash(cert)||check.external_id!=='g1n:'+cert.admissionId+':'+check.name)fail('G1N_CHECK_CERTIFICATE');
  return core.copy(cert);
}
async function checkSet(api,config,subject,roles=['formal','assurance']){
  const checks=await api.list(PREFIX+'/commits/'+subject.head+'/check-runs','check_runs');if(checks.length>1000||new Set(checks.map(row=>row.id)).size!==checks.length)fail('G1N_CHECK_INVENTORY');
  const result=[];for(const role of roles){const app=config[role==='formal'?'formalApp':'assuranceApp'],names=role==='formal'?CONTEXTS:[B_CONTEXT];
    for(const name of names){const matching=checks.filter(row=>row.name===name);if(matching.length!==1)fail('G1N_CHECK_DUPLICATE_OR_MISSING');const check=matching[0];if(!core.positive(check.id)||check.app?.id!==app.id||check.head_sha!==subject.head||check.status!=='completed'||check.conclusion!=='success')fail('G1N_CHECK_NOT_PASS');result.push({check,certificate:certificate(check,config,subject,role)});}
  }
  const cohort=result.map(row=>{const value=core.copy(row.certificate);for(const key of ['role','runs','admissionId','admittedAt','providerSequence'])delete value[key];return value;});if(cohort.some(value=>!same(value,cohort[0])))fail('G1N_CHECK_COHORT');return result;
}
async function checkpointPair({config,packet,fetchImpl,now,minimum=0}){
  const first=await controls.currentCheckpoint({config,packet,fetchImpl,now}),second=await controls.currentCheckpoint({config,packet,fetchImpl,now});
  if(!first.eligible||!second.eligible||first.sequence<minimum||second.sequence<minimum||!same(first.logical,second.logical))fail('G1N_PROVIDER_HOLD');return second;
}
async function verifyHealth({config,packet,check,fetchImpl,now}){
  const nonce=crypto.randomBytes(32).toString('hex'),response=await controls.publicJSON({origin:config.healthOrigin,path:config.healthPath,query:{nonce,subject:core.hash(packet.subject),config:core.hash(config)},fetchImpl});
  const value=evidence.verifyEnvelope('health',response.value,evidence.publicKey(config.healthKey.publicKey));core.exact(value,['nonce','subjectDigest','configDigest','appId','installationId','checkId','checkDigest','semanticDigest','providerSequence','journalDigest','state','issuedAt','expiresAt']);evidence.bounds(value,Math.max(Date.now(),now,response.serverNow),30000);
  if(value.nonce!==nonce||value.subjectDigest!==core.hash(packet.subject)||value.configDigest!==core.hash(config)||value.appId!==config.assuranceApp.id||value.installationId!==config.assuranceApp.installationId||value.state!=='PASS'||value.checkId!==check.id||value.checkDigest!==checkDigest(check)||value.semanticDigest!==packet.bundleDigest||!core.positive(value.providerSequence)||value.providerSequence<packet.semantic.minimumSequence||!core.digest(value.journalDigest))fail('G1N_HEALTH_HOLD');return value;
}
class NativePublisher{
  #lastCurrentExpiresAt=null;
  #validatedInputDigest=null;
  #githubRequests=0;
  constructor(options){
    core.exact(options,['role','config','bundleBytes','controlBytes','stateDirectory','privateKey',...(options.role==='assurance'?['healthPrivateKey']:[]),...(Object.hasOwn(options,'fetchImpl')?['fetchImpl']:[])]);
    this.role=options.role;if(!['formal','assurance'].includes(this.role))fail('G1N_ROLE');this.config=evidence.validateConfig(options.config);this.bundleBytes=Buffer.from(options.bundleBytes);this.controlBytes=Buffer.from(options.controlBytes);this.subject=subjectFor(this.bundleBytes,this.config);this.privateKey=options.privateKey;this.healthPrivateKey=options.healthPrivateKey;this.fetchImpl=options.fetchImpl;
    const key=crypto.createPrivateKey(this.privateKey);if(key.asymmetricKeyType!=='rsa'||key.asymmetricKeyDetails.modulusLength<2048)fail('G1N_APP_KEY');if(this.role==='assurance'&&crypto.createPublicKey(crypto.createPrivateKey(this.healthPrivateKey)).export({format:'der',type:'spki'}).toString('base64')!==this.config.healthKey.publicKey)fail('G1N_HEALTH_KEY');
    this.journal=new NativeJournal({directory:options.stateDirectory,role:this.role,configDigest:core.hash(this.config),sourceSha:this.config.core.sourceSha});this.busy=false;
    this.githubFetch=this.githubRequest.bind(this);this.writer=new GitHubApi({fetchImpl:this.githubFetch});this.oidc=new OidcVerifier({fetchImpl:this.fetchImpl});
  }
  get lastCurrentExpiresAt(){return this.#lastCurrentExpiresAt;}
  get validatedInputDigest(){return this.#validatedInputDigest;}
  get githubRequestCount(){return this.#githubRequests;}
  #recordValidated(packet){minimumExpiry(Date.now(),[packet.currentExpiresAt]);this.#lastCurrentExpiresAt=packet.currentExpiresAt;this.#validatedInputDigest=inputDigest(this.bundleBytes,this.controlBytes);}
  localHold(code){
    const value=this.journal.value,prior=value.held;let changed=!prior;value.held=true;if(!prior||!value.holdCode){value.holdCode=code;changed=true;}
    if(!value.history.some(row=>row?.type==='hold')&&value.history.length<200){value.history.push({type:'hold',code:value.holdCode,at:Date.now()});changed=true;}if(changed)this.journal.save();return {held:true,...closed()};
  }
  observeLocalDeadline(){if(this.#lastCurrentExpiresAt!==null&&this.#lastCurrentExpiresAt<=Date.now())this.localHold('G1N_LOCAL_DEADLINE_EXPIRED');return {held:this.journal.value.held,...closed()};}
  async githubRequest(input,options){
    const url=new URL(input);if(url.origin!=='https://api.github.com'||url.username||url.password||url.hash||url.port)fail('G1N_GITHUB_ORIGIN');
    const rate=this.journal.value.rate,now=Date.now();if(rate.stopped||rate.notBefore>now)fail('G1N_RATE_HELD');
    this.#githubRequests++;let response;
    try{response=await (this.fetchImpl||globalThis.fetch)(input,options);}catch(error){throw typed(error,'G1N_GITHUB_TRANSPORT');}
    const remaining=response.headers.get('x-ratelimit-remaining'),reset=response.headers.get('x-ratelimit-reset'),retry=response.headers.get('retry-after'),limited=[403,429].includes(response.status);
    const integer=value=>typeof value==='string'&&/^(?:0|[1-9]\d*)$/.test(value)&&Number.isSafeInteger(Number(value));
    let malformed=remaining!==null&&!integer(remaining),until=now;
    const exhausted=remaining==='0';
    if(exhausted||limited){
      until=now+NETWORK_INTERVAL_MS;
      if(exhausted&&reset===null)malformed=true;
      if(reset!==null){if(!integer(reset)||Number(reset)*1000>now+86400000)malformed=true;else until=Math.max(until,Number(reset)*1000+1000);}
      if(retry!==null){if(!integer(retry)||Number(retry)>86400)malformed=true;else until=Math.max(until,now+Number(retry)*1000);}
      rate.notBefore=Math.max(rate.notBefore,until);if(malformed)rate.stopped=true;this.journal.save();fail(malformed?'G1N_RATE_METADATA':'G1N_RATE_HELD');
    }
    if(malformed){rate.stopped=true;this.journal.save();fail('G1N_RATE_METADATA');}return response;
  }
  async credentials(){
    const identity=this.config[this.role==='formal'?'formalApp':'assuranceApp'],permissions=this.role==='formal'?evidence.A_PERMISSIONS:evidence.B_PERMISSIONS,jwt=createJwt(identity.id,this.privateKey),app=(await this.writer.request('GET','/app',jwt)).value;
    if(app.id!==identity.id||app.owner?.id!==core.OWNER_ID||app.owner.login!=='APGI-cmy'||app.owner.type!=='User'||!same(app.permissions,permissions))fail('G1N_APP_IDENTITY');
    const installation=(await this.writer.request('GET','/app/installations/'+identity.installationId,jwt)).value;
    if(installation.id!==identity.installationId||installation.app_id!==identity.id||installation.account?.id!==core.OWNER_ID||installation.account.login!=='APGI-cmy'||installation.account.type!=='User'||installation.repository_selection!=='selected'||installation.suspended_at!==null||!same(installation.permissions,permissions))fail('G1N_INSTALLATION_SCOPE');
    const access=(await this.writer.request('POST','/app/installations/'+identity.installationId+'/access_tokens',jwt,{repository_ids:[core.REPOSITORY_ID],permissions})).value;
    const tokenExpires=installationExpiry(access.expires_at);
    if(typeof access.token!=='string'||!access.token||/[\r\n]/.test(access.token)||!same(access.permissions,permissions)||access.repository_selection!=='selected'||!same(access.repositories?.map(row=>({id:row.id,full_name:row.full_name})),[{id:core.REPOSITORY_ID,full_name:core.REPOSITORY}]))fail('G1N_TOKEN_SCOPE');
    const readApi=new ReadOnlyGitHubApi({token:access.token,fetchImpl:this.githubFetch}),repositories=await readApi.list('/installation/repositories','repositories');if(!same(repositories.map(row=>({id:row.id,full_name:row.full_name})),[{id:core.REPOSITORY_ID,full_name:core.REPOSITORY}]))fail('G1N_TOKEN_REPOSITORIES');
    this.token=access.token;this.tokenExpires=tokenExpires;this.api=readApi;return this.api;
  }
  async acceptIdentity(token){
    if(this.role!=='formal'||this.busy)fail('G1N_IDENTITY_ROLE');
    this.busy=true;
    try{const proof=await this.oidc.verify(token,{identityAudience:this.config.identityAudience,sourceSha:this.config.core.sourceSha,repository:core.REPOSITORY,repositoryId:core.REPOSITORY_ID,ownerId:core.OWNER_ID,workflows:this.config.workflows});
      if(proof.prNumber!==this.subject.pr||proof.headSha!==this.subject.head||proof.baseSha!==this.subject.base)fail('G1N_OIDC_SUBJECT');
      const api=await this.credentials(),run=(await api.request('GET',PREFIX+'/actions/runs/'+proof.runId)).value,workflow=this.config.workflows.find(row=>row.id===proof.workflowId);
      if(!validateRun(run,workflow,{number:this.subject.pr,head:this.subject.head,base:this.subject.base},{repositoryId:core.REPOSITORY_ID,sourceSha:this.config.core.sourceSha})||run.run_attempt!==proof.attempt)fail('G1N_OIDC_RUN');
      if(this.journal.value.proofs.some(row=>row.jti===proof.jti))fail('G1N_OIDC_REPLAY');this.journal.value.proofs=this.journal.value.proofs.filter(row=>row.workflowId!==proof.workflowId);this.journal.value.proofs.push(proof);this.journal.save();return closed();
    }catch(error){if(this.journal.value.rate.stopped||this.journal.value.rate.notBefore>Date.now())this.localHold('G1N_RATE_HELD');throw typed(error,'G1N_OIDC_REFUSED');}finally{this.busy=false;}
  }
  async workflowProofs(api){
    const output=[];for(const workflow of this.config.workflows){const proof=this.journal.value.proofs.find(row=>row.workflowId===workflow.id);if(!proof)fail('G1N_OIDC_MISSING');
      const metadata=(await api.request('GET',PREFIX+'/actions/workflows/'+workflow.id)).value;if(metadata.id!==workflow.id||metadata.path!==workflow.path||metadata.name!==workflow.name||metadata.state!=='active')fail('G1N_SOURCE_WORKFLOW');
      const runs=await api.list(PREFIX+'/actions/workflows/'+workflow.id+'/runs?head_sha='+this.subject.head,'workflow_runs');if(!runs.length||runs.some(row=>!core.positive(row.run_number)||!core.positive(row.run_attempt)))fail('G1N_SOURCE_RUNS');runs.sort((a,b)=>b.run_number-a.run_number||b.run_attempt-a.run_attempt);const run=runs[0];
      if(runs.length>1&&runs[1].run_number===run.run_number&&runs[1].run_attempt===run.run_attempt||run.id!==proof.runId||run.run_attempt!==proof.attempt||!validateRun(run,workflow,{number:this.subject.pr,head:this.subject.head,base:this.subject.base},{repositoryId:core.REPOSITORY_ID,sourceSha:this.config.core.sourceSha})||run.status!=='completed'||run.conclusion!=='success')fail('G1N_SOURCE_RUN');
      const jobs=await api.list(PREFIX+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs','jobs');if(!evaluateJobs(jobs,workflow,run))fail('G1N_SOURCE_JOBS');output.push({workflowId:workflow.id,path:workflow.path,runId:run.id,attempt:run.run_attempt,runNumber:run.run_number,proofSha256:core.hash(proof),jobsSha256:core.hash(jobs)});
    }return output;
  }
  async validateCurrent(api,native,packet,existing){
    const finalNative=await controls.observeNative({api,config:this.config,subject:this.subject,phase:native.phase});if(finalNative.nativeDigest!==native.nativeDigest)fail('G1N_NATIVE_CHANGED');
    const finalPacket=await controls.loadPacket({api,config:this.config,bundleBytes:this.bundleBytes,controlBytes:this.controlBytes,subject:this.subject,native:finalNative,admittedAt:existing?.admittedAt??null});
    if(finalPacket.bundleDigest!==packet.bundleDigest||finalPacket.controlDigest!==packet.controlDigest||finalPacket.inventoryDigest!==packet.inventoryDigest)fail('G1N_PACKET_CHANGED');
    const checkpoint=await checkpointPair({config:this.config,packet:finalPacket,fetchImpl:this.fetchImpl,now:controls.providerClock(api),minimum:this.journal.value.sequence});this.journal.value.sequence=checkpoint.sequence;this.journal.save();
    if(this.role==='formal'){const row=(await checkSet(api,this.config,this.subject,['assurance']))[0];if(row.certificate.bundleDigest!==finalPacket.bundleDigest||row.certificate.heldNativeDigest!==finalNative.heldNativeDigest||row.certificate.inventoryDigest!==finalPacket.inventoryDigest)fail('G1N_B_COHORT');await verifyHealth({config:this.config,packet:finalPacket,check:row.check,fetchImpl:this.fetchImpl,now:controls.providerClock(api)});}
    // The final grant/key/time boundary follows all network reads, including B health.
    await controls.loadPacket({api,config:this.config,bundleBytes:this.bundleBytes,controlBytes:this.controlBytes,subject:this.subject,native:finalNative,admittedAt:existing?.admittedAt??null});return finalPacket;
  }
  async hold(code){
    const value=this.journal.value,wasHeld=value.held,firstCode=wasHeld&&value.holdCode?value.holdCode:code;let changed=!wasHeld;
    value.held=true;if(!wasHeld)value.holdCode=code;
    // Preserve the first hold and every legacy row. Polling the same latched
    // incident must never exhaust history before the negative safety action.
    if(!value.history.some(row=>row?.type==='hold')&&value.history.length<200){value.history.push({type:'hold',code:firstCode,at:Date.now()});changed=true;}
    if(changed)this.journal.save();let confirmed=false;const invalidated=[];
    if(this.api&&this.token){try{
      const checks=await this.api.list(PREFIX+'/commits/'+this.subject.head+'/check-runs','check_runs'),id=this.config[this.role==='formal'?'formalApp':'assuranceApp'].id,names=this.role==='formal'?CONTEXTS:[B_CONTEXT],owned=checks.filter(row=>row.app?.id===id&&names.includes(row.name));
      if(value.checkIds.some(checkId=>!owned.some(check=>check.id===checkId)))fail('G1N_INVALIDATION_MISSING_CHECK');
      for(const check of owned){
        if(!core.positive(check.id)||check.head_sha!==this.subject.head)fail('G1N_INVALIDATION_CHECK_BINDING');
        const result=(await this.writer.request('PATCH',PREFIX+'/check-runs/'+check.id,this.token,{status:'completed',conclusion:'failure',completed_at:new Date().toISOString(),output:{title:'G1N held',summary:core.canonical({schema:'apgi-g1n-held-v1',code})}})).value;
        if(result.id!==check.id||result.app?.id!==id||result.name!==check.name||result.head_sha!==this.subject.head||result.status!=='completed'||result.conclusion!=='failure')fail('G1N_INVALIDATION_RESULT');invalidated.push(check.id);
      }
      confirmed=true;if(value.holdCode!==code){value.holdCode=code;this.journal.save();}
    }catch{if(value.holdCode!=='G1N_INVALIDATION_UNCONFIRMED'){value.holdCode='G1N_INVALIDATION_UNCONFIRMED';this.journal.save();}}}
    return {held:true,code:value.holdCode,invalidation_confirmed:confirmed,invalidatedCheckIds:invalidated,...closed()};
  }
  async retryNegative(){
    if(this.busy||!this.journal.value.held)fail('G1N_NEGATIVE_RETRY_STATE');this.busy=true;
    try{await this.credentials();return await this.hold(this.journal.value.holdCode||'G1N_HELD_NEEDS_NEW_HEAD');}
    catch(error){return await this.hold(typed(error).code);}finally{this.busy=false;}
  }
  async reconcile(update={}){
    if(this.busy)fail('G1N_RUNTIME_BUSY');this.busy=true;
    try{
      core.exact(update,Object.keys(update));if(Object.keys(update).some(key=>!['bundleBytes','controlBytes'].includes(key)))fail('G1N_REFRESH');
      if(Object.hasOwn(update,'bundleBytes'))this.bundleBytes=Buffer.from(update.bundleBytes);if(Object.hasOwn(update,'controlBytes'))this.controlBytes=Buffer.from(update.controlBytes);
      const subject=subjectFor(this.bundleBytes,this.config);if(!same(subject,this.subject))fail('G1N_REFRESH_SUBJECT');const api=await this.credentials(),existing=this.journal.value.admission;
      if(this.journal.value.held)fail('G1N_HELD_NEEDS_NEW_HEAD');
      const retained=existing&&core.parseCanonical(this.controlBytes).payload?.purpose==='supervised-release';
      const native=await controls.observeNative({api,config:this.config,subject,phase:retained?'retained-existing':'held'}),phase=native.phase;
      const packet=await controls.loadPacket({api,config:this.config,bundleBytes:this.bundleBytes,controlBytes:this.controlBytes,subject,native,admittedAt:existing?.admittedAt??null});
      if(phase==='owner-window'&&packet.purpose!=='supervised-release')fail('G1N_WINDOW_CONTROL_PURPOSE');
      if(existing&&(existing.bundleDigest!==packet.bundleDigest||existing.heldNativeDigest!==native.heldNativeDigest||existing.inventoryDigest!==packet.inventoryDigest))fail('G1N_ADMISSION_CHANGED');
      if(!existing&&(phase!=='held'||packet.purpose!=='closed-commissioning'))fail('G1N_NEW_ADMISSION_WINDOW');
      const checkpoint=await checkpointPair({config:this.config,packet,fetchImpl:this.fetchImpl,now:controls.providerClock(api),minimum:this.journal.value.sequence});this.journal.value.sequence=checkpoint.sequence;this.journal.save();
      let runs=[];if(this.role==='formal'){const b=(await checkSet(api,this.config,subject,['assurance']))[0];if(b.certificate.bundleDigest!==packet.bundleDigest)fail('G1N_B_COHORT');await verifyHealth({config:this.config,packet,check:b.check,fetchImpl:this.fetchImpl,now:controls.providerClock(api)});runs=await this.workflowProofs(api);}
      const names=this.role==='formal'?CONTEXTS:[B_CONTEXT],ownId=this.config[this.role==='formal'?'formalApp':'assuranceApp'].id,checks=await api.list(PREFIX+'/commits/'+subject.head+'/check-runs','check_runs'),owned=checks.filter(row=>row.app?.id===ownId&&names.includes(row.name));
      if(existing){if(owned.length!==names.length||names.some(name=>owned.filter(row=>row.name===name).length!==1)||owned.some(check=>!this.journal.value.checkIds.includes(check.id)||check.status!=='completed'||check.conclusion!=='success'||!same(certificate(check,this.config,subject,this.role),existing)))fail('G1N_EXISTING_CHECK_CHANGED');const verified=await this.validateCurrent(api,native,packet,existing);this.#recordValidated(verified);return {...closed(),admissionId:existing.admissionId};}
      if(owned.length)fail('G1N_COLD_CHECKS');
      const cert={schema:'apgi-g1n-admission-v1',role:this.role,subject:core.copy(subject),configDigest:packet.configDigest,bundleDigest:packet.bundleDigest,heldNativeDigest:native.heldNativeDigest,inventoryDigest:packet.inventoryDigest,commissionControl:packet.control,admittedAt:packet.admittedAt,providerSequence:checkpoint.sequence,verdictDigest:packet.semantic.verdictDigest,runs};cert.admissionId=core.hash(cert);
      this.journal.value.admission=cert;this.journal.value.history.push({type:'admit',admissionId:cert.admissionId,at:packet.admittedAt});this.journal.save();
      const summary=core.canonical({schema:'apgi-g1n-check-v1',role:this.role,certificate:cert,certificateSha256:core.hash(cert)});
      for(const name of names){const result=(await this.writer.request('POST',PREFIX+'/check-runs',this.token,{name,head_sha:subject.head,status:'in_progress',started_at:new Date(packet.admittedAt).toISOString(),external_id:'g1n:'+cert.admissionId+':'+name,output:{title:'G1N assessment pending',summary}})).value;if(!core.positive(result.id)||result.app?.id!==ownId||result.name!==name||result.head_sha!==subject.head)fail('G1N_CREATE_RESPONSE');this.journal.value.checkIds.push(result.id);this.journal.save();}
      for(const id of this.journal.value.checkIds){await this.validateCurrent(api,native,packet,null);await this.writer.request('PATCH',PREFIX+'/check-runs/'+id,this.token,{status:'completed',conclusion:'success',completed_at:new Date(controls.providerClock(api)).toISOString(),output:{title:'G1N assessment passed',summary}});}
      this.journal.save();this.#recordValidated(packet);return {...closed(),admissionId:cert.admissionId};
    }catch(error){return await this.hold(typed(error).code);}finally{this.busy=false;}
  }
  async health(nonce){
    if(this.role!=='assurance'||!core.id(nonce)||this.busy)fail('G1N_HEALTH_REQUEST');this.busy=true;let state='HELD',check=null,packet=null,checkpoint=null,now=Date.now();
    try{if(!this.api||this.tokenExpires<=Date.now())fail('G1N_HEALTH_CREDENTIAL_UNAVAILABLE');const api=new ReadOnlyGitHubApi({token:this.token,fetchImpl:this.githubFetch});if(this.journal.value.held||!this.journal.value.admission)fail('G1N_HEALTH_HELD');const retained=core.parseCanonical(this.controlBytes).payload?.purpose==='supervised-release',native=await controls.observeNative({api,config:this.config,subject:this.subject,phase:retained?'retained-existing':'held'});packet=await controls.loadPacket({api,config:this.config,bundleBytes:this.bundleBytes,controlBytes:this.controlBytes,subject:this.subject,native,admittedAt:this.journal.value.admission.admittedAt});if(native.phase==='owner-window'&&packet.purpose!=='supervised-release')fail('G1N_WINDOW_CONTROL_PURPOSE');checkpoint=await checkpointPair({config:this.config,packet,fetchImpl:this.fetchImpl,now:controls.providerClock(api),minimum:this.journal.value.sequence});this.journal.value.sequence=checkpoint.sequence;this.journal.save();const row=(await checkSet(api,this.config,this.subject,['assurance']))[0];if(!same(row.certificate,this.journal.value.admission))fail('G1N_HEALTH_ADMISSION');check=row.check;packet=await this.validateCurrent(api,native,packet,this.journal.value.admission);now=controls.providerClock(api);state='PASS';
    }catch(error){this.journal.value.held=true;this.journal.value.holdCode=typed(error).code;this.journal.save();}finally{this.busy=false;}
    now=Math.max(now,Date.now());let expires=now+10000;
    if(state==='PASS'){try{expires=minimumExpiry(now,[now+10000,packet.currentExpiresAt,packet.expiresAt,checkpoint.expiresAt,evidence.stamp(this.config.healthKey.expiresAt),this.tokenExpires]);}catch(error){state='HELD';this.journal.value.held=true;this.journal.value.holdCode=typed(error).code;this.journal.save();}}
    const payload={nonce,subjectDigest:core.hash(this.subject),configDigest:core.hash(this.config),appId:this.config.assuranceApp.id,installationId:this.config.assuranceApp.installationId,checkId:state==='PASS'?check.id:null,checkDigest:state==='PASS'?checkDigest(check):null,semanticDigest:state==='PASS'?packet.bundleDigest:null,providerSequence:state==='PASS'?this.journal.value.sequence:null,journalDigest:core.hash(this.journal.value),state,issuedAt:new Date(now).toISOString(),expiresAt:new Date(expires>now?expires:now+1000).toISOString()};
    return {schema:'apgi-g1n-health-v1',payload,signature:crypto.sign(null,Buffer.concat([Buffer.from('APGI-G1N/v1/health\0'),Buffer.from(core.canonical(payload))]),this.healthPrivateKey).toString('base64')};
  }
}
module.exports={NativeJournal,NativePublisher,subjectFor,checkDigest,certificate,checkSet,checkpointPair,verifyHealth,closed,typed,externalPath,minimumExpiry,inputDigest};
