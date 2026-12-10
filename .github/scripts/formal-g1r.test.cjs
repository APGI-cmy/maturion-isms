'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {makeFixture,canonical,hash,fingerprint,gitBlob,OWNER_ID,HEAD,SOURCE,REGISTRY_PATH}=require('./formal-g1r-fixture.cjs');
function verify(f,changes={}){const {verifyClosedEvidence}=require('./formal-g1r-evidence.cjs');assert.equal(typeof verifyClosedEvidence,'function');return verifyClosedEvidence({...f.pureArgs(),...changes});}
async function inspect(f,changes={}){const {inspectClosed}=require('./formal-g1r-closed.cjs');assert.equal(typeof inspectClosed,'function');return inspectClosed({...f.inspectArgs(),...changes});}
function typed(error){return typeof error?.code==='string'&&error.code.startsWith('G1R_');}
function rejectsPure(edits,changes){const f=makeFixture(edits);assert.throws(()=>verify(f,changes),typed);}
async function rejectsInspect(edits,changes){const f=makeFixture(edits);await assert.rejects(()=>inspect(f,changes),typed);return f;}
function noAuthority(result){for(const field of ['publication_authorized','release_eligible','merge_authorized','activation_authorized','live_authority'])assert.equal(result[field],false,field);assert.match(JSON.stringify(result),/G1R_NATIVE_REJECTION_OUTAGE_UNPROVISIONED/);}

test('fixture independently signs actual Ed25519 domain-separated bytes and constructs Git blobs',()=>{
  const f=makeFixture(),env=f.bundle.verdict,key=crypto.createPublicKey({key:Buffer.from(f.publicKeys.iaa,'base64'),format:'der',type:'spki'});
  assert.equal(crypto.verify(null,Buffer.concat([Buffer.from('APGI-G1R/v1/verdict\0'),Buffer.from(canonical(env.payload))]),key,Buffer.from(env.signature,'base64')),true);
  assert.equal(crypto.verify(null,Buffer.concat([Buffer.from('APGI-G1R/v1/control\0'),Buffer.from(canonical(env.payload))]),key,Buffer.from(env.signature,'base64')),false);
  for(const blob of f.blobs.values())assert.equal(gitBlob(Buffer.from(blob.content,'base64')),blob.sha);
});

test('valid detached transcript verifies evidence and exact prior-layer digests',()=>{
  const f=makeFixture(),result=verify(f);
  assert.equal(result.evidenceDigest,f.bundle.verdict.payload.evidenceDigest);
  assert.equal(result.verdictDigest,hash(f.bundle.verdict));
  assert.equal(result.controlDigest,hash(f.bundle.control));
  assert.equal(result.nativeDigest,f.nativeDigest);
});

