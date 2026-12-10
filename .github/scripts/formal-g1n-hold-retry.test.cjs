'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeFixture}=require('./formal-g1n-fixture.cjs');
const {NativePublisher}=require('./formal-g1n-runtime.cjs');
const BASE='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';
function start(f,directory){const publisher=new NativePublisher(f.publisherOptions('assurance',directory));f.publishers.assurance=publisher;return publisher;}
async function admitted(){
  fs.mkdirSync(BASE,{recursive:true});const f=makeFixture(),directory=fs.mkdtempSync(path.join(BASE,'durable-hold-')),publisher=start(f,directory);
  try{const result=await publisher.reconcile();assert.ok(result.admissionId);assert.equal(f.checks.length,1);assert.equal(f.checks[0].conclusion,'success');return {f,directory,publisher,admission:structuredClone(publisher.journal.value.admission),checkId:f.checks[0].id};}
  catch(error){publisher.journal.close();throw error;}
}
async function outagePolls(f,publisher){
  f.failures.github=true;assert.equal((await publisher.reconcile()).held,true);const firstHold=structuredClone(publisher.journal.value.history.find(row=>row.type==='hold')),firstLength=publisher.journal.value.history.length;
  assert.ok(firstHold);for(let index=1;index<199;index++)assert.equal((await publisher.reconcile()).held,true);return {firstHold,firstLength};
}
async function recover(f,publisher){
  f.failures.github=false;let result,error;try{result=await publisher.reconcile();}catch(caught){error=caught.code||caught.name;}
  console.log(JSON.stringify({case:'durable-held-invalidation',history:publisher.journal.value.history.length,error,held:publisher.journal.value.held,checkConclusion:f.checks[0].conclusion}));return {result,error};
}
function preserved(f,publisher,admission,checkId,firstHold){
  assert.equal(f.checks.length,1,'a held retry must reuse its original owned check');assert.equal(f.checks[0].id,checkId);assert.equal(f.checks[0].conclusion,'failure','reachable held cohort must not retain its old native PASS');
  assert.equal(publisher.journal.value.held,true);assert.deepEqual(publisher.journal.value.admission,admission,'original admission is never replaced or renewed');assert.deepEqual(publisher.journal.value.history.find(row=>row.type==='hold'),firstHold,'first hold evidence is preserved');
  assert.equal(f.writes.filter(write=>write.method==='POST').length,1,'retry creates no additional cohort');assert.equal(f.writes.filter(write=>write.body.conclusion==='success').length,1,'latched hold never reopens success');
}
test('repeated outage holds stay bounded and retry owned-check invalidation after API recovery',async()=>{
  const {f,publisher,admission,checkId}=await admitted();
  try{const {firstHold,firstLength}=await outagePolls(f,publisher),{result,error}=await recover(f,publisher);preserved(f,publisher,admission,checkId,firstHold);assert.equal(error,undefined,'history bookkeeping cannot interrupt negative-result retry');assert.equal(result.held,true);assert.equal(publisher.journal.value.history.length,firstLength,'already-latched polls do not append duplicate hold rows');}
  finally{publisher.journal.close();}
});
test('an existing at-capacity durable held journal can restart and invalidate its original check',async()=>{
  const {f,directory,admission,checkId}=await admitted();let publisher=f.publishers.assurance;
  try{
    const {firstHold}=await outagePolls(f,publisher);
    // The previous version genuinely persisted duplicate outage rows. Reproduce that
    // valid historical shape without inventing admission, signatures, or API proof.
    while(publisher.journal.value.history.length<200)publisher.journal.value.history.push(structuredClone(firstHold));publisher.journal.save();
    assert.equal(publisher.journal.value.history.length,200);const history=structuredClone(publisher.journal.value.history);publisher.journal.close();publisher=start(f,directory);
    assert.deepEqual(publisher.journal.value.history,history,'restart retains all historical evidence');const {result,error}=await recover(f,publisher);preserved(f,publisher,admission,checkId,firstHold);assert.equal(error,undefined,'at-capacity history cannot block reachable invalidation');assert.equal(result.held,true);assert.deepEqual(publisher.journal.value.history,history,'held retry neither truncates nor grows a full historical journal');
  }finally{publisher.journal.close();}
});
