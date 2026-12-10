'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {makeFixture,expectedPlan,hash,canonical,CONTEXTS,B_CONTEXT,HOSTED_CASES}=require('./formal-g1n-fixture.cjs');
function packet(f,changes={}){return require('./formal-g1n-evidence.cjs').verifyPacket({...f.packetArgs(),...changes});}
function typed(error){return typeof error?.code==='string'&&/^G1[NR]_/.test(error.code);}
test('fresh signed G1N commission verifies real core/owner signatures and immutable inventory metadata',()=>{const f=makeFixture();const result=packet(f);assert.equal(typeof result,'object');assert.equal(result.subject.head,f.subject.head);});
test('native plan independently matches exact five-check conjunction and held/window templates',()=>{const f=makeFixture();assert.deepEqual(require('./formal-g1n-controls.cjs').nativePlan(f.config),expectedPlan(f.config));assert.deepEqual(f.plan.overlay.bypass_actors,[]);const checks=f.plan.overlay.rules.find(r=>r.type==='required_status_checks').parameters.required_status_checks;assert.deepEqual(checks.map(row=>row.context),[...CONTEXTS,B_CONTEXT]);assert.equal(f.plan.baseline.rules.find(r=>r.type==='code_scanning').parameters.code_scanning_tools[0].security_alerts_threshold,'high_or_higher');});
for(const [name,change]of [
  ['unknown inventory rows',value=>{value.unknowns=['missing-token-issuer'];}],
  ['unknown inventory issuer',value=>{value.identities[0].issuer=null;}],
  ['unknown inventory custody',value=>{value.identities[0].custody=null;}],
  ['empty consumer enumeration',value=>{value.identities[0].consumers=[];}],
  ['empty declared scopes',value=>{value.identities[0].scope=[];}],
  ['unknown identity state',value=>{value.identities[0].state='unknown';}],
  ['owner unattended merge automation',value=>{value.automation=[{id:'unattended-owner',credentialId:'owner',operation:'merge',state:'active',evidence:value.identities[0].evidence}];}],
  ['owner unattended admin automation',value=>{value.automation=[{id:'unattended-owner',credentialId:'owner',operation:'admin',state:'active',evidence:value.identities[0].evidence}];}],
  ['unknown automation credential',value=>{value.automation=[{id:'missing-credential',credentialId:'absent',operation:'read',state:'not-applicable',evidence:value.identities[0].evidence}];}],
  ['inventory source digest tamper',value=>{value.sourceDigest='0'.repeat(64);}],
  ['inventory assertion flag',value=>{value.complete=true;}]
])test('packet refuses '+name,()=>{const f=makeFixture({inventory:change});assert.throws(()=>packet(f),typed);});
for(const [name,change]of [
  ['expired owner grant',value=>{value.expiresAt=new Date(Date.now()-120000).toISOString();}],
  ['future owner grant',value=>{value.issuedAt=new Date(Date.now()+120000).toISOString();}],
  ['mismatched config digest',value=>{value.configDigest='0'.repeat(64);}],
  ['mismatched bundle digest',value=>{value.bundleDigest='0'.repeat(64);}],
  ['mismatched native plan digest',value=>{value.nativePlanDigest='0'.repeat(64);}],
  ['different same-SHA PR',value=>{value.subject.pr++;}],
  ['unknown owner purpose',value=>{value.purpose='merge';}],
  ['unknown grant field',value=>{value.activated=true;}]
])test('packet refuses '+name,()=>{const f=makeFixture({control:change});assert.throws(()=>packet(f),typed);});
test('owner signature corruption is not replaced by an approval Boolean',()=>{const f=makeFixture(),control=JSON.parse(f.controlBytes);control.signature='A'.repeat(86)+'==';assert.throws(()=>packet(f,{controlBytes:Buffer.from(canonical(control))}),typed);});
test('commission cannot fabricate hosted acceptance early',()=>{const f=makeFixture({control:value=>{value.hostedProofRef={commit:'d'.repeat(40),path:'.agent-admin/evidence/g1n-hosted.json',sha256:'0'.repeat(64)};}});assert.throws(()=>packet(f),typed);});
test('prepare control requires complete actual immutable hosted case data',()=>{const f=makeFixture();f.setControl('prepare-owner-window');assert.equal(typeof packet(f),'object');assert.equal(HOSTED_CASES.length,21);});
for(const [name,change]of [
  ['missing hosted case',value=>{value.cases.pop();}],
  ['duplicate hosted case',value=>{value.cases[1]=structuredClone(value.cases[0]);}],
  ['wrong hosted source',value=>{value.sourceSha='f'.repeat(40);}],
  ['wrong hosted config',value=>{value.configDigest='0'.repeat(64);}],
  ['wrong hosted App',value=>{value.apps.assuranceApp.id++;}],
  ['future hosted observation',value=>{value.cases[0].observedAt=new Date(Date.now()+120000).toISOString();}],
  ['missing hosted evidence',value=>{value.cases[0].evidence=[];}],
  ['Boolean hosted acceptance',value=>{value.passed=true;}]
])test('prepare packet refuses '+name,()=>{const f=makeFixture({hosted:change});f.setControl('prepare-owner-window');assert.throws(()=>packet(f),typed);});
for(const [name,change]of [
  ['same App for both authorities',c=>{c.assuranceApp.id=c.formalApp.id;}],
  ['same installation for both authorities',c=>{c.assuranceApp.installationId=c.formalApp.installationId;}],
  ['baseline bypass formal App',c=>{c.formalApp.id=15368;}],
  ['unprovisioned formal App',c=>{c.formalApp.id=null;}],
  ['unknown live activation flag',c=>{c.activated=true;}],
  ['untrusted health origin',c=>{c.healthOrigin='https://127.0.0.1';}]
])test('packet refuses '+name,()=>{const f=makeFixture({config:change});assert.throws(()=>packet(f),typed);});
test('packet refuses invalid protected selector digest',()=>{const f=makeFixture();f.config.selectorSha256=null;assert.throws(()=>packet(f),typed);});
test('packet raw UTF8 BOM is refused despite correct underlying signatures',()=>{const f=makeFixture();assert.throws(()=>packet(f,{controlBytes:Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),f.controlBytes])}),typed);});
test('immutable inventory bytes must match the exact owner reference',()=>{const f=makeFixture();assert.throws(()=>packet(f,{inventoryBytes:Buffer.from(canonical({...f.inventory,unknowns:['hidden-issuer']}))}),typed);});
test('signed semantic rejection cannot become formal success',()=>{const f=makeFixture();f.setSemantic('REJECTION');assert.throws(()=>packet(f),typed);});
test('source packet and owner control remain detached and acyclic',()=>{const f=makeFixture();assert.equal(Object.hasOwn(f.selector.enrollment,'selectorSha256'),false);assert.equal(Object.hasOwn(f.selector.enrollment.core,'sourceSha'),false);assert.equal(f.control.payload.configDigest,hash(f.config));assert.equal(f.control.payload.bundleDigest,hash(f.bundle));assert.equal(Object.hasOwn(f.config,'inventoryRef'),false);assert.equal(Object.hasOwn(f.config,'hostedProofRef'),false);assert.equal(typeof packet(f),'object');});
test('inventory collector evidence cannot name its containing inventory commit even at a different path',()=>{const f=makeFixture({inventory:value=>{value.identities[0].evidence=[{...value.identities[0].evidence[0],commit:'c'.repeat(40)}];}});assert.throws(()=>packet(f),typed);});
test('hosted evidence cannot name its containing hosted commit even at a different path',()=>{const f=makeFixture({hosted:value=>{value.cases[0].evidence=[{...value.cases[0].evidence[0],commit:'d'.repeat(40)}];}});f.setControl('prepare-owner-window');assert.throws(()=>packet(f),typed);});