const pureCases=[
  ['manifest unknown authority flag', {manifest:m=>{m.release=true;}}],
  ['manifest wrong owner account', {manifest:m=>{m.ownerId=247353184;}}],
  ['manifest wrong repository', {manifest:m=>{m.repositoryId=1;}}],
  ['manifest unsupported schema', {manifest:m=>{m.schema='apgi-g1r-manifest-v2';}}],
  ['manifest unsafe PR number', {manifest:m=>{m.canaryPrNumber=Number.MAX_SAFE_INTEGER+1;}}],
  ['unmatched external root fingerprint', {manifest:m=>{m.rootFingerprint='0'.repeat(64);}}],
  ['malformed external root DER', {manifest:m=>{m.rootPublicKey='AA==';m.rootFingerprint=hash(Buffer.from('AA==','base64'));}}],
  ['registry unknown field', {registry:r=>{r.approved=true;}}],
  ['registry wrong owner', {registry:r=>{r.ownerId=247353184;}}],
  ['registry expired', {registry:r=>{r.expiresAt=new Date(Date.now()-120000).toISOString();}}],
  ['registry future validity', {registry:r=>{r.notBefore=new Date(Date.now()+60000).toISOString();}}],
  ['registry unknown producer role', {registry:r=>{r.roles[0].agent='invented-builder';}}],
  ['registry role contract substitution', {registry:r=>{r.roles[0].contractPath='.github/agents/independent-assurance-agent.md';}}],
  ['registry role key malformed DER', {registry:r=>{r.roles[0].key.publicKey='AA==';}}],
  ['reviewer and producer share signing key', {registry:r=>{r.roles[1].key.publicKey=r.roles[0].key.publicKey;}}],
  ['reviewer and producer share custody', {registry:r=>{r.roles[1].custodyId=r.roles[0].custodyId;}}],
  ['provider and owner control share key', {registry:r=>{r.ownerControlKey.publicKey=r.providerKey.publicKey;}}],
  ['reviewer and producer share instance', {runtimes:r=>{r[1].instanceId=r[0].instanceId;}}],
  ['reviewer and producer share session', {runtimes:r=>{r[1].sessionId=r[0].sessionId;}}],
  ['reviewer and producer share invocation', {runtimes:r=>{r[1].invocationId=r[0].invocationId;}}],
  ['runtime supplies undeclared custody', {runtimes:r=>{r[1].custodyId='producer-custody';}}],
  ['runtime signer fingerprint substituted', {runtimes:r=>{r[1].signerFingerprint='0'.repeat(64);}}],
  ['runtime wrong same-SHA PR', {runtimes:r=>{r[1].subject.pr++;}}],
  ['runtime wrong base epoch', {runtimes:r=>{r[1].subject.base='c'.repeat(40);}}],
  ['runtime unsafe attempt', {runtimes:r=>{r[1].attempt=0;}}],
  ['runtime unknown flag cannot attest isolation', {runtimes:r=>{r[1].isolated=true;}}],
  ['runtime future issuance', {runtimes:r=>{r[1].issuedAt=new Date(Date.now()+120000).toISOString();}}],
  ['runtime stale expiry', {runtimes:r=>{r[1].expiresAt=new Date(Date.now()-120000).toISOString();}}],
  ['runtime overlong lifetime', {runtimes:r=>{r[1].expiresAt=new Date(Date.now()+90000000).toISOString();}}],
  ['runtime noncanonical time', {runtimes:r=>{r[1].issuedAt=r[1].issuedAt.replace('.000Z','Z');}}],
  ['provenance omits producer runtime', {provenance:p=>{p.producerRuntimeDigests=[];}}],
  ['provenance commit closure empty', {provenance:p=>{p.commits=[];}}],
  ['provenance unknown creator', {provenance:p=>{p.creatorId=null;}}],
  ['provenance unknown author', {provenance:p=>{p.commits[0].authorId=null;}}],
  ['provenance non-owner committer', {provenance:p=>{p.commits[0].committerId=247353184;}}],
  ['provenance unobserved commit', {provenance:p=>{p.commits[0].sha='c'.repeat(40);}}],
  ['provenance unaccounted producer session', {provenance:p=>{p.commits[0].sessionIds=['unknown-session'];}}],
  ['provenance duplicate commit', {provenance:p=>{p.commits.push(structuredClone(p.commits[0]));}}],
  ['valid independent REJECTION', {verdict:v=>{v.verdict='REJECTION';}}],
  ['IAA verdict wrong native state', {verdict:v=>{v.nativeDigest='0'.repeat(64);}}],
  ['IAA verdict wrong evidence digest', {verdict:v=>{v.evidenceDigest='0'.repeat(64);}}],
  ['IAA verdict wrong runtime digest', {verdict:v=>{v.runtimeDigest='0'.repeat(64);}}],
  ['IAA verdict wrong producer closure', {verdict:v=>{v.provenanceDigest='0'.repeat(64);}}],
  ['owner grant requests release purpose', {control:c=>{c.purpose='supervised-release';}}],
  ['owner grant changes full manifest digest', {control:c=>{c.configDigest='0'.repeat(64);}}],
  ['owner grant changes evidence digest', {control:c=>{c.evidenceDigest='0'.repeat(64);}}],
  ['owner grant changes IAA verdict', {control:c=>{c.verdictDigest='0'.repeat(64);}}],
  ['owner grant changes native state', {control:c=>{c.nativeDigest='0'.repeat(64);}}],
  ['owner grant nonce missing', {control:c=>{c.grantNonce='';}}],
  ['owner grant sequence below manifest floor', {control:c=>{c.minimumSequence=9;}}],
  ['owner grant expired', {control:c=>{c.expiresAt=new Date(Date.now()-120000).toISOString();}}],
  ['bundle contains own trust root', {bundle:b=>{b.rootPublicKey='attacker';}}],
  ['bundle removes runtime identity', {bundle:b=>{b.runtimes.pop();}}],
  ['bundle unsigned isolation flag', {bundle:b=>{b.isolated=true;}}]
];
for(const [name,edits]of pureCases)test('pure refuses '+name,()=>rejectsPure(edits));

