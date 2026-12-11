'use strict';
// G2 immutable admission candidate. No command-line publication, merge or settings path.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {TextDecoder}=require('node:util');
const {isDeepStrictEqual}=require('node:util');
const publisher=require('./formal-publisher.cjs');
const evidence=require('./formal-evidence.cjs');
const controlRuntime=require('./formal-g2-controls.cjs');
const {safePath}=require('./prepare-formal-gate-data.cjs');
const OWNER=253484265,REPOSITORY=1108482416,REPO='APGI-cmy/maturion-isms';
const FORBIDDEN_APPS=[15368,8329,14658,946600,1143301,1144995];
const CONTEXTS=publisher.CONTEXTS;
const G2_PERMISSIONS=Object.freeze({actions:'read',checks:'write',pull_requests:'read',contents:'read',issues:'read',metadata:'read'});
const SHA=/^[a-f0-9]{40}$/,DIGEST=/^[a-f0-9]{64}$/;
const MAX_BYTES=1024*1024,MAX_STATE=8*1024*1024;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
function canonical(value){
  if(value===null||typeof value==='boolean'||typeof value==='string')return JSON.stringify(value);
  if(typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(object(value))return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
  throw new Error('Noncanonical data');
}
function hash(value){return crypto.createHash('sha256').update(canonical(value)).digest('hex');}
function bytesHash(value){return crypto.createHash('sha256').update(value).digest('hex');}
function fail(message){throw new Error(message||'Admission verification failed');}
function exactKeys(value,keys){return object(value)&&isDeepStrictEqual(Object.keys(value).sort(),[...keys].sort());}
function iso(value){const n=Date.parse(value);return typeof value==='string'&&Number.isFinite(n)&&new Date(n).toISOString()===value;}
function validateConfig(config){
  if(!object(config)||config.mode!=='supervised-commissioning'||config.repository!==REPO||config.repositoryId!==REPOSITORY||config.ownerId!==OWNER||!positive(config.canaryPrNumber)||!positive(config.appId)||FORBIDDEN_APPS.includes(config.appId)||!positive(config.installationId)||!SHA.test(config.sourceSha)||config.baseBranch!=='main')fail('Unprovisioned or invalid supervised commissioning configuration');
  if(!positive(config.iaaId)||config.iaaId===OWNER||typeof config.iaaLogin!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(config.iaaLogin)||config.iaaLogin.toLowerCase()==='apgi-cmy'||!DIGEST.test(config.canonSha256))fail('Real independent IAA and canonical identities are required');
  evidence.validatePolicy(config.evidencePolicy,{repository:REPO});
  if(config.evidencePolicy.repository_id!==REPOSITORY||config.evidencePolicy.cs2_user_id!==OWNER||!isDeepStrictEqual(config.evidencePolicy.iaa_user_ids,[config.iaaId]))fail('Single designated IAA policy mismatch');
  if(!Array.isArray(config.workflows)||config.workflows.length!==publisher.WORKFLOWS.length)fail('Missing exact workflow manifest');
  config.workflows.forEach((workflow,index)=>{
    const expected=publisher.WORKFLOWS[index];
    if(!positive(workflow.id)||workflow.path!==expected.path||workflow.name!==expected.name||!isDeepStrictEqual(workflow.requiredJobs,expected.requiredJobs)||!isDeepStrictEqual(workflow.optionalJobs,expected.optionalJobs))fail('Workflow manifest differs from reviewed source');
  });
  if(new Set(config.workflows.map(w=>w.id)).size!==3)fail('Duplicate workflow identity');
  let url;try{url=new URL(config.identityAudience);}catch{fail('Unprovisioned OIDC audience');}
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/github/identity')fail('Invalid OIDC audience');
  return config;
}
const CERT_KEYS=['schema','repositoryId','repository','prNumber','headSha','baseSha','epoch','sourceSha','canonSha256','appId','installationId','iaaId','iaaLogin','admittedAt','reviewSubmittedAt','evidenceExpiresAt','producerIds','reviews','runs','assessmentSha256'];
function validateCertificate(certificate,config){
  if(!exactKeys(certificate,CERT_KEYS)||certificate.schema!=='apgi-g2-admission-v1'||certificate.repository!==REPO||certificate.repositoryId!==REPOSITORY||!positive(certificate.prNumber)||!SHA.test(certificate.headSha)||!SHA.test(certificate.baseSha)||certificate.epoch!==certificate.baseSha||certificate.sourceSha!==certificate.baseSha||!DIGEST.test(certificate.canonSha256)||!positive(certificate.appId)||FORBIDDEN_APPS.includes(certificate.appId)||!positive(certificate.installationId)||!positive(certificate.iaaId)||certificate.iaaId===OWNER||typeof certificate.iaaLogin!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(certificate.iaaLogin)||!DIGEST.test(certificate.assessmentSha256))fail('Malformed immutable admission certificate');
  if(![certificate.admittedAt,certificate.reviewSubmittedAt,certificate.evidenceExpiresAt].every(iso))fail('Certificate timestamp shape is invalid');
  const admitted=Date.parse(certificate.admittedAt),reviewed=Date.parse(certificate.reviewSubmittedAt),expires=Date.parse(certificate.evidenceExpiresAt);
  if(reviewed>admitted||admitted-reviewed>86400000||expires<=admitted)fail('Evidence was not fresh at initial admission');
  if(certificate.iaaLogin.toLowerCase()==='apgi-cmy'||!Array.isArray(certificate.producerIds)||!certificate.producerIds.length||certificate.producerIds.length>251||certificate.producerIds.some(id=>!positive(id))||!isDeepStrictEqual(certificate.producerIds,[...new Set(certificate.producerIds)].sort((a,b)=>a-b))||certificate.producerIds.includes(certificate.iaaId))fail('Invalid producer/IAA separation');
  if(!Array.isArray(certificate.reviews)||certificate.reviews.length<2||certificate.reviews.length>5||new Set(certificate.reviews.map(r=>r.role)).size!==certificate.reviews.length||!['gate','stop-and-fix'].every(role=>certificate.reviews.some(r=>r.role===role)))fail('Missing admission assurance roles');
  for(const review of certificate.reviews){
    if(!exactKeys(review,['role','id','issuerId','submittedAt','expiresAt','envelopeSha256','evidencePath','evidenceSha256'])||!['gate','stop-and-fix','cs2','iaa'].includes(review.role)||!positive(review.id)||!positive(review.issuerId)||!iso(review.submittedAt)||!iso(review.expiresAt)||!DIGEST.test(review.envelopeSha256)||!DIGEST.test(review.evidenceSha256)||typeof review.evidencePath!=='string')fail('Malformed certificate assurance');
    safePath(review.evidencePath);if(!/^\.agent-admin\/(?:assurance|prehandover|evidence)\/.+\.(?:md|json)$/.test(review.evidencePath))fail('Certificate assurance artifact is outside the bounded data region');
    if(Date.parse(review.submittedAt)>admitted||admitted-Date.parse(review.submittedAt)>86400000||Date.parse(review.expiresAt)<=admitted||review.role!=='cs2'&&review.issuerId!==certificate.iaaId||review.role==='cs2'&&review.issuerId!==OWNER)fail('Wrong or stale admission issuer');
  }
  if(Date.parse(certificate.reviewSubmittedAt)!==Math.min(...certificate.reviews.map(review=>Date.parse(review.submittedAt)))||Date.parse(certificate.evidenceExpiresAt)!==Math.min(...certificate.reviews.map(review=>Date.parse(review.expiresAt))))fail('Certificate freshness aggregates differ from authenticated role provenance');
  if(!Array.isArray(certificate.runs)||certificate.runs.length!==3||new Set(certificate.runs.map(r=>r.workflowId)).size!==3)fail('Missing workflow provenance');
  for(const run of certificate.runs)if(!exactKeys(run,['workflowId','path','runId','attempt','runNumber','proofSha256','jobsSha256'])||!positive(run.workflowId)||!positive(run.runId)||!positive(run.attempt)||!positive(run.runNumber)||!publisher.WORKFLOWS.some(w=>w.path===run.path)||!DIGEST.test(run.proofSha256)||!DIGEST.test(run.jobsSha256))fail('Malformed run provenance');
  if(new Set(certificate.runs.map(r=>r.path)).size!==3)fail('Duplicate workflow provenance');
  if(config){
    validateConfig(config);
    if(certificate.prNumber!==config.canaryPrNumber||certificate.appId!==config.appId||certificate.installationId!==config.installationId||certificate.sourceSha!==config.sourceSha||certificate.canonSha256!==config.canonSha256||certificate.iaaId!==config.iaaId||certificate.iaaLogin!==config.iaaLogin||certificate.runs.some(run=>!config.workflows.some(w=>w.id===run.workflowId&&w.path===run.path)))fail('Certificate differs from protected commissioning manifest');
  }
  if(Buffer.byteLength(canonical(certificate))>32768)fail('Certificate exceeds fixed bound');
  return certificate;
}
function recordKey(config,headSha){return hash({repositoryId:REPOSITORY,prNumber:config.canaryPrNumber,headSha,baseSha:config.sourceSha,epoch:config.sourceSha});}
function externalId(certificateHash,context){if(!DIGEST.test(certificateHash)||!CONTEXTS.includes(context))fail('Invalid publication identity');return 'g2:'+certificateHash+':'+context;}
function validateJournalState(value){
  if(!exactKeys(value,['version','records','proofs'])||value.version!==1||!object(value.records)||!object(value.proofs)||Object.keys(value.records).length>1000||Object.keys(value.proofs).length>1000)fail('Invalid immutable journal schema');
  for(const [key,record] of Object.entries(value.records)){
    if(!exactKeys(record,['certificate','certificate_sha256','assessment','checkIds','publication','holds']))fail('Invalid immutable record schema');
    const cert=validateCertificate(record.certificate);
    if(key!==hash({repositoryId:REPOSITORY,prNumber:cert.prNumber,headSha:cert.headSha,baseSha:cert.baseSha,epoch:cert.epoch})||hash(cert)!==record.certificate_sha256||!exactKeys(record.assessment,['identity','producerIds','scope','reviews','runs','controlsSha256','candidateCanonSha256'])||hash(record.assessment)!==cert.assessmentSha256||!isDeepStrictEqual(record.assessment.producerIds,cert.producerIds)||!isDeepStrictEqual(record.assessment.reviews,cert.reviews)||!isDeepStrictEqual(record.assessment.runs,cert.runs)||!DIGEST.test(record.assessment.controlsSha256)||!DIGEST.test(record.assessment.candidateCanonSha256))fail('Corrupt immutable assessment provenance');
    const identity=record.assessment.identity;
    if(!exactKeys(identity,['number','head','base','open'])||identity.number!==cert.prNumber||identity.head!==cert.headSha||identity.base!==cert.baseSha||identity.open!==true||!Array.isArray(record.assessment.scope)||!record.assessment.scope.length||record.assessment.scope.length>500)fail('Corrupt admitted scope identity');
    for(const item of record.assessment.scope){if(!exactKeys(item,['filename','status','sha','previous_filename'])||typeof item.status!=='string'||!SHA.test(item.sha))fail('Invalid admitted scope row');safePath(item.filename);if(item.previous_filename!==null)safePath(item.previous_filename);}
    if(!object(record.checkIds)||Object.keys(record.checkIds).some(context=>!CONTEXTS.includes(context))||Object.values(record.checkIds).some(id=>!positive(id))||new Set(Object.values(record.checkIds)).size!==Object.values(record.checkIds).length||!['pending','complete'].includes(record.publication)||record.publication==='complete'&&Object.keys(record.checkIds).length!==4||!Array.isArray(record.holds)||record.holds.length>100||new Set(record.holds).size!==record.holds.length||record.holds.some(reason=>typeof reason!=='string'||!reason||reason.length>160||/[\r\n]/.test(reason)))fail('Invalid publication journal state');
  }
  for(const [key,proof] of Object.entries(value.proofs))if(!exactKeys(proof,['workflowId','path','source','prNumber','headSha','baseSha','runId','attempt','jti','issuedAt','tokenSha256'])||key!==[proof.workflowId,proof.runId,proof.attempt].join(':')||![proof.workflowId,proof.runId,proof.attempt,proof.prNumber].every(positive)||!publisher.WORKFLOWS.some(workflow=>workflow.path===proof.path)||!SHA.test(proof.source)||proof.baseSha!==proof.source||!SHA.test(proof.headSha)||typeof proof.jti!=='string'||proof.jti.length<8||proof.jti.length>200||!Number.isSafeInteger(proof.issuedAt)||proof.issuedAt<=0||!DIGEST.test(proof.tokenSha256))fail('Invalid signed-source proof journal');
  return value;
}
function externalDirectory(directory){
  const resolved=fs.realpathSync(directory);
  if(fs.lstatSync(directory).isSymbolicLink()||!fs.statSync(resolved).isDirectory()||/(?:^|[\\/])OneDrive(?:[\\/]|$)/i.test(resolved))fail('Journal must use an external regular directory');
  let ancestor=resolved;while(true){if(fs.existsSync(path.join(ancestor,'.git')))fail('Journal may not be inside a Git checkout');const parent=path.dirname(ancestor);if(parent===ancestor)break;ancestor=parent;}
  return resolved;
}
class AdmissionJournal{
  constructor(directory){
    this.directory=externalDirectory(directory);this.file=path.join(this.directory,'admission-journal.json');this.lockPath=path.join(this.directory,'admission-journal.lock');this.lock=fs.openSync(this.lockPath,'wx',0o600);fs.writeSync(this.lock,JSON.stringify({pid:process.pid,started:new Date().toISOString()}));fs.fsyncSync(this.lock);
    try{
      if(fs.existsSync(this.file)){
        if(fs.lstatSync(this.file).isSymbolicLink()||fs.statSync(this.file).size>MAX_STATE)fail('Invalid immutable journal file');
        this.value=JSON.parse(fs.readFileSync(this.file,'utf8'));
        validateJournalState(this.value);
      }else this.value={version:1,records:{},proofs:{}};
    }catch(error){this.close();throw error;}
  }
  save(){
    validateJournalState(this.value);
    const bytes=Buffer.from(canonical(this.value));if(bytes.length>MAX_STATE)fail('Journal bound reached; preserve state and obtain operator maintenance');
    const next=path.join(this.directory,'admission-journal.next'),descriptor=fs.openSync(next,'wx',0o600);
    try{fs.writeFileSync(descriptor,bytes);fs.fsyncSync(descriptor);}finally{fs.closeSync(descriptor);}
    fs.renameSync(next,this.file);
    if(process.platform!=='win32'){const directory=fs.openSync(this.directory,'r');try{fs.fsyncSync(directory);}finally{fs.closeSync(directory);}}
  }
  close(){if(this.lock!==undefined){fs.closeSync(this.lock);this.lock=undefined;fs.unlinkSync(this.lockPath);}}
}
class PublicGitData{
  constructor({fetchImpl=globalThis.fetch}={}){this.fetch=fetchImpl;}
  async get(route){
    if(typeof route!=='string'||!route.startsWith('/repos/'+REPO+'/git/')||/[\\\r\n#]/.test(route)||route.includes('..'))fail('Invalid public Git data route');
    const response=await this.fetch('https://api.github.com'+route,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'APGI-g2-admission-public-data'}});
    if(!response.ok)fail('Public immutable Git data unavailable');
    const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.byteLength;if(size>8*MAX_BYTES)fail('Public Git response bound exceeded');chunks.push(Buffer.from(chunk));}
    return JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)));
  }
  async snapshot(commit){
    if(!SHA.test(commit))fail('Exact immutable commit required');
    const reference=await this.get('/repos/'+REPO+'/git/commits/'+commit);
    if(reference.sha!==commit||!SHA.test(reference.tree?.sha))fail('Immutable commit identity mismatch');
    const value=await this.get('/repos/'+REPO+'/git/trees/'+reference.tree.sha+'?recursive=1');
    if(value.sha!==reference.tree.sha||value.truncated!==false||!Array.isArray(value.tree)||value.tree.length>30000)fail('Incomplete immutable Git tree');
    const result=new Map(),folded=new Set();
    for(const entry of value.tree){safePath(entry.path);if(result.has(entry.path)||folded.has(entry.path.toLowerCase()))fail('Duplicate/case-ambiguous immutable path');folded.add(entry.path.toLowerCase());result.set(entry.path,entry);}
    return result;
  }
  async blob(tree,name){
    safePath(name);const entry=tree.get(name);
    const parts=name.split('/');for(let i=1;i<parts.length;i++){const parent=tree.get(parts.slice(0,i).join('/'));if(!parent||parent.type!=='tree'||parent.mode!=='040000')fail('Nonregular immutable blob ancestor');}
    if(!entry||entry.type!=='blob'||!['100644','100755'].includes(entry.mode)||!SHA.test(entry.sha)||!Number.isSafeInteger(entry.size)||entry.size<0||entry.size>MAX_BYTES)fail('Missing, nonregular or oversized immutable blob');
    const data=await this.get('/repos/'+REPO+'/git/blobs/'+entry.sha);
    if(data.sha!==entry.sha||data.encoding!=='base64'||data.size!==entry.size||typeof data.content!=='string'||!/^[A-Za-z0-9+/=\r\n]*$/.test(data.content))fail('Invalid immutable Git blob');
    const bytes=Buffer.from(data.content.replace(/[\r\n]/g,''),'base64');
    if(bytes.length!==entry.size||crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex')!==entry.sha)fail('Git blob identity mismatch');
    return bytes;
  }
}
function json(bytes){if(bytes.length>MAX_BYTES)fail('JSON data bound exceeded');return JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes));}
function checkPr(pr,config){
  const identity=publisher.validatePr(pr,config);
  if(!identity.open||identity.number!==config.canaryPrNumber||identity.base!==config.sourceSha||!positive(pr.user?.id)||!positive(pr.commits)||pr.commits>250)fail('PR is not an exact open commissioning candidate');
  return identity;
}
function g2Permissions(value){if(!isDeepStrictEqual(value,G2_PERMISSIONS))fail('G2 App permissions differ from the exact read/Checks-write proposal');}
async function admissionInstallationToken(api,config,privateKey){
  validateConfig(config);
  const jwt=publisher.createJwt(config.appId,privateKey),app=(await api.request('GET','/app',jwt)).value;
  if(app.id!==config.appId)fail('Wrong G2 publisher App identity');g2Permissions(app.permissions);
  const installation=(await api.request('GET','/app/installations/'+config.installationId,jwt)).value;
  if(installation.id!==config.installationId||installation.app_id!==config.appId||installation.account?.id!==OWNER||installation.repository_selection!=='selected'||installation.suspended_at!==null)fail('Wrong or suspended G2 installation');g2Permissions(installation.permissions);
  const requested={actions:'read',checks:'write',pull_requests:'read',contents:'read',issues:'read'};
  const access=(await api.request('POST','/app/installations/'+config.installationId+'/access_tokens',jwt,{repository_ids:[REPOSITORY],permissions:requested})).value;
  const expiry=Date.parse(access.expires_at);
  if(typeof access.token!=='string'||!access.token||/[\r\n]/.test(access.token)||!Number.isFinite(expiry)||expiry<=Date.now()||expiry>Date.now()+3660000)fail('Invalid G2 scoped installation token');g2Permissions(access.permissions);
  const repositories=await api.list('/installation/repositories','repositories',access.token);
  if(!Array.isArray(repositories)||repositories.length!==1||repositories[0].id!==REPOSITORY||repositories[0].full_name!==REPO)fail('G2 token repository scope differs from the exact proposal');
  return access.token;
}
async function defaultControlsVerifier({api,config,token}){
  const grant=await controlRuntime.verifyControls({api,config,token,expectedPurpose:'closed-commissioning'});
  if(grant.purpose!=='closed-commissioning')fail('Only an exact authenticated closed-commissioning grant can publish formal check names');
  const native=await controlRuntime.verifyNativeControls({api,config,token,phase:'commissioning'});
  return {snapshot_sha256:hash({grant:grant.controlDigest,native:native.nativeStateDigest}),observed_at:Date.parse(native.checkedAt),grant,native};
}
class AdmissionEngine{
  constructor({config,api,journal,privateKey,publicData=new PublicGitData(),oidcVerifier=new publisher.OidcVerifier(),tokenFactory=admissionInstallationToken,controlsVerifier=defaultControlsVerifier}){
    this.config=validateConfig(config);validateJournalState(journal.value);this.api=api;this.journal=journal;this.privateKey=privateKey;this.publicData=publicData;this.oidcVerifier=oidcVerifier;this.tokenFactory=tokenFactory;this.controlsVerifier=controlsVerifier;this.queue=Promise.resolve();
    if(typeof controlsVerifier!=='function')fail('Authenticated native commissioning verifier is required');
  }
  serialize(operation){const result=this.queue.then(operation,operation);this.queue=result.catch(()=>{});return result;}
  acceptIdentity(token){return this.serialize(async()=>{
    const proof=await this.oidcVerifier.verify(token,this.config);
    if(proof.prNumber!==this.config.canaryPrNumber||proof.source!==this.config.sourceSha||proof.baseSha!==this.config.sourceSha||!SHA.test(proof.headSha))fail('Source proof is outside the commissioning scope');
    const key=[proof.workflowId,proof.runId,proof.attempt].join(':');
    const previous=this.journal.value.proofs[key];if(previous&&!isDeepStrictEqual(previous,proof))fail('Source proof replacement is forbidden');
    if(Object.keys(this.journal.value.proofs).length>=1000&&!previous)fail('Proof journal bound reached');
    this.journal.value.proofs[key]=structuredClone(proof);this.journal.save();return {identity_recorded:true,live_authority:false};
  });}
  now(){const value=this.api.serverNow;if(!Number.isFinite(value)||Math.abs(Date.now()-value)>300000)fail('Authenticated API time is unavailable');return value;}
  async controls(token){const result=await this.controlsVerifier({api:this.api,config:this.config,token,custodyMode:'closed'});if(!object(result)||!DIGEST.test(result.snapshot_sha256)||!Number.isFinite(result.observed_at)||Math.abs(this.now()-result.observed_at)>60000)fail('Native controls were not freshly authenticated');return result;}
  async assess(token){
    const config=this.config,route='/repos/'+REPO;
    const repo=(await this.api.request('GET',route,token)).value;
    if(repo.id!==REPOSITORY||repo.full_name!==REPO||repo.private!==false||repo.owner?.id!==OWNER||repo.owner.type!=='User'||repo.default_branch!=='main'||repo.allow_auto_merge!==false)fail('Repository identity or unattended merging is unsafe');
    const controls=await this.controls(token);
    const pr=(await this.api.request('GET',route+'/pulls/'+config.canaryPrNumber,token)).value,identity=checkPr(pr,config);
    const [reviews,commits,files]=await Promise.all([this.api.list(route+'/pulls/'+identity.number+'/reviews',null,token),this.api.list(route+'/pulls/'+identity.number+'/commits',null,token),this.api.list(route+'/pulls/'+identity.number+'/files',null,token)]);
    if(!Array.isArray(commits)||commits.length!==pr.commits||!commits.length||commits.length>250||commits.some(c=>!positive(c.author?.id)||!positive(c.committer?.id))||!Array.isArray(files)||files.length!==pr.changed_files||!files.length||files.length>500)fail('Complete authenticated scope/producer enumeration required');
    if(new Set(files.map(file=>file.filename)).size!==files.length)fail('Duplicate changed-file enumeration');
    const producers=[...new Set([pr.user.id,...commits.flatMap(c=>[c.author.id,c.committer.id])])].sort((a,b)=>a-b);
    if(producers.includes(config.iaaId))fail('Designated IAA overlaps known producer identities');
    const [baseTree,headTree]=await Promise.all([this.publicData.snapshot(config.sourceSha),this.publicData.snapshot(identity.head)]);
    const policyBytes=await this.publicData.blob(baseTree,'.github/formal-evidence-policy.json'),canonBytes=await this.publicData.blob(baseTree,'governance/CANON_INVENTORY.json');
    if(!isDeepStrictEqual(json(policyBytes),config.evidencePolicy)||bytesHash(canonBytes)!==config.canonSha256)fail('Protected issuer policy or canon changed');
    const blobs=new Map();
    const read=async(commit,file)=>{const key=commit+':'+file;if(!blobs.has(key))blobs.set(key,await this.publicData.blob(commit===config.sourceSha?baseTree:headTree,file));return blobs.get(key);};
    await read(identity.head,'governance/CANON_INVENTORY.json');
    const changedAgentFiles=[];
    for(const file of files){safePath(file.filename);if(file.previous_filename)safePath(file.previous_filename);if(file.filename.startsWith('.github/agents/'))changedAgentFiles.push({path:file.filename,sha256:bytesHash(await read(identity.head,file.filename))});if(file.previous_filename?.startsWith('.github/agents/')&&file.previous_filename!==file.filename)fail('Contract retirement/rename requires separate governed path');}
    changedAgentFiles.sort((a,b)=>a.path.localeCompare(b.path,'en'));
    const identityInput={repository:REPO,prNumber:identity.number,headSha:identity.head,baseSha:identity.base,baseRef:'main'};
    const current=evidence.latestReviews(reviews);const requiredRoles=['gate','stop-and-fix',...(changedAgentFiles.length?['cs2','iaa']:[])];const selected=[];
    for(const role of requiredRoles){
      if(pr.user.id===OWNER&&['cs2','iaa'].includes(role))continue;
      const issuer=role==='cs2'?OWNER:config.iaaId;const review=current.find(r=>r.user.id===issuer);if(!review)fail('Required current assurance review is missing');
      const envelope=evidence.reviewEnvelope(review,identityInput,config.canonSha256,config.evidencePolicy,this.now());
      await read(identity.head,envelope.evidence_path);
      let issue;if(role==='cs2'){if(!positive(envelope.layer_down_issue))fail('Missing canonical CS2 issue');issue=(await this.api.request('GET',route+'/issues/'+envelope.layer_down_issue,token)).value;}
      const readBlob=(commit,file)=>{const result=blobs.get(commit+':'+file);if(!result)fail('Unprepared bounded immutable data');return result;};
      evidence.verify({role,identity:identityInput,policy:config.evidencePolicy,pr,reviews,canonHash:config.canonSha256,readBlob,issue,commits,changedAgentFiles,now:this.now()});
      selected.push({role,id:review.id,issuerId:issuer,submittedAt:new Date(review.submitted_at).toISOString(),expiresAt:new Date(envelope.expires_at).toISOString(),envelopeSha256:hash(envelope),evidencePath:envelope.evidence_path,evidenceSha256:envelope.evidence_sha256});
    }
    if(changedAgentFiles.length)evidence.verify({role:'actor',identity:identityInput,policy:config.evidencePolicy,pr,reviews,canonHash:config.canonSha256,readBlob:(commit,file)=>blobs.get(commit+':'+file),commits,changedAgentFiles,now:this.now()});
    const runs=[];
    for(const workflow of config.workflows){
      const all=await this.api.list(route+'/actions/workflows/'+workflow.id+'/runs?event=pull_request_target&head_sha='+identity.head,'workflow_runs',token);
      const applicable=all.filter(run=>run.pull_requests?.some(p=>p.number===identity.number)).sort((a,b)=>b.run_number-a.run_number||b.run_attempt-a.run_attempt);
      if(!applicable.length)fail('No authenticated target workflow run');
      const run=(await this.api.request('GET',route+'/actions/runs/'+applicable[0].id,token)).value;
      const proof=this.journal.value.proofs[[workflow.id,run.id,run.run_attempt].join(':')];
      if(!proof||proof.workflowId!==workflow.id||proof.runId!==run.id||proof.attempt!==run.run_attempt||proof.path!==workflow.path||proof.source!==config.sourceSha||proof.prNumber!==identity.number||proof.headSha!==identity.head||proof.baseSha!==identity.base||!publisher.validateRun(run,workflow,identity,config)||run.status!=='completed'||run.conclusion!=='success')fail('Missing signed protected-source success for current run attempt');
      const jobs=await this.api.list(route+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs','jobs',token);if(!publisher.evaluateJobs(jobs,workflow,run))fail('Current trusted jobs did not succeed');
      runs.push({workflowId:workflow.id,path:workflow.path,runId:run.id,attempt:run.run_attempt,runNumber:run.run_number,proofSha256:hash(proof),jobsSha256:hash(jobs)});
    }
    const assessment={identity,producerIds:producers,scope:files.map(f=>({filename:f.filename,status:f.status,sha:f.sha,previous_filename:f.previous_filename||null})),reviews:selected,runs,controlsSha256:controls.snapshot_sha256,candidateCanonSha256:bytesHash(await read(identity.head,'governance/CANON_INVENTORY.json'))};
    const refreshed=(await this.api.request('GET',route+'/pulls/'+identity.number,token)).value;if(!isDeepStrictEqual(checkPr(refreshed,config),identity)||refreshed.user.id!==pr.user.id)fail('PR changed during admission');
    const freshReviews=await this.api.list(route+'/pulls/'+identity.number+'/reviews',null,token);if(hash(freshReviews)!==hash(reviews))fail('Review state changed during admission');
    for(const run of runs){const latest=(await this.api.request('GET',route+'/actions/runs/'+run.runId,token)).value;if(latest.run_attempt!==run.attempt||latest.status!=='completed'||latest.conclusion!=='success')fail('Workflow changed during admission');}
    await this.controls(token);
    const admitted=this.now();
    // Freshness is checked at the final admission timestamp, not when a slow evaluation began.
    if(selected.some(review=>Date.parse(review.submittedAt)>admitted||admitted-Date.parse(review.submittedAt)>86400000||Date.parse(review.expiresAt)<=admitted))fail('Assurance expired before immutable admission');
    const certificate={schema:'apgi-g2-admission-v1',repositoryId:REPOSITORY,repository:REPO,prNumber:identity.number,headSha:identity.head,baseSha:identity.base,epoch:identity.base,sourceSha:config.sourceSha,canonSha256:config.canonSha256,appId:config.appId,installationId:config.installationId,iaaId:config.iaaId,iaaLogin:config.iaaLogin,admittedAt:new Date(admitted).toISOString(),reviewSubmittedAt:new Date(Math.min(...selected.map(r=>Date.parse(r.submittedAt)))).toISOString(),evidenceExpiresAt:new Date(Math.min(...selected.map(r=>Date.parse(r.expiresAt)))).toISOString(),producerIds:producers,reviews:selected,runs,assessmentSha256:hash(assessment)};
    return {certificate:validateCertificate(certificate,config),assessment};
  }
  hold(record,reason){if(!record.holds.includes(reason)){record.holds.push(reason);this.journal.save();}fail('Admission is held; preserve evidence and obtain native stop/fresh-head disposition');}
  async publish(record,token){
    if(record.holds.length)fail('Admission remains held');
    const certificate=validateCertificate(record.certificate,this.config),digest=hash(certificate);if(digest!==record.certificate_sha256)fail('Immutable certificate changed');
    const route='/repos/'+REPO;await this.controls(token);
    const pr=(await this.api.request('GET',route+'/pulls/'+certificate.prNumber,token)).value;const current=checkPr(pr,this.config);if(current.head!==certificate.headSha)this.hold(record,'candidate-changed-before-publication');
    const existing=await this.api.list(route+'/commits/'+certificate.headSha+'/check-runs?filter=all','check_runs',token);
    for(const check of existing)if(check.app?.id===certificate.appId&&CONTEXTS.includes(check.name)&&check.external_id!==externalId(digest,check.name))this.hold(record,'conflicting-formal-check-on-head');
    const summary=canonical({schema:'apgi-g2-check-v1',certificate,certificate_sha256:digest});
    // Create all four non-success placeholders first. A crash/readback failure cannot leave a complete passing set.
    for(const context of CONTEXTS){
      const matches=existing.filter(check=>check.app?.id===certificate.appId&&check.name===context&&check.external_id===externalId(digest,context));
      if(matches.length>1)this.hold(record,'duplicate-publication-identity');
      let check=matches[0];
      if(!check){const result=await this.api.request('POST',route+'/check-runs',token,{name:context,head_sha:certificate.headSha,status:'in_progress',external_id:externalId(digest,context),output:{title:'G2 immutable admission pending',summary}});check=result.value;}
      this.verifyCheck(check,certificate,context,digest,summary);
      if(record.checkIds[context]&&record.checkIds[context]!==check.id)this.hold(record,'publication-check-identity-changed');
      record.checkIds[context]=check.id;this.journal.save();
    }
    await this.controls(token);
    for(const context of CONTEXTS){
      const result=await this.api.request('PATCH',route+'/check-runs/'+record.checkIds[context],token,{status:'completed',conclusion:'success',completed_at:new Date().toISOString(),output:{title:'G2 immutable admission accepted; native release still required',summary}});
      this.verifyCheck(result.value,certificate,context,digest,summary);
      if(result.value.status!=='completed'||result.value.conclusion!=='success')this.hold(record,'publication-readback-did-not-succeed');
    }
    const checks=await this.api.list(route+'/commits/'+certificate.headSha+'/check-runs?filter=all','check_runs',token);
    for(const context of CONTEXTS){const check=checks.find(c=>c.id===record.checkIds[context]);this.verifyCheck(check,certificate,context,digest,summary);if(check.status!=='completed'||check.conclusion!=='success')this.hold(record,'complete-publication-readback-failed');}
    record.publication='complete';this.journal.save();return {admitted:true,certificate_sha256:digest,checkIds:structuredClone(record.checkIds),live_release_authority:false,merge_authorized:false};
  }
  verifyCheck(check,certificate,context,digest,summary){if(!check||!positive(check.id)||check.app?.id!==certificate.appId||check.head_sha!==certificate.headSha||check.name!==context||check.external_id!==externalId(digest,context)||check.output?.summary!==summary)fail('App check publication identity/provenance mismatch');}
  admit(number){return this.serialize(async()=>{
    if(number!==this.config.canaryPrNumber)fail('Admission outside configured commissioning canary');
    const token=await this.tokenFactory(this.api,this.config,this.privateKey);await this.controls(token);
    const pr=(await this.api.request('GET','/repos/'+REPO+'/pulls/'+number,token)).value,identity=checkPr(pr,this.config),key=recordKey(this.config,identity.head);
    let record=this.journal.value.records[key];
    if(record){validateCertificate(record.certificate,this.config);if(record.certificate_sha256!==hash(record.certificate))fail('Certificate digest mismatch');if(record.holds.length)fail('Preserved admission hold requires new governed head');if(record.publication==='complete')return {admitted:true,already_admitted:true,certificate_sha256:record.certificate_sha256,live_release_authority:false,merge_authorized:false};}
    else{
      if(Object.keys(this.journal.value.records).length>=1000)fail('Admission journal bound reached');
      const assessed=await this.assess(token);record={certificate:assessed.certificate,certificate_sha256:hash(assessed.certificate),assessment:assessed.assessment,checkIds:{},publication:'pending',holds:[]};
      this.journal.value.records[key]=record;this.journal.save();
    }
    return this.publish(record,token);
  });}
  recordCounterevidence(number,headSha,reason){return this.serialize(async()=>{
    if(number!==this.config.canaryPrNumber||!SHA.test(headSha)||typeof reason!=='string'||!reason||reason.length>160||/[\r\n]/.test(reason))fail('Invalid counterevidence hold');
    const record=this.journal.value.records[recordKey(this.config,headSha)];if(!record)fail('No admitted identity for counterevidence');
    if(!record.holds.includes(reason)){record.holds.push(reason);this.journal.save();}
    return {held:true,native_stop_required:true,merge_authorized:false};
  });}
}
if(require.main===module){console.error('No live admission CLI exists. Use the separately reviewed explicit host adapter after exact grants and closed-custody commissioning approval.');process.exitCode=1;}
module.exports={canonical,hash,bytesHash,validateConfig,validateCertificate,validateJournalState,recordKey,externalId,AdmissionJournal,PublicGitData,AdmissionEngine,defaultControlsVerifier,admissionInstallationToken,G2_PERMISSIONS,CERT_KEYS,CONTEXTS};
