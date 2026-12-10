'use strict';
// Additive, read-only G1-R evidence verification. No signer, grant or release operation.
const crypto=require('node:crypto');
const net=require('node:net');
const {isDeepStrictEqual}=require('node:util');
const REPOSITORY='APGI-cmy/maturion-isms',REPOSITORY_ID=1108482416,OWNER_ID=253484265;
const REGISTRY_PATH='docs/security/activation/pr2090/g1r-role-registry.json';
const BUILD_PATHS=Object.freeze(['.github/scripts/formal-g1r-closed.cjs','.github/scripts/formal-g1r-evidence.cjs']);
const SUBJECT_KEYS=['repositoryId','pr','head','base','source','registrySha256','canonSha256','buildSha256','jobId','waveId'];
const MAX_BYTES=1048576,DAY=86400000;
class G1RError extends Error{constructor(code){super(code);this.name='G1RError';this.code=code;}}
function fail(code='G1R_INVALID_EVIDENCE'){throw new G1RError(code);}
const positive=value=>Number.isSafeInteger(value)&&value>0;
const sha=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const id=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
function object(value){return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
function validateJSON(value){
  let nodes=0,size=0;const seen=new Set();
  function walk(item,depth){
    if(++nodes>10000||depth>20)fail('G1R_JSON_BOUND');
    if(item===null||typeof item==='boolean')return;
    if(typeof item==='number'){if(!Number.isSafeInteger(item)||Object.is(item,-0))fail('G1R_JSON_NUMBER');return;}
    if(typeof item==='string'){const bytes=Buffer.byteLength(item);if(bytes>4096||!item.isWellFormed())fail('G1R_JSON_STRING');size+=bytes;if(size>MAX_BYTES)fail('G1R_JSON_BOUND');return;}
    if(typeof item!=='object'||seen.has(item))fail('G1R_JSON_OBJECT');seen.add(item);
    if(Array.isArray(item)){
      if(Object.getPrototypeOf(item)!==Array.prototype||item.length>250||Object.keys(item).length!==item.length||Reflect.ownKeys(item).length!==item.length+1)fail('G1R_JSON_ARRAY');
      for(let index=0;index<item.length;index++){const descriptor=Object.getOwnPropertyDescriptor(item,String(index));if(!descriptor||!Object.hasOwn(descriptor,'value'))fail('G1R_JSON_ACCESSOR');walk(descriptor.value,depth+1);}
    }else{
      if(!object(item)||Reflect.ownKeys(item).length!==Object.keys(item).length||Object.keys(item).length>64)fail('G1R_JSON_OBJECT');
      for(const key of Object.keys(item)){if(['__proto__','constructor','prototype'].includes(key))fail('G1R_JSON_KEY');walk(key,depth+1);const descriptor=Object.getOwnPropertyDescriptor(item,key);if(!descriptor?.enumerable||!Object.hasOwn(descriptor,'value'))fail('G1R_JSON_ACCESSOR');walk(descriptor.value,depth+1);}
    }
    seen.delete(item);
  }
  walk(value,0);return value;
}
function canonical(value){
  validateJSON(value);
  function encode(item){if(item===null||typeof item!=='object')return JSON.stringify(item);if(Array.isArray(item))return '['+item.map(encode).join(',')+']';return '{'+Object.keys(item).sort().map(key=>JSON.stringify(key)+':'+encode(item[key])).join(',')+'}';}
  const text=encode(value);if(Buffer.byteLength(text)>MAX_BYTES)fail('G1R_JSON_BOUND');return text;
}
function hash(value){return crypto.createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:canonical(value)).digest('hex');}
function copy(value){return JSON.parse(canonical(value));}
function exact(value,keys){if(!object(value)||Reflect.ownKeys(value).length!==Object.keys(value).length||!isDeepStrictEqual(Object.keys(value).sort(),[...keys].sort())||Object.keys(value).some(key=>!Object.hasOwn(Object.getOwnPropertyDescriptor(value,key),'value')))fail('G1R_SCHEMA');}
function parseCanonical(bytes){
  if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>MAX_BYTES)fail('G1R_JSON_BOUND');
  let text,value;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);value=JSON.parse(text);}catch{fail('G1R_JSON_ENCODING');}
  if(!Buffer.from(canonical(value),'utf8').equals(bytes))fail('G1R_JSON_CANONICAL');return value;
}
function publicKey(encoded){
  if(typeof encoded!=='string'||encoded.length>512||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))fail('G1R_PUBLIC_KEY');
  const bytes=Buffer.from(encoded,'base64');if(bytes.toString('base64')!==encoded)fail('G1R_PUBLIC_KEY');
  let key;try{key=crypto.createPublicKey({key:bytes,format:'der',type:'spki'});}catch{fail('G1R_PUBLIC_KEY');}
  if(key.asymmetricKeyType!=='ed25519'||!key.export({format:'der',type:'spki'}).equals(bytes))fail('G1R_PUBLIC_KEY');
  return {key,fingerprint:hash(bytes)};
}
function time(value){if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value))fail('G1R_TIME');const stamp=Date.parse(value);if(!Number.isFinite(stamp)||new Date(stamp).toISOString()!==value)fail('G1R_TIME');return stamp;}
function window(value,now,start='issuedAt',maximum=DAY){const issued=time(value[start]),expires=time(value.expiresAt);if(!Number.isSafeInteger(now)||now<=0||issued>now||expires<=now||expires<=issued||expires-issued>maximum)fail('G1R_TIME_WINDOW');return {issued,expires};}
function keyRecord(record,now){exact(record,['id','publicKey','notBefore','expiresAt']);if(!id(record.id))fail('G1R_KEY_ID');const bounds=window(record,now,'notBefore',Number.MAX_SAFE_INTEGER);return {...publicKey(record.publicKey),...bounds,id:record.id};}
function signature(kind,envelope,key){
  exact(envelope,['schema','payload','signature']);if(envelope.schema!=='apgi-g1r-'+kind+'-v1')fail('G1R_ENVELOPE_DOMAIN');
  const payload=canonical(envelope.payload),encoded=envelope.signature;
  if(typeof encoded!=='string'||encoded.length!==88||!/^[A-Za-z0-9+/]{86}==$/.test(encoded))fail('G1R_SIGNATURE');
  const bytes=Buffer.from(encoded,'base64');if(bytes.length!==64||bytes.toString('base64')!==encoded)fail('G1R_SIGNATURE');
  if(!crypto.verify(null,Buffer.concat([Buffer.from('APGI-G1R/v1/'+kind+'\0'),Buffer.from(payload)]),key.key,bytes))fail('G1R_SIGNATURE');return envelope.payload;
}
function signed(kind,envelope,key,now){const value=signature(kind,envelope,key),bounds=window(value,now);if(bounds.issued<key.issued||bounds.expires>key.expires)fail('G1R_SIGNER_VALIDITY');return {value,...bounds};}
function origin(value){
  let url;try{url=new URL(value);}catch{fail('G1R_PROVIDER_ORIGIN');}
  if(typeof value!=='string'||url.origin!==value||url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash||net.isIP(url.hostname)||url.hostname.length>253||!url.hostname.includes('.')||!url.hostname.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))||/(?:^|\.)(?:localhost|local|internal|lan|home)$/.test(url.hostname))fail('G1R_PROVIDER_ORIGIN');return value;
}
function validateManifest(manifest){
  validateJSON(manifest);exact(manifest,['schema','repository','repositoryId','ownerId','sourceSha','canaryPrNumber','rootPublicKey','rootFingerprint','registryPath','registrySha256','canonSha256','buildSha256','jobId','waveId','custodyRulesetId','additionalRulesets','providerOrigin','providerPath','ledgerId','stateStoreId','minimumSequence']);
  if(manifest.schema!=='apgi-g1r-manifest-v1'||manifest.repository!==REPOSITORY||manifest.repositoryId!==REPOSITORY_ID||manifest.ownerId!==OWNER_ID||!sha(manifest.sourceSha)||!positive(manifest.canaryPrNumber)||manifest.registryPath!==REGISTRY_PATH||![manifest.registrySha256,manifest.canonSha256,manifest.buildSha256,manifest.rootFingerprint].every(digest)||![manifest.jobId,manifest.waveId,manifest.ledgerId,manifest.stateStoreId].every(id)||!positive(manifest.minimumSequence)||!positive(manifest.custodyRulesetId)||manifest.custodyRulesetId===12682591||manifest.providerPath!=='/v1/g1r/current')fail('G1R_UNPROVISIONED_MANIFEST');
  if(publicKey(manifest.rootPublicKey).fingerprint!==manifest.rootFingerprint)fail('G1R_ROOT_FINGERPRINT');origin(manifest.providerOrigin);
  if(!Array.isArray(manifest.additionalRulesets)||manifest.additionalRulesets.length>4)fail('G1R_RULESET_MANIFEST');
  const ids=new Set([12682591,manifest.custodyRulesetId]);for(const item of manifest.additionalRulesets){exact(item,['id','payloadSha256']);if(!positive(item.id)||ids.has(item.id)||!digest(item.payloadSha256))fail('G1R_RULESET_MANIFEST');ids.add(item.id);}
  return manifest;
}
function validateSubject(subject,manifest){
  exact(subject,SUBJECT_KEYS);if(subject.repositoryId!==REPOSITORY_ID||subject.pr!==manifest.canaryPrNumber||!sha(subject.head)||subject.base!==manifest.sourceSha||subject.source!==manifest.sourceSha||subject.registrySha256!==manifest.registrySha256||subject.canonSha256!==manifest.canonSha256||subject.buildSha256!==manifest.buildSha256||subject.jobId!==manifest.jobId||subject.waveId!==manifest.waveId)fail('G1R_SUBJECT');return subject;
}
function bundleShape(bundle,manifest){
  validateJSON(bundle);exact(bundle,['schema','subject','runtimes','provenance','evidence','verdict','control']);if(bundle.schema!=='apgi-g1r-bundle-v1')fail('G1R_BUNDLE');validateSubject(bundle.subject,manifest);
  if(!Array.isArray(bundle.runtimes)||bundle.runtimes.length<2||bundle.runtimes.length>32||!Array.isArray(bundle.evidence)||bundle.evidence.length<1||bundle.evidence.length>32)fail('G1R_BUNDLE_BOUND');
  const paths=new Set();for(const entry of bundle.evidence){exact(entry,['path','sha256']);if(typeof entry.path!=='string'||entry.path.length>1000||!/^\.agent-admin\/(?:assurance|evidence)\//.test(entry.path)||entry.path.split('/').some(part=>!part||part==='.'||part==='..'||!/^[-A-Za-z0-9_.]+$/.test(part))||entry.path.endsWith('/g1r-bundle.json')||!digest(entry.sha256)||paths.has(entry.path))fail('G1R_EVIDENCE_PATH');paths.add(entry.path);}
  return bundle;
}
function registryFor(manifest,envelope,now){
  validateJSON(envelope);if(hash(envelope)!==manifest.registrySha256)fail('G1R_REGISTRY_DIGEST');
  const registry=signature('registry',envelope,publicKey(manifest.rootPublicKey));exact(registry,['repositoryId','ownerId','notBefore','expiresAt','providerKey','ownerControlKey','roles','providerOrigin','providerPath','ledgerId','stateStoreId']);window(registry,now,'notBefore');
  if(registry.repositoryId!==REPOSITORY_ID||registry.ownerId!==OWNER_ID||registry.providerOrigin!==manifest.providerOrigin||registry.providerPath!==manifest.providerPath||registry.ledgerId!==manifest.ledgerId||registry.stateStoreId!==manifest.stateStoreId||!Array.isArray(registry.roles)||registry.roles.length<2||registry.roles.length>6)fail('G1R_REGISTRY');
  const provider=keyRecord(registry.providerKey,now),control=keyRecord(registry.ownerControlKey,now),fingerprints=new Set([manifest.rootFingerprint]),identities=new Set(),custodies=new Set();
  function uniqueKey(key){if(fingerprints.has(key.fingerprint)||identities.has(key.id))fail('G1R_KEY_OVERLAP');fingerprints.add(key.fingerprint);identities.add(key.id);}
  uniqueKey(provider);uniqueKey(control);custodies.add(provider.id);custodies.add(control.id);
  const roles=new Map(),builders=['api-builder','schema-builder','ui-builder','qa-builder','integration-builder'];
  for(const role of registry.roles){exact(role,['agent','contractPath','contractSha256','key','custodyId']);if(![...builders,'independent-assurance-agent'].includes(role.agent)||role.contractPath!=='.github/agents/'+role.agent+'.md'||!digest(role.contractSha256)||!id(role.custodyId)||roles.has(role.agent)||custodies.has(role.custodyId))fail('G1R_ROLE');const key=keyRecord(role.key,now);uniqueKey(key);custodies.add(role.custodyId);roles.set(role.agent,{...role,validatedKey:key});}
  if(!roles.has('independent-assurance-agent')||[...roles.keys()].filter(agent=>builders.includes(agent)).length!==roles.size-1)fail('G1R_IAA_ROLE');
  return {registry,provider,control,roles,usedFingerprints:[...fingerprints]};
}
function verifyClosedEvidence(input){
  try{
    exact(input,['manifest','registryEnvelope','bundle','subject','nativeDigest','producerCommitShas','now']);
    const manifest=copy(validateManifest(input.manifest)),bundle=copy(bundleShape(input.bundle,manifest)),subject=copy(validateSubject(input.subject,manifest)),now=input.now;
    if(!isDeepStrictEqual(bundle.subject,subject)||!digest(input.nativeDigest)||!positive(now)||!Array.isArray(input.producerCommitShas)||input.producerCommitShas.length<1||input.producerCommitShas.length>250||input.producerCommitShas.some(item=>!sha(item))||new Set(input.producerCommitShas).size!==input.producerCommitShas.length)fail('G1R_OBSERVED_IDENTITY');
    const enrolled=registryFor(manifest,input.registryEnvelope,now),runtimeRows=[],seen={agent:new Set(),instanceId:new Set(),sessionId:new Set(),invocationId:new Set()};
    if(bundle.runtimes.length!==enrolled.roles.size)fail('G1R_RUNTIME_CLOSURE');
    for(const envelope of bundle.runtimes){
      const result=signed('runtime',envelope,enrolled.provider,now),runtime=result.value;exact(runtime,['subject','agent','instanceId','sessionId','invocationId','runId','attempt','signerFingerprint','custodyId','issuedAt','expiresAt']);
      const role=enrolled.roles.get(runtime.agent);if(!role||!isDeepStrictEqual(runtime.subject,subject)||!['agent','instanceId','sessionId','invocationId','custodyId'].every(field=>id(runtime[field]))||!positive(runtime.runId)||!positive(runtime.attempt)||runtime.signerFingerprint!==role.validatedKey.fingerprint||runtime.custodyId!==role.custodyId||result.issued<role.validatedKey.issued||result.expires>role.validatedKey.expires)fail('G1R_RUNTIME_IDENTITY');
      for(const field of Object.keys(seen)){if(seen[field].has(runtime[field]))fail('G1R_RUNTIME_OVERLAP');seen[field].add(runtime[field]);}
      runtimeRows.push({runtime,envelope,issued:result.issued});
    }
    const producers=runtimeRows.filter(row=>row.runtime.agent!=='independent-assurance-agent'),iaa=runtimeRows.find(row=>row.runtime.agent==='independent-assurance-agent');if(!iaa||!producers.length)fail('G1R_RUNTIME_CLOSURE');
    const provenanceResult=signed('provenance',bundle.provenance,enrolled.provider,now),provenance=provenanceResult.value;exact(provenance,['subject','closureId','producerRuntimeDigests','creatorId','commits','issuedAt','expiresAt']);
    if(!isDeepStrictEqual(provenance.subject,subject)||!id(provenance.closureId)||provenance.creatorId!==OWNER_ID||!isDeepStrictEqual(provenance.producerRuntimeDigests,producers.map(row=>hash(row.envelope)))||!Array.isArray(provenance.commits)||provenance.commits.length!==input.producerCommitShas.length||provenanceResult.issued<Math.max(...producers.map(row=>row.issued)))fail('G1R_PRODUCER_CLOSURE');
    const allowedSessions=new Set(producers.map(row=>row.runtime.sessionId)),coveredSessions=new Set();
    provenance.commits.forEach((commit,index)=>{exact(commit,['sha','authorId','committerId','sessionIds']);if(commit.sha!==input.producerCommitShas[index]||commit.authorId!==OWNER_ID||commit.committerId!==OWNER_ID||!Array.isArray(commit.sessionIds)||!commit.sessionIds.length||commit.sessionIds.length>32||new Set(commit.sessionIds).size!==commit.sessionIds.length||commit.sessionIds.some(session=>!allowedSessions.has(session)))fail('G1R_PRODUCER_COMMIT');for(const session of commit.sessionIds)coveredSessions.add(session);});
    if(coveredSessions.size!==allowedSessions.size)fail('G1R_PRODUCER_CLOSURE');
    const evidenceDigest=hash({subject:bundle.subject,runtimes:bundle.runtimes,provenance:bundle.provenance,evidence:bundle.evidence});
    const verdictResult=signed('verdict',bundle.verdict,enrolled.roles.get('independent-assurance-agent').validatedKey,now),verdict=verdictResult.value;exact(verdict,['subject','runtimeDigest','provenanceDigest','evidenceDigest','nativeDigest','verdictId','verdict','reasonDigest','issuedAt','expiresAt']);
    if(!isDeepStrictEqual(verdict.subject,subject)||verdict.runtimeDigest!==hash(iaa.envelope)||verdict.provenanceDigest!==hash(bundle.provenance)||verdict.evidenceDigest!==evidenceDigest||verdict.nativeDigest!==input.nativeDigest||!id(verdict.verdictId)||!digest(verdict.reasonDigest)||verdictResult.issued<Math.max(iaa.issued,provenanceResult.issued)||verdict.verdict!=='PASS')fail('G1R_IAA_VERDICT');
    const controlResult=signed('control',bundle.control,enrolled.control,now),control=controlResult.value;exact(control,['subject','purpose','configDigest','evidenceDigest','verdictDigest','provenanceDigest','nativeDigest','grantNonce','minimumSequence','issuedAt','expiresAt']);
    if(!isDeepStrictEqual(control.subject,subject)||control.purpose!=='closed-commissioning'||control.configDigest!==hash(manifest)||control.evidenceDigest!==evidenceDigest||control.verdictDigest!==hash(bundle.verdict)||control.provenanceDigest!==hash(bundle.provenance)||control.nativeDigest!==input.nativeDigest||!id(control.grantNonce)||!positive(control.minimumSequence)||control.minimumSequence<manifest.minimumSequence||controlResult.issued<verdictResult.issued)fail('G1R_OWNER_CONTROL');
    return {subject,evidenceDigest,verdictDigest:hash(bundle.verdict),controlDigest:hash(bundle.control),provenanceDigest:hash(bundle.provenance),nativeDigest:input.nativeDigest,minimumSequence:control.minimumSequence,controlIssued:controlResult.issued,registry:copy(enrolled.registry),usedFingerprints:enrolled.usedFingerprints,...closedOnlyOutcome()};
  }catch(error){if(error instanceof G1RError)throw error;fail();}
}
function verifyCheckpoint({envelope,manifest,result,nonce,now}){
  try{
    validateJSON(envelope);const provider=keyRecord(result.registry.providerKey,now),value=signature('checkpoint',envelope,provider);exact(value,['subjectDigest','controlDigest','inspectionNonce','ledgerId','stateStoreId','sequence','currentVerdictDigest','status','revokedFingerprints','issuedAt','expiresAt']);const bounds=window(value,now,'issuedAt',30000);
    if(bounds.issued<provider.issued||bounds.expires>provider.expires||bounds.issued<result.controlIssued||value.subjectDigest!==hash(result.subject)||value.controlDigest!==result.controlDigest||value.inspectionNonce!==nonce||!id(nonce)||value.ledgerId!==manifest.ledgerId||value.stateStoreId!==manifest.stateStoreId||!positive(value.sequence)||value.sequence<result.minimumSequence||value.currentVerdictDigest!==result.verdictDigest||value.status!=='PASS'||!Array.isArray(value.revokedFingerprints)||value.revokedFingerprints.length>32||value.revokedFingerprints.some(item=>!digest(item))||new Set(value.revokedFingerprints).size!==value.revokedFingerprints.length||value.revokedFingerprints.some(item=>result.usedFingerprints.includes(item)))fail('G1R_CURRENT_STATE');
    return {logical:{subjectDigest:value.subjectDigest,controlDigest:value.controlDigest,ledgerId:value.ledgerId,stateStoreId:value.stateStoreId,sequence:value.sequence,currentVerdictDigest:value.currentVerdictDigest,status:value.status,revokedFingerprints:[...value.revokedFingerprints].sort()},receipt:copy(envelope)};
  }catch(error){if(error instanceof G1RError)throw error;fail('G1R_CURRENT_STATE');}
}
function closedOnlyOutcome(){return {publication_authorized:false,release_eligible:false,merge_authorized:false,activation_authorized:false,live_authority:false,release_block:{code:'G1R_NATIVE_REJECTION_OUTAGE_UNPROVISIONED'}};}
module.exports={verifyClosedEvidence,verifyCheckpoint,validateManifest,validateSubject,bundleShape,registryFor,canonical,hash,copy,parseCanonical,exact,positive,sha,digest,id,origin,fail,G1RError,closedOnlyOutcome,REPOSITORY,REPOSITORY_ID,OWNER_ID,REGISTRY_PATH,BUILD_PATHS,MAX_BYTES};