test('pure refuses self-selected root even with accompanying fingerprint',()=>{
  const f=makeFixture();f.manifest.rootPublicKey=f.publicKeys.provider;f.manifest.rootFingerprint=fingerprint(f.publicKeys.provider);assert.throws(()=>verify(f),typed);
});
test('pure refuses cross-domain owner signature as IAA verdict',()=>{
  const f=makeFixture();f.bundle.verdict=f.sign('control',f.bundle.verdict.payload,f.publicKeys.iaa);f.bundle.verdict.schema='apgi-g1r-verdict-v1';assert.throws(()=>verify(f),typed);
});
test('pure refuses signature corruption and noncanonical base64',()=>{
  const f=makeFixture();f.bundle.verdict.signature=' '+f.bundle.verdict.signature;assert.throws(()=>verify(f),typed);
});
test('pure refuses a supplied current subject that differs from bundle',()=>{
  const f=makeFixture();assert.throws(()=>verify(f,{subject:{...f.subject,head:'c'.repeat(40)}}),typed);
});
test('pure refuses incomplete actual commit enumeration',()=>{
  const f=makeFixture();assert.throws(()=>verify(f,{producerCommitShas:[]}),typed);
});
test('pure refuses prototype-bearing trusted object and unsafe clock',()=>{
  const f=makeFixture();assert.throws(()=>verify(f,{manifest:Object.assign(Object.create({release:true}),f.manifest)}),typed);assert.throws(()=>verify(f,{now:Infinity}),typed);
});

test('default inspection validates real signature/Git/native/checkpoint wire and never grants authority',async()=>{
  const f=makeFixture(),result=await inspect(f);noAuthority(result);
  assert.equal(result.nativeDigest,f.nativeDigest);assert.equal(result.evidenceDigest,f.bundle.verdict.payload.evidenceDigest);
  assert.equal(f.checkpointEnvelopes.length,2);assert.notEqual(f.checkpointEnvelopes[0].payload.inspectionNonce,f.checkpointEnvelopes[1].payload.inspectionNonce);
  assert.ok(f.requests.some(r=>r.url.includes('/git/blobs/')));assert.ok(f.requests.filter(r=>new URL(r.url).pathname==='/repos/APGI-cmy/maturion-isms').length>=2);
  for(const request of f.requests){assert.equal(request.method,'GET');if(new URL(request.url).origin===f.manifest.providerOrigin)assert.equal(Object.keys(request.headers).some(k=>k.toLowerCase()==='authorization'),false);}
});

