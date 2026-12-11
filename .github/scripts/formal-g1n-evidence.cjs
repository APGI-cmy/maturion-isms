'use strict';
// Prospective G1-N signed data verification. Native truth is independently observed.
const crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const core=require('./formal-g1r-evidence.cjs');
const {WORKFLOWS,CONTEXTS}=require('./formal-publisher.cjs');
const B_CONTEXT='assurance/independent-verdict';
const BLOCKED_APPS=Object.freeze([15368,8329,14658,946600,1143301,1144995]);
const CODEQL_HASH='5261dbdebd1711aa5b82e86675fa2dd3523d2b2bf4c46b19a679885d9e2352c2';
const CODEQL_JOBS=Object.freeze(['Analyze (javascript-typescript)','Analyze (python)']);
const HOSTED_CASES=Object.freeze(['five-check-app-source-conjunction','same-head-pass-to-rejection','missing-b-and-wrong-source-denial','duplicate-owned-check-denial','partial-publication-recovery','cold-corrupt-state-denial','head-base-policy-epoch-advance','same-sha-cross-pr-denial','provider-revocation-and-replay','b-health-outage-before-window','outage-during-window-owner-close','held-custody-no-bypass','owner-pr-window-no-direct-push','codeql-analysis-alert-diagnostic-block','owner-credential-quarantine','protected-router-legacy-native','oidc-source-run-attempt-replay','conditional-head-owner-protocol','actual-check-update-ordering','health-origin-and-deadline','public-billing-codeql-preserved']);
const A_PERMISSIONS=Object.freeze({actions:'read',checks:'write',pull_requests:'read',contents:'read',issues:'read',metadata:'read'});
const B_PERMISSIONS=Object.freeze({checks:'write',contents:'read',pull_requests:'read',metadata:'read'});
const fail=(code='G1N_VERIFICATION_REFUSED')=>core.fail(code);
function stamp(value){if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value))fail('G1N_TIME');const result=Date.parse(value);if(!Number.isFinite(result)||new Date(result).toISOString()!==value)fail('G1N_TIME');return result;}
function clock(now){if(!core.positive(now))fail('G1N_CLOCK');return now;}
function bounds(value,now,maximum=86400000,start='issuedAt'){const issued=stamp(value[start]),expires=stamp(value.expiresAt);clock(now);if(issued>now||expires<=now||expires<=issued||expires-issued>maximum)fail('G1N_VALIDITY');return {issued,expires};}
function publicKey(encoded){
  if(typeof encoded!=='string'||encoded.length>512||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))fail('G1N_PUBLIC_KEY');const bytes=Buffer.from(encoded,'base64');if(bytes.toString('base64')!==encoded)fail('G1N_PUBLIC_KEY');
  let key;try{key=crypto.createPublicKey({key:bytes,format:'der',type:'spki'});}catch{fail('G1N_PUBLIC_KEY');}if(key.asymmetricKeyType!=='ed25519'||!key.export({format:'der',type:'spki'}).equals(bytes))fail('G1N_PUBLIC_KEY');return {key,fingerprint:core.hash(bytes)};
}
function verifyEnvelope(kind,envelope,key){
  core.exact(envelope,['schema','payload','signature']);if(envelope.schema!=='apgi-g1n-'+kind+'-v1'||typeof envelope.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(envelope.signature))fail('G1N_SIGNATURE');const bytes=Buffer.from(envelope.signature,'base64');if(bytes.length!==64||bytes.toString('base64')!==envelope.signature)fail('G1N_SIGNATURE');
  if(!crypto.verify(null,Buffer.concat([Buffer.from('APGI-G1N/v1/'+kind+'\0'),Buffer.from(core.canonical(envelope.payload))]),key.key,bytes))fail('G1N_SIGNATURE');return envelope.payload;
}
function validateConfig(value){
  core.canonical(value);core.exact(value,['schema','core','formalApp','assuranceApp','identityAudience','healthKey','healthOrigin','healthPath','rulesetIds','workflows','codeqlWorkflowId','codeqlWorkflowSha256','codeqlJobNames','selectorSha256']);
  if(value.schema!=='apgi-g1n-config-v1')fail('G1N_CONFIG');core.validateManifest(value.core);
  for(const field of ['formalApp','assuranceApp']){core.exact(value[field],['id','installationId']);if(!core.positive(value[field].id)||!core.positive(value[field].installationId)||BLOCKED_APPS.includes(value[field].id))fail('G1N_APP_IDENTITY');}
  if(value.formalApp.id===value.assuranceApp.id||value.formalApp.installationId===value.assuranceApp.installationId)fail('G1N_APP_OVERLAP');
  core.exact(value.rulesetIds,['baseline','overlay','custody']);if(value.rulesetIds.baseline!==12682591||Object.values(value.rulesetIds).some(id=>!core.positive(id))||new Set(Object.values(value.rulesetIds)).size!==3||value.core.custodyRulesetId!==value.rulesetIds.custody||value.core.additionalRulesets.length)fail('G1N_RULESET_IDS');
  core.exact(value.healthKey,['id','publicKey','notBefore','expiresAt','custodyId']);if(!core.id(value.healthKey.id)||!core.id(value.healthKey.custodyId)||stamp(value.healthKey.expiresAt)<=stamp(value.healthKey.notBefore))fail('G1N_HEALTH_KEY');publicKey(value.healthKey.publicKey);core.origin(value.healthOrigin);if(value.healthPath!=='/v1/g1n/health')fail('G1N_HEALTH_PATH');
  let audience;try{audience=new URL(value.identityAudience);}catch{fail('G1N_AUDIENCE');}core.origin(audience.origin);if(audience.href!==value.identityAudience||audience.username||audience.password||audience.port||audience.search||audience.hash||audience.pathname!=='/github/identity')fail('G1N_AUDIENCE');
  if(!Array.isArray(value.workflows)||value.workflows.length!==WORKFLOWS.length)fail('G1N_WORKFLOWS');value.workflows.forEach((workflow,index)=>{core.exact(workflow,['id','path','name','requiredJobs','optionalJobs','sha256']);const {id,sha256,...shape}=workflow;if(!core.positive(id)||!core.digest(sha256)||!isDeepStrictEqual(shape,WORKFLOWS[index]))fail('G1N_WORKFLOW_POLICY');});
  if(new Set(value.workflows.map(row=>row.id)).size!==WORKFLOWS.length||!core.positive(value.codeqlWorkflowId)||value.workflows.some(row=>row.id===value.codeqlWorkflowId)||value.codeqlWorkflowSha256!==CODEQL_HASH||!isDeepStrictEqual(value.codeqlJobNames,CODEQL_JOBS)||!core.digest(value.selectorSha256))fail('G1N_SOURCE_POLICY');return core.copy(value);
}
function reference(value){core.exact(value,['commit','path','sha256']);if(!core.sha(value.commit)||!core.digest(value.sha256)||typeof value.path!=='string'||value.path.length>1000||!/^\.agent-admin\/(?:assurance|evidence)\//.test(value.path)||value.path.split('/').some(part=>!part||part==='.'||part==='..'||!/^[-A-Za-z0-9_.]+$/.test(part)))fail('G1N_IMMUTABLE_REFERENCE');return value;}
function references(values,self){if(!Array.isArray(values)||values.length<1||values.length>32)fail('G1N_EVIDENCE_REFERENCES');const seen=new Set();for(const value of values){reference(value);const key=value.commit+':'+value.path;if(seen.has(key)||self&&self.commit===value.commit)fail('G1N_CIRCULAR_REFERENCE');seen.add(key);}}
function knownString(value){return typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&![...value].some(char=>char.charCodeAt(0)<32||char.charCodeAt(0)===127)&&!/(?:^|[ _:-])(unknown|unverified|unresolved|pending|tbd|unspecified)(?:$|[ _:-])/i.test(value);}
function knownArray(values){return Array.isArray(values)&&values.length>0&&values.length<=128&&new Set(values).size===values.length&&values.every(knownString);}
function inventoryRecord(bytes,ref,now){
  reference(ref);if(!Buffer.isBuffer(bytes)||core.hash(bytes)!==ref.sha256)fail('G1N_INVENTORY_DIGEST');const value=core.parseCanonical(bytes);core.exact(value,['schema','repositoryId','ownerId','observedAt','expiresAt','identities','automation','unknowns','sourceDigest']);
  if(value.schema!=='apgi-g1n-inventory-v1'||value.repositoryId!==core.REPOSITORY_ID||value.ownerId!==core.OWNER_ID||!Array.isArray(value.identities)||!value.identities.length||value.identities.length>128||!Array.isArray(value.automation)||value.automation.length>128||!Array.isArray(value.unknowns)||value.unknowns.length||!core.digest(value.sourceDigest)||value.sourceDigest!==core.hash({identities:value.identities,automation:value.automation,unknowns:value.unknowns}))fail('G1N_INVENTORY_INCOMPLETE');bounds(value,now,86400000,'observedAt');
  const rows=new Map(),kinds=['owner','app','pat','oauth','actions','environment','agent-secret','host'];
  for(const row of value.identities){core.exact(row,['id','kind','issuer','scope','consumers','custody','state','evidence']);if(!core.id(row.id)||rows.has(row.id)||!kinds.includes(row.kind)||!knownString(row.issuer)||!knownString(row.custody)||!knownArray(row.scope)||!knownArray(row.consumers)||!['isolated','quarantined','not-applicable'].includes(row.state))fail('G1N_INVENTORY_IDENTITY');references(row.evidence,ref);rows.set(row.id,row);}
  const owners=[...rows.values()].filter(row=>row.kind==='owner');if(owners.length!==1||owners[0].issuer!=='APGI-cmy'||owners[0].state!=='isolated')fail('G1N_OWNER_INVENTORY');
  const seen=new Set();for(const row of value.automation){core.exact(row,['id','credentialId','operation','state','evidence']);if(!core.id(row.id)||seen.has(row.id)||!rows.has(row.credentialId)||!['merge','admin','write','read'].includes(row.operation)||!['quarantined','not-applicable','active'].includes(row.state)||row.state==='active'&&['merge','admin'].includes(row.operation))fail('G1N_UNATTENDED_AUTOMATION');references(row.evidence,ref);seen.add(row.id);}
  return value;
}
function hostedRecord(bytes,ref,config,subject,now){
  reference(ref);if(!Buffer.isBuffer(bytes)||core.hash(bytes)!==ref.sha256)fail('G1N_HOSTED_DIGEST');const value=core.parseCanonical(bytes);core.exact(value,['schema','repositoryId','sourceSha','configDigest','apps','cases']);core.exact(value.apps,['formalApp','assuranceApp']);
  if(value.schema!=='apgi-g1n-hosted-v1'||value.repositoryId!==core.REPOSITORY_ID||value.sourceSha!==config.core.sourceSha||value.configDigest!==core.hash(config)||!isDeepStrictEqual(value.apps,{formalApp:config.formalApp,assuranceApp:config.assuranceApp})||!Array.isArray(value.cases)||value.cases.length!==HOSTED_CASES.length)fail('G1N_HOSTED_RECORD');
  const ids=new Set();for(const row of value.cases){core.exact(row,['id','subjectDigest','observedAt','evidence']);if(!HOSTED_CASES.includes(row.id)||ids.has(row.id)||row.subjectDigest!==core.hash(subject)||stamp(row.observedAt)>now)fail('G1N_HOSTED_CASE');references(row.evidence,ref);ids.add(row.id);}return value;
}
function verifyPacket(input){
  try{
    core.exact(input,['config','bundleBytes','controlBytes','registryEnvelope','subject','nativeDigest','commitShas','inventoryBytes','hostedProofBytes','now','admittedAt']);
    const config=validateConfig(input.config),bundle=core.parseCanonical(input.bundleBytes),control=core.parseCanonical(input.controlBytes),subject=core.copy(input.subject),now=clock(input.now);core.validateSubject(subject,config.core);
    const admittedAt=input.admittedAt;if(admittedAt!==null&&(!core.positive(admittedAt)||admittedAt>now))fail('G1N_ADMISSION_TIME');
    // Keep all-false G1-R outcome intact; only its signed transcript DATA is reused.
    const semantic=core.verifyClosedEvidence({manifest:config.core,registryEnvelope:input.registryEnvelope,bundle,subject,nativeDigest:input.nativeDigest,producerCommitShas:input.commitShas,now:admittedAt===null?now:admittedAt});
    const enrolled=core.registryFor(config.core,input.registryEnvelope,now),health=publicKey(config.healthKey.publicKey);bounds(config.healthKey,now,Number.MAX_SAFE_INTEGER,'notBefore');
    if(enrolled.usedFingerprints.includes(health.fingerprint)||[enrolled.provider.id,enrolled.control.id,...[...enrolled.roles.values()].flatMap(row=>[row.key.id,row.custodyId])].includes(config.healthKey.custodyId)||[enrolled.provider.id,enrolled.control.id,...[...enrolled.roles.values()].flatMap(row=>[row.key.id,row.custodyId])].includes(config.healthKey.id))fail('G1N_HEALTH_CUSTODY_OVERLAP');
    const grant=verifyEnvelope('control',control,enrolled.control);core.exact(grant,['subject','purpose','configDigest','bundleDigest','nativePlanDigest','inventoryRef','hostedProofRef','grantId','issuedAt','expiresAt']);
    if(!['closed-commissioning','prepare-owner-window','supervised-release'].includes(grant.purpose)||!isDeepStrictEqual(grant.subject,subject)||grant.configDigest!==core.hash(config)||grant.bundleDigest!==core.hash(bundle)||!core.id(grant.grantId)||grant.nativePlanDigest!==core.hash(require('./formal-g1n-controls.cjs').nativePlan(config)))fail('G1N_OWNER_BINDING');
    const validity=bounds(grant,now,grant.purpose==='closed-commissioning'?86400000:60000);if(validity.issued<enrolled.control.issued||validity.expires>enrolled.control.expires)fail('G1N_OWNER_KEY_VALIDITY');
    const inventory=inventoryRecord(input.inventoryBytes,grant.inventoryRef,now);let hosted=null;
    if(grant.purpose==='closed-commissioning'){if(grant.hostedProofRef!==null||input.hostedProofBytes!==null)fail('G1N_PREMATURE_HOSTED_PROOF');}
    else{if(grant.hostedProofRef===null||input.hostedProofBytes===null)fail('G1N_HOSTED_REQUIRED');hosted=hostedRecord(input.hostedProofBytes,grant.hostedProofRef,config,subject,now);}
    const currentExpiresAt=Math.min(stamp(inventory.expiresAt),stamp(enrolled.registry.expiresAt),enrolled.provider.expires,enrolled.control.expires,...[...enrolled.roles.values()].map(role=>role.validatedKey.expires),stamp(config.healthKey.expiresAt),validity.expires);
    return {subject,semantic,configDigest:core.hash(config),bundleDigest:core.hash(bundle),nativeDigest:input.nativeDigest,nativePlanDigest:grant.nativePlanDigest,inventoryDigest:core.hash(input.inventoryBytes),inventory,hostedProof:hosted,control:core.copy(control),controlDigest:core.hash(control),purpose:grant.purpose,grantId:grant.grantId,issuedAt:validity.issued,expiresAt:validity.expires,currentExpiresAt,registry:core.copy(enrolled.registry),registryEnvelope:core.copy(input.registryEnvelope),usedFingerprints:[...enrolled.usedFingerprints,health.fingerprint],admittedAt:admittedAt===null?now:admittedAt,merge_authorized:false,activation_authorized:false,live_authority:false};
  }catch(error){if(typeof error?.code==='string'&&/^G1[NR]_/.test(error.code))throw error;fail();}
}
module.exports={verifyPacket,validateConfig,verifyEnvelope,publicKey,stamp,bounds,clock,reference,references,inventoryRecord,hostedRecord,knownString,knownArray,fail,core,CONTEXTS,B_CONTEXT,BLOCKED_APPS,CODEQL_HASH,CODEQL_JOBS,HOSTED_CASES,A_PERMISSIONS,B_PERMISSIONS};
