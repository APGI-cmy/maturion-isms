'use strict';
// Authenticated read-only control observations; no configuration or merge endpoint.
const crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const {latestReviews}=require('./formal-evidence.cjs');
const design=require('../../docs/security/activation/pr2090/enforcement-design.cjs');
const canonical=value=>value===null||typeof value!=='object'?JSON.stringify(value):Array.isArray(value)?'['+value.map(canonical).join(',')+']':'{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
const hash=value=>crypto.createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:canonical(value)).digest('hex');
const positive=value=>Number.isSafeInteger(value)&&value>0;
const sha=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const fail=message=>{throw new Error(message);};
function configDigest(config){const value=structuredClone(config);delete value.controlRecord;return hash(value);}
function validateConfig(config){
  if(config.repository!=='APGI-cmy/maturion-isms'||config.repositoryId!==1108482416||config.ownerId!==253484265||!sha(config.sourceSha)||!positive(config.iaaId)||config.iaaId===config.ownerId||!positive(config.appId)||!positive(config.installationId)||!positive(config.canaryPrNumber))fail('Unprovisioned G2 controls identity');
  const expected=design.preview({appId:config.appId,iaaId:config.iaaId,iaaLogin:config.iaaLogin});
  const payloads={baseline:expected.baseline_candidate,overlay:expected.authoritative_overlay,custodyHeld:expected.custody_held,custodyOwnerWindow:expected.custody_owner_window};
  if(!isDeepStrictEqual(config.nativeExpectedPayloads,payloads))fail('Native manifest differs from approved G2 template');
  const ids=config.rulesetIds;
  if(!ids||Object.keys(ids).sort().join(',')!=='baseline,custody,overlay'||ids.baseline!==12682591||Object.values(ids).some(id=>!positive(id))||new Set(Object.values(ids)).size!==3)fail('Unprovisioned native ruleset IDs');
  if(!isDeepStrictEqual(config.evidencePolicy?.iaa_user_ids,[config.iaaId]))fail('The single designated IAA must match the exact protected issuer policy');
  return expected;
}
function clock(api,provided){
  const now=provided===undefined?api.serverNow:provided;
  if(!Number.isFinite(now)||!Number.isFinite(api.serverNow)||Math.abs(now-api.serverNow)>30000||Math.abs(Date.now()-now)>300000)fail('Authenticated provider clock unavailable or stale');
  return now;
}
async function get(api,route,token){return (await api.request('GET',route,token)).value;}
function regularPath(value){
  if(typeof value!=='string'||value.length>1000||value.startsWith('/')||value.split('/').some(part=>!part||part==='.'||part==='..'||!/^[-A-Za-z0-9_.]+$/.test(part)))fail('Invalid immutable evidence path');
  return value.split('/');
}
async function readRegularBlob({api,config,token,commit,file,maximum=1048576}){
  if(!sha(commit)||!Number.isSafeInteger(maximum)||maximum<1||maximum>1048576)fail('Invalid immutable Git identity/bound');
  const parts=regularPath(file),prefix='/repos/'+config.repository;
  const object=await get(api,prefix+'/git/commits/'+commit,token);
  if(object.sha!==commit||!sha(object.tree?.sha))fail('Git commit identity mismatch');
  let treeSha=object.tree.sha;
  for(let index=0;index<parts.length;index++){
    const tree=await get(api,prefix+'/git/trees/'+treeSha,token);
    if(tree.sha!==treeSha||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>20000)fail('Incomplete immutable tree');
    const matches=tree.tree.filter(item=>typeof item.path==='string'&&item.path.toLowerCase()===parts[index].toLowerCase());
    if(matches.length!==1||matches[0].path!==parts[index]||!sha(matches[0].sha))fail('Missing or case-ambiguous evidence tree entry');
    const entry=matches[0];
    if(index<parts.length-1){if(entry.type!=='tree'||entry.mode!=='040000')fail('Nonregular evidence parent');treeSha=entry.sha;continue;}
    if(entry.type!=='blob'||!['100644','100755'].includes(entry.mode)||!Number.isSafeInteger(entry.size)||entry.size<1||entry.size>maximum)fail('Missing, symlink or oversized evidence blob');
    const blob=await get(api,prefix+'/git/blobs/'+entry.sha,token);
    if(blob.sha!==entry.sha||blob.encoding!=='base64'||blob.size!==entry.size||typeof blob.content!=='string'||blob.content.length>maximum*2)fail('Invalid Git blob response');
    const encoded=blob.content.replace(/\n/g,''),bytes=Buffer.from(encoded,'base64');
    if(bytes.length!==entry.size||bytes.toString('base64')!==encoded||crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex')!==entry.sha)fail('Git blob bytes fail identity check');
    return bytes;
  }
  fail('Missing evidence blob');
}
function json(bytes){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
function envelopeBody(text){if(typeof text!=='string'||Buffer.byteLength(text)>1048576)fail('Invalid control review envelope');return JSON.parse(text);}
async function verifyControls({api,config,token,now,expectedPurpose}){
  if(!['closed-commissioning','supervised-release'].includes(expectedPurpose))fail('An exact control grant purpose is required');
  validateConfig(config);const ref=config.controlRecord;
  if(!ref||!positive(ref.prNumber)||!positive(ref.reviewId)||!sha(ref.headSha)||ref.prNumber===config.canaryPrNumber||!/^\.agent-admin\/(?:assurance|evidence)\//.test(ref.evidencePath)||!/^[a-f0-9]{64}$/.test(ref.evidenceSha256))fail('Unprovisioned control grant record');
  const prefix='/repos/'+config.repository,route=prefix+'/pulls/'+ref.prNumber;
  const pr=await get(api,route,token);
  if(pr.number!==ref.prNumber||pr.state!=='open'||pr.head?.sha!==ref.headSha||pr.base?.sha!==config.sourceSha||pr.base?.repo?.id!==config.repositoryId||pr.base?.ref!=='main')fail('Current control PR identity changed');
  const reviews=await api.list(route+'/reviews',null,token),latest=latestReviews(reviews).find(review=>review.user.id===config.ownerId);
  const timestamp=clock(api,now);
  if(!latest||latest.id!==ref.reviewId||latest.state!=='APPROVED'||latest.commit_id!==ref.headSha)fail('No current authenticated owner control grant');
  const value=envelopeBody(latest.body),submitted=Date.parse(latest.submitted_at),expires=Date.parse(value.expires_at),digest=configDigest(config);
  if(value.schema!=='apgi-g2-controls-v1'||value.repository_id!==config.repositoryId||value.control_pr!==ref.prNumber||value.control_head!==ref.headSha||value.base_sha!==config.sourceSha||value.config_sha256!==digest||value.evidence_path!==ref.evidencePath||value.evidence_sha256!==ref.evidenceSha256||value.purpose!==expectedPurpose||!Number.isFinite(submitted)||!Number.isFinite(expires)||submitted>timestamp||timestamp-submitted>86400000||expires<=timestamp||expires>submitted+86400000)fail('Unbound, stale or overbroad control grant');
  const raw=await readRegularBlob({api,config,token,commit:ref.headSha,file:ref.evidencePath});
  if(hash(raw)!==ref.evidenceSha256)fail('Control evidence bytes differ');
  const evidence=json(raw),required=design.read().required_hosted_proofs;
  const requiredCases=value.purpose==='supervised-release'?required:[];
  if(evidence.schema!=='apgi-g2-control-evidence-v1'||evidence.phase!==value.purpose||evidence.config_sha256!==digest||evidence.source_sha!==config.sourceSha||!Array.isArray(evidence.cases)||evidence.cases.length!==requiredCases.length||!isDeepStrictEqual(evidence.cases.map(item=>item.id).sort(),[...requiredCases].sort()))fail('Hosted/control cases missing, duplicated or misrepresented across commissioning/release phases');
  const records=[...evidence.cases,evidence.credential_inventory];
  for(const record of records){
    if(!record||record.result!=='observed-pass'||!/^\.agent-admin\/(?:assurance|evidence)\//.test(record.artifact_path)||!/^[a-f0-9]{64}$/.test(record.artifact_sha256))fail('Observed artifact/credential isolation evidence absent');
    const bytes=await readRegularBlob({api,config,token,commit:ref.headSha,file:record.artifact_path});
    if(hash(bytes)!==record.artifact_sha256)fail('Hosted observation digest mismatch');
    const observation=json(bytes),at=Date.parse(observation.observed_at);
    let source;try{source=new URL(observation.source_url);}catch{fail('Hosted observation provenance absent');}
    if(observation.schema!=='apgi-g2-observation-v1'||observation.case_id!==(record.id||'credential-inventory')||observation.config_sha256!==digest||observation.source_sha!==config.sourceSha||!Number.isFinite(at)||at>submitted||submitted-at>86400000||source.protocol!=='https:'||source.username||source.password||!['github.com','api.github.com','dashboard.render.com','vercel.com'].includes(source.hostname))fail('Hosted observation is unbound, stale or lacks provider provenance');
  }
  const refreshed=await get(api,route,token),again=await api.list(route+'/reviews',null,token);
  if(refreshed.head?.sha!==ref.headSha||refreshed.base?.sha!==config.sourceSha||refreshed.state!=='open'||hash(reviews)!==hash(again)||clock(api)>=expires)fail('Control authority changed during verification');
  return {controlDigest:hash({digest,reviewId:latest.id,evidence:ref.evidenceSha256,purpose:value.purpose}),configDigest:digest,reviewId:latest.id,controlPrNumber:ref.prNumber,controlHeadSha:ref.headSha,evidenceSha256:ref.evidenceSha256,purpose:value.purpose,validUntil:new Date(expires).toISOString(),checkedAt:new Date(clock(api)).toISOString(),live_authority:false,attestation_kind:'authenticated-owner-attestation-of-hosted-records-not-provider-proof'};
}
function writablePayload(value,expected){return Object.fromEntries(Object.keys(expected).map(key=>[key,value[key]]));}
async function verifyNativeControls({api,config,token,custodyMode='held',phase}){
  const expected=validateConfig(config);if(phase)custodyMode=phase==='commissioning'?'held':phase==='release'?'owner-window':phase;
  if(!['held','owner-window'].includes(custodyMode))fail('Unknown native custody phase');
  const prefix='/repos/'+config.repository,repo=await get(api,prefix,token),main=await get(api,prefix+'/git/ref/heads/main',token);
  if(repo.id!==config.repositoryId||repo.full_name!==config.repository||repo.private!==false||repo.visibility!=='public'||repo.owner?.id!==config.ownerId||repo.owner.type!=='User'||repo.default_branch!=='main'||repo.allow_auto_merge!==false||main.object?.sha!==config.sourceSha||main.object?.type!=='commit')fail('Repository identity/base/auto-merge controls not installed');
  const all=await api.list(prefix+'/rulesets?includes_parents=true',null,token);
  const active=all.filter(item=>item.enforcement==='active'&&item.target==='branch');
  if(active.length!==3||!isDeepStrictEqual(active.map(item=>item.id).sort((a,b)=>a-b),Object.values(config.rulesetIds).sort((a,b)=>a-b)))fail('Effective branch ruleset inventory differs from reviewed manifest');
  const pairs=[['baseline',config.nativeExpectedPayloads.baseline],['overlay',config.nativeExpectedPayloads.overlay],['custody',custodyMode==='held'?config.nativeExpectedPayloads.custodyHeld:config.nativeExpectedPayloads.custodyOwnerWindow]];
  const payloads=[];
  for(const [name,payload] of pairs){
    const observed=await get(api,prefix+'/rulesets/'+config.rulesetIds[name],token);
    if(observed.id!==config.rulesetIds[name]||observed.source_type!=='Repository'||observed.source!==config.repository||!isDeepStrictEqual(writablePayload(observed,payload),payload))fail('Native ruleset bytes or source differ from reviewed payload');
    payloads.push(payload);
  }
  const effective=await get(api,prefix+'/rules/branches/main',token);
  if(!Array.isArray(effective)||effective.length>100)fail('Effective rules unavailable');
  const expectedRules=payloads.flatMap(payload=>payload.rules),observedRules=effective.map(rule=>{const copy=structuredClone(rule);for(const key of ['ruleset_id','ruleset_source','ruleset_source_type'])delete copy[key];return copy;});
  if(observedRules.some(rule=>!expectedRules.some(item=>isDeepStrictEqual(rule,item)))||expectedRules.some(rule=>!observedRules.some(item=>isDeepStrictEqual(rule,item))))fail('Effective native rules do not preserve every required protection');
  const collaborators=await api.list(prefix+'/collaborators?affiliation=all',null,token);
  if(collaborators.filter(user=>user.permissions?.admin===true).length!==1||!collaborators.some(user=>user.id===config.ownerId&&user.permissions?.admin===true))fail('Owner-only administrative account assumption failed');
  const iaa=collaborators.find(user=>user.id===config.iaaId);
  if(!iaa||iaa.login!==config.iaaLogin||iaa.permissions?.push!==true||iaa.permissions?.admin===true||iaa.type!=='User')fail('Designated IAA is not an eligible independent write collaborator');
  const codeowners=await readRegularBlob({api,config,token,commit:config.sourceSha,file:'.github/CODEOWNERS',maximum:4096});
  const expectedCodeowners=expected.codeowners_proposal.replace('# Exactly one independently appointed IAA; not an applied CODEOWNERS file.\n','# Exactly one independently appointed IAA.\n');
  if(codeowners.toString('utf8')!==expectedCodeowners)fail('CODEOWNERS bytes/coverage differ from reviewed single-owner policy');
  const errors=await get(api,prefix+'/codeowners/errors?ref='+config.sourceSha,token);
  if(!Array.isArray(errors.errors)||errors.errors.length)fail('Native CODEOWNERS validation failed');
  const policyBytes=await readRegularBlob({api,config,token,commit:config.sourceSha,file:'.github/formal-evidence-policy.json'});
  if(!isDeepStrictEqual(json(policyBytes),config.evidencePolicy))fail('Issuer policy differs from protected source');
  const canon=await readRegularBlob({api,config,token,commit:config.sourceSha,file:'governance/CANON_INVENTORY.json'});
  if(hash(canon)!==config.canonSha256)fail('Protected canonical epoch differs');
  const stamp=clock(api);
  return {nativeStateDigest:hash({repo:{id:repo.id,owner:repo.owner.id,visibility:repo.visibility,allow_auto_merge:repo.allow_auto_merge},main:main.object.sha,payloads,effective:observedRules,collaborators:collaborators.map(user=>({id:user.id,login:user.login,permissions:user.permissions})),codeowners:hash(codeowners),policy:hash(policyBytes),canon:hash(canon)}),repository:config.repository,mainSha:main.object.sha,iaaId:config.iaaId,iaaLogin:config.iaaLogin,codeownersSha256:hash(codeowners),rulesetIds:config.rulesetIds,custodyMode,checkedAt:new Date(stamp).toISOString(),live_authority:false};
}
module.exports={canonical,hash,configDigest,validateConfig,readRegularBlob,verifyControls,verifyNativeControls};