const checkpointCases=[
  ['freshly signed REJECTION', p=>{p.status='REJECTION';}],
  ['freshly signed REVOKED', p=>{p.status='REVOKED';}],
  ['old captured inspection nonce', p=>{p.inspectionNonce='captured-other-inspection';}],
  ['wrong candidate subject', p=>{p.subjectDigest='0'.repeat(64);}],
  ['wrong exact owner control', p=>{p.controlDigest='0'.repeat(64);}],
  ['unrelated current verdict', p=>{p.currentVerdictDigest='0'.repeat(64);}],
  ['wrong durable ledger', p=>{p.ledgerId='another-ledger';}],
  ['wrong durable state store', p=>{p.stateStoreId='another-store';}],
  ['sequence below protected floor', p=>{p.sequence=9;}],
  ['second snapshot newer rejection', (p,i)=>{if(i===1)p.status='REJECTION';}],
  ['second snapshot sequence changed', (p,i)=>{if(i===1)p.sequence++;}],
  ['future checkpoint', p=>{p.issuedAt=new Date(Date.now()+120000).toISOString();}],
  ['stale checkpoint', p=>{p.expiresAt=new Date(Date.now()-120000).toISOString();}],
  ['overlong checkpoint lifetime', p=>{p.expiresAt=new Date(Date.now()+120000).toISOString();}],
  ['checkpoint extra approved flag', p=>{p.approved=true;}]
];
for(const [name,checkpoint]of checkpointCases)test('inspection refuses '+name,async()=>rejectsInspect({checkpoint}));
test('inspection refuses revocation of the independently enrolled IAA key',async()=>{
  let iaa;const f=makeFixture({registry:r=>{iaa=fingerprint(r.roles[1].key.publicKey);},checkpoint:p=>{p.revokedFingerprints=[iaa];}});await assert.rejects(()=>inspect(f),typed);
});
test('inspection refuses replay of a genuinely signed first checkpoint on the second nonce',async()=>{
  await rejectsInspect({providerResponse:({envelope,index,response,checkpointEnvelopes})=>response(index===0?envelope:checkpointEnvelopes[0])});
});
test('inspection refuses provider outage without accepting old PASS',async()=>{
  await rejectsInspect({providerResponse:({index,response,envelope})=>index===0?response(envelope):response({unavailable:true},503)});
});
test('inspection refuses provider HTTP redirect without token forwarding',async()=>{
  await rejectsInspect({providerResponse:({response})=>response({},302,{location:'https://unapproved.example/steal'})});
});

const nativeCases=[
  ['repo becomes private', n=>{n.repo.private=true;n.repo.visibility='private';}],
  ['auto-merge enabled', n=>{n.repo.allow_auto_merge=true;}],
  ['wrong repo owner', n=>{n.repo.owner.id=247353184;}],
  ['main epoch changes', n=>{n.main.object.sha='c'.repeat(40);}],
  ['head changes', n=>{n.pr.head.sha='c'.repeat(40);}],
  ['PR is closed', n=>{n.pr.state='closed';}],
  ['PR auto-merge intent appears', n=>{n.pr.auto_merge={enabled_by:{id:OWNER_ID}};}],
  ['unknown actual author', n=>{n.commits[0].author=null;}],
  ['unknown actual committer', n=>{n.commits[0].committer=null;}],
  ['commit count incomplete', n=>{n.pr.commits=2;}],
  ['custody bypass actor introduced', n=>{n.rulesets[1].bypass_actors=[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'pull_request'}];}],
  ['custody update hold removed', n=>{n.rulesets[1].rules=n.rulesets[1].rules.filter(r=>r.type!=='update');}],
  ['baseline CodeQL threshold changes', n=>{n.rulesets[0].rules.find(r=>r.type==='code_scanning').parameters.code_scanning_tools[0].security_alerts_threshold='critical';}],
  ['unknown effective rule', n=>{n.effective.push({type:'creation',ruleset_id:999,ruleset_source:'unknown',ruleset_source_type:'Repository'});}],
  ['unknown effective ruleset', n=>{n.rulesets.push({...structuredClone(n.rulesets[1]),id:999});}]
];
for(const [name,change]of nativeCases)test('inspection refuses '+name,async()=>rejectsInspect({snapshot:(n,count)=>{if(count===2)change(n);}}));

