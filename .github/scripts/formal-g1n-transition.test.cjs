'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeFixture,hash}=require('./formal-g1n-fixture.cjs');
const {NativePublisher}=require('./formal-g1n-runtime.cjs');
const {inspectNativeRelease}=require('./formal-g1n-guard.cjs');
const BASE='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';
function start(f,role){fs.mkdirSync(BASE,{recursive:true});const directory=fs.mkdtempSync(path.join(BASE,'transition-'+role+'-')),publisher=new NativePublisher(f.publisherOptions(role,directory));f.publishers[role]=publisher;return publisher;}
function close(f){for(const publisher of Object.values(f.publishers))publisher.journal.close();}
function typed(error){return typeof error?.code==='string'&&/^G1[NR]_/.test(error.code);}
async function existingCohort(f){
  await start(f,'assurance').reconcile();const a=start(f,'formal');for(let i=0;i<3;i++)await a.acceptIdentity(f.oidc(i));await a.reconcile();assert.equal(f.checks.length,5);assert.ok(f.checks.every(check=>check.conclusion==='success'));
}

test('sequential release-file staging under actual held custody retains only the admitted cohort until a real window',async()=>{
  const f=makeFixture();
  try{
    await existingCohort(f);
    const cohort=f.checks.map(check=>({id:check.id,certificate:hash(JSON.parse(check.output.summary).certificate)})),writes=f.writes.length;
    f.setControl('supervised-release');
    // A live host tick must be safe here: only the control files changed.
    assert.deepEqual(f.native.rulesets[2].bypass_actors,[]);
    for(const publisher of Object.values(f.publishers))await publisher.reconcile({bundleBytes:f.bundleBytes,controlBytes:f.controlBytes});
    assert.ok(f.checks.every(check=>check.conclusion==='success'),'staging release authority cannot permanently fail an unchanged held cohort');
    const heldHealth=await f.publishers.assurance.health('release-staged-still-held-01');assert.equal(heldHealth.payload.state,'PASS');
    await assert.rejects(()=>inspectNativeRelease(f.guardArgs('inspect-open')),typed,'release guard still requires the actual owner window');
    assert.equal(f.writes.length,writes,'held staging and the refused read-only guard never publish or renew checks');
    f.setPhase('owner-window');
    for(const publisher of Object.values(f.publishers))await publisher.reconcile({bundleBytes:f.bundleBytes,controlBytes:f.controlBytes});
    const openHealth=await f.publishers.assurance.health('release-staged-window-open-01');assert.equal(openHealth.payload.state,'PASS');
    const brief=await inspectNativeRelease(f.guardArgs('inspect-open'));assert.equal(brief.merge_authorized,false);assert.equal(brief.activation_authorized,false);assert.equal(brief.live_authority,false);
    assert.equal(f.writes.length,writes,'transition validates the existing immutable cohort without publication');
    assert.deepEqual(f.checks.map(check=>({id:check.id,certificate:hash(JSON.parse(check.output.summary).certificate)})),cohort,'no extra check or refreshed admission is created');
  }finally{close(f);}
});

test('a supervised-release control under held custody cannot create a first admission',async()=>{
  const f=makeFixture();f.setControl('supervised-release');
  try{
    for(const role of ['assurance','formal']){const publisher=start(f,role);await publisher.reconcile();assert.equal(publisher.journal.value.admission,null);}
    assert.equal(f.checks.length,0);assert.equal(f.writes.length,0);
    const health=await f.publishers.assurance.health('no-admission-release-held-01');assert.notEqual(health.payload.state,'PASS');
  }finally{close(f);}
});