test('inspection refuses source registry digest substitution through real immutable reader',async()=>{
  const f=makeFixture();f.files.set(SOURCE+':'+REGISTRY_PATH,Buffer.from('{}'));f.buildGit();await assert.rejects(()=>inspect(f),typed);
});
test('inspection refuses a symlink-mode protected Git registry',async()=>{
  const f=makeFixture();for(const tree of f.trees.values())for(const entry of tree.tree)if(entry.path==='g1r-role-registry.json')entry.mode='120000';await assert.rejects(()=>inspect(f),typed);
});
test('inspection refuses altered immutable supporting evidence bytes',async()=>{
  const f=makeFixture();f.files.set(HEAD+':'+f.bundle.evidence[0].path,Buffer.from('altered reason evidence\n'));f.buildGit();await assert.rejects(()=>inspect(f),typed);
});
test('inspection refuses unknown extra bundle keys before HTTP',async()=>{
  const f=makeFixture();const value=JSON.parse(canonical(f.bundle));value.publisher=true;await assert.rejects(()=>inspect(f,{bundleBytes:Buffer.from(canonical(value))}),typed);assert.equal(f.requests.length,0);
});
test('inspection refuses duplicate-key canonical bundle ambiguity before HTTP',async()=>{
  const f=makeFixture(),body=canonical(f.bundle);const duplicate='{"schema":"attacker",'+body.slice(1);await assert.rejects(()=>inspect(f,{bundleBytes:Buffer.from(duplicate)}),typed);assert.equal(f.requests.length,0);
});
test('inspection refuses invalid UTF-8 and oversized detached bytes before HTTP',async()=>{
  const f=makeFixture();await assert.rejects(()=>inspect(f,{bundleBytes:Buffer.from([0xff,0xfe])}),typed);await assert.rejects(()=>inspect(f,{bundleBytes:Buffer.alloc(1048577,32)}),typed);assert.equal(f.requests.length,0);
});
test('inspection snapshots trusted manifest and detached bytes before asynchronous caller mutation',async()=>{
  let f,changed=false;f=makeFixture({onFetch:()=>{if(!changed){changed=true;f.manifest.sourceSha='c'.repeat(40);f.manifest.rootFingerprint='0'.repeat(64);f.bundle.subject.head='d'.repeat(40);}}});
  const args=f.inspectArgs(),result=await inspect(f,args);noAuthority(result);assert.equal(result.subject.head,HEAD);assert.equal(result.subject.source,SOURCE);
});
for(const origin of ['http://attest.apgi.example','https://127.0.0.1','https://localhost','https://user:pass@attest.apgi.example','https://attest.apgi.example:8443','https://attest.apgi.example/path','https://attest.apgi.example?redirect=elsewhere'])test('inspection refuses non-enrolled origin form '+origin,async()=>{
  const f=await rejectsInspect({registry:r=>{r.providerOrigin=origin;}});assert.equal(f.requests.length,0);
});
test('inspection refuses missing read credential with no fallback to an owner token',async()=>{
  const f=makeFixture();await assert.rejects(()=>inspect(f,{token:undefined}),typed);assert.equal(f.requests.length,0);
});
test('inspection refuses a partial GitHub error rather than interpreting it as held custody',async()=>{
  await rejectsInspect({githubResponse:({url,value,response})=>url.pathname.endsWith('/rules/branches/main')?response({message:'denied'},403):response(value)});
});

test('CLI exposes no release or publication switches and never prints credential values',()=>{
  const script=path.join(__dirname,'formal-g1r-closed.cjs'),canary='not-a-live-token-DO-NOT-PRINT-012345';
  for(const args of [['--release'],['--publish'],['--enforce'],['--manifest-file','missing','--bundle-file','missing','--mode','release']]){
    const result=spawnSync(process.execPath,[script,...args],{encoding:'utf8',env:{...process.env,G1R_READ_TOKEN:canary,MATURION_BOT_TOKEN:canary}});
    assert.equal(result.status,1);assert.match(result.stderr,/G1R_/);assert.equal((result.stdout+result.stderr).includes(canary),false);
  }
});
test('CLI refuses unprovisioned manifest outside source without network or authority',()=>{
  const base='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1r-qa-20261210';fs.mkdirSync(base,{recursive:true});
  const directory=fs.mkdtempSync(path.join(base,'unprovisioned-')),manifest=path.join(directory,'manifest.json'),bundle=path.join(directory,'bundle.json');
  fs.writeFileSync(manifest,canonical({schema:'apgi-g1r-manifest-v1',rootPublicKey:null}));fs.writeFileSync(bundle,canonical({schema:'apgi-g1r-bundle-v1'}));
  const result=spawnSync(process.execPath,[path.join(__dirname,'formal-g1r-closed.cjs'),'--manifest-file',manifest,'--bundle-file',bundle],{encoding:'utf8',env:{...process.env,G1R_READ_TOKEN:'not-live'}});
  assert.equal(result.status,1);assert.match(result.stderr,/G1R_/);assert.equal(result.stdout.includes('release_eligible":true'),false);
});
