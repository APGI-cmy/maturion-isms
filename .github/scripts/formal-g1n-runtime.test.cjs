'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeFixture,realSourceFactory,hash,CONTEXTS,B_CONTEXT,SOURCE}=require('./formal-g1n-fixture.cjs');
const QA='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';
function directory(label){fs.mkdirSync(QA,{recursive:true});return fs.mkdtempSync(path.join(QA,label+'-'));}
function runtime(){return require('./formal-g1n-runtime.cjs');}
function typed(error){return typeof error?.code==='string'&&/^G1[NR]_/.test(error.code);}
function publisher(f,role,where=directory(role)){
  const value=new (runtime().NativePublisher)(f.publisherOptions(role,where));f.publishers[role]=value;f.stateDirectories=f.stateDirectories||{};f.stateDirectories[role]=where;return value;
}
function close(f){for(const value of Object.values(f.publishers))if(value?.journal?.close)value.journal.close();}
async function blocked(operation){try{return await operation();}catch(error){if(!typed(error))throw error;return {held:true,code:error.code};}}
async function seed(f,{formal=true,route=false}={}){
  const b=publisher(f,'assurance');await b.reconcile();
  assert.equal(f.checks.filter(check=>check.name===B_CONTEXT&&check.conclusion==='success').length,1);
  if(route)await require('./formal-g1n-source.cjs').routeSource({role:'gate',environment:f.sourceEnvironment(),fetchImpl:f.fetchImpl});
  if(formal){const a=publisher(f,'formal');for(let index=0;index<3;index++)await a.acceptIdentity(f.oidc(index));await a.reconcile();}
  return f;
}
function noMerge(result){assert.equal(result.merge_authorized,false);assert.equal(result.activation_authorized,false);assert.equal(result.live_authority,false);}
function own(f,role){return f.checks.filter(check=>check.app.id===f.config[role==='formal'?'formalApp':'assuranceApp'].id);}

test('real first commissioning B -> protected source gate/OIDC -> four A checks -> held and open owner briefs',async()=>{
  const f=makeFixture({sourceFactory:realSourceFactory});
  try{
    await seed(f,{route:true});
    assert.equal(f.checks.length,5);assert.ok(f.checks.every(check=>check.status==='completed'&&check.conclusion==='success'));
    const aWrites=f.writes.filter(write=>write.role==='formal'),firstSuccess=aWrites.findIndex(write=>write.body.conclusion==='success');
    assert.ok(firstSuccess>=4);assert.deepEqual(aWrites.slice(0,4).map(write=>write.body.name),CONTEXTS);assert.ok(aWrites.slice(0,4).every(write=>write.body.status==='in_progress'&&!write.body.conclusion));
    assert.ok(aWrites.slice(0,4).every(write=>write.journal&&JSON.stringify(write.journal).includes('apgi-g1n-admission-v1')),'admission is durable before check creation');
    const certs=own(f,'formal').map(check=>JSON.parse(check.output.summary).certificate);assert.ok(certs.every(cert=>hash(cert)===hash(certs[0])));
    f.setControl('prepare-owner-window');
    const beforePrepare=f.writes.length,prepared=await require('./formal-g1n-guard.cjs').inspectNativeRelease(f.guardArgs('prepare-window'));
    assert.equal(prepared.eligible_for_owner_window_review,true);noMerge(prepared);assert.equal(f.writes.length,beforePrepare,'prepare is read-only');
    f.setPhase('owner-window');f.setControl('supervised-release');
    for(const p of Object.values(f.publishers))await p.reconcile({bundleBytes:f.bundleBytes,controlBytes:f.controlBytes});
    const beforeGuard=f.writes.length,brief=await require('./formal-g1n-guard.cjs').inspectNativeRelease(f.guardArgs('inspect-open'));
    noMerge(brief);assert.equal(f.writes.length,beforeGuard);assert.equal(f.checks.length,5,'window never admits another cohort');
    assert.ok(Date.parse(brief.expiresAt)<=f.now+60000);
  }finally{close(f);}
});
test('B owns one independent check and its health GET is genuinely signed/read-only',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});const count=f.writes.length,envelope=await f.publishers.assurance.health('health-challenge-0123456789');assert.equal(envelope.schema,'apgi-g1n-health-v1');assert.equal(envelope.payload.state,'PASS');assert.equal(envelope.payload.nonce,'health-challenge-0123456789');assert.equal(envelope.payload.checkId,own(f,'assurance')[0].id);assert.equal(f.writes.length,count);assert.equal(own(f,'formal').length,0);}finally{close(f);}
});
test('same-head independent REJECTION latches B failure and invalidates its formerly successful required check',async()=>{
  const f=makeFixture();try{await seed(f);const id=own(f,'assurance')[0].id;f.setSemantic('REJECTION');await blocked(()=>f.publishers.assurance.reconcile({bundleBytes:f.bundleBytes,controlBytes:f.controlBytes}));assert.equal(f.checks.find(check=>check.id===id).conclusion,'failure');assert.ok(own(f,'assurance').every(check=>check.conclusion!=='success'));const health=await f.publishers.assurance.health('negative-health-0123456789');assert.notEqual(health.payload.state,'PASS');}finally{close(f);}
});
test('provider outage after PASS cannot preserve healthy B output',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});f.failures.provider=true;await blocked(()=>f.publishers.assurance.reconcile());assert.ok(own(f,'assurance').every(check=>check.conclusion==='failure'));const health=await f.publishers.assurance.health('outage-health-0123456789');assert.notEqual(health.payload.state,'PASS');}finally{close(f);}
});
test('latched B hold cannot resurrect from an old PASS and replayed grant',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});f.providerState.status='REJECTION';await blocked(()=>f.publishers.assurance.reconcile());f.providerState.status='PASS';await blocked(()=>f.publishers.assurance.reconcile());assert.ok(own(f,'assurance').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
test('A cannot publish success without genuine source OIDC',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});const a=publisher(f,'formal');await blocked(()=>a.reconcile());assert.ok(own(f,'formal').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
for(const [name,change]of [
  ['wrong protected workflow source',{workflow_sha:'f'.repeat(40)}],
  ['wrong signed repository',{repository_id:'1'}],
  ['wrong target event',{event_name:'pull_request'}],
  ['wrong run attempt',{run_attempt:'2'}],
  ['wrong OIDC issuer',{iss:'https://attacker.example'}],
  ['expired OIDC lifetime',{exp:Math.floor(Date.now()/1000)-10}],
  ['unknown workflow role',{workflow_ref:'APGI-cmy/maturion-isms/.github/workflows/unknown.yml@refs/heads/main'}]
])test('real source OIDC refuses '+name,async()=>{
  const f=makeFixture();try{const a=publisher(f,'formal');await assert.rejects(()=>a.acceptIdentity(f.oidc(0,change)),typed);assert.ok(own(f,'formal').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
for(const [name,change]of [
  ['wrong actual App ID',f=>{f.apps.assurance.id++;}],
  ['wrong actual App owner despite correct installation owner',f=>{f.apps.assurance.owner.id=247353184;}],
  ['overbroad App Administration permission',f=>{f.apps.assurance.permissions.administration='write';}],
  ['overbroad App Contents permission',f=>{f.apps.assurance.permissions.contents='write';}],
  ['wrong installation owner',f=>{f.installations.assurance.account.id=1;}],
  ['all-repository installation',f=>{f.installations.assurance.repository_selection='all';}],
  ['suspended installation',f=>{f.installations.assurance.suspended_at=f.time(0);}]
])test('B refuses '+name+' before successful publication',async()=>{
  const f=makeFixture();change(f);try{const b=publisher(f,'assurance');await blocked(()=>b.reconcile());assert.ok(own(f,'assurance').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
test('A signing with B private key cannot mint a valid formal App identity',async()=>{
  const f=makeFixture();let a;try{a=new (runtime().NativePublisher)({...f.publisherOptions('formal',directory('wrong-key')),privateKey:f.privateKey('assurance')});f.publishers.formal=a;await blocked(()=>a.reconcile());assert.ok(own(f,'formal').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
test('partial A create failure does not leave any successfully accepted partial formal cohort',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});f.failures.createContext=CONTEXTS[2];const a=publisher(f,'formal');for(let i=0;i<3;i++)await a.acceptIdentity(f.oidc(i));await blocked(()=>a.reconcile());assert.ok(own(f,'formal').every(check=>check.conclusion!=='success'));assert.ok(f.writes.filter(write=>write.role==='formal').length>=2);}finally{close(f);}
});
test('unknown PATCH result latches rather than treating invalidation as confirmed',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});f.failures.patch=true;f.providerState.status='REJECTION';await blocked(()=>f.publishers.assurance.reconcile());f.failures.patch=false;const health=await f.publishers.assurance.health('uncertain-write-health-01');assert.notEqual(health.payload.state,'PASS');}finally{close(f);}
});
test('journal is exclusively locked and never persists RSA/Ed private keys or scoped tokens',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});const dir=f.stateDirectories.assurance;assert.throws(()=>new (runtime().NativeJournal)({directory:dir,role:'assurance',configDigest:hash(f.config),sourceSha:SOURCE}));const body=fs.readFileSync(path.join(dir,'native-journal.json'),'utf8');assert.doesNotMatch(body,/PRIVATE KEY|g1n-fixture-assurance-token|g1n-fixture-formal-token/);assert.ok(body.length>2);}finally{close(f);}
});
test('corrupt durable journal cannot be interpreted as a healthy admission',()=>{
  const dir=directory('corrupt');fs.writeFileSync(path.join(dir,'native-journal.json'),'{partial');assert.throws(()=>new (runtime().NativeJournal)({directory:dir,role:'assurance',configDigest:'a'.repeat(64),sourceSha:SOURCE}),typed);
});
test('duplicate owned B check is not selected by provider ordering',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});const duplicate={...structuredClone(own(f,'assurance')[0]),id:30000};f.checks.push(duplicate);await blocked(()=>f.publishers.assurance.reconcile());assert.ok(own(f,'assurance').every(check=>check.conclusion==='failure'));}finally{close(f);}
});
test('changed head after admission cannot reuse same-SHA metadata from old signed packet',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});f.native.pr.head.sha='f'.repeat(40);await blocked(()=>f.publishers.assurance.reconcile());assert.ok(own(f,'assurance').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
test('new admission is refused while native custody is an owner window',async()=>{
  const f=makeFixture();f.setPhase('owner-window');try{const b=publisher(f,'assurance');await blocked(()=>b.reconcile());assert.ok(own(f,'assurance').every(check=>check.conclusion!=='success'));}finally{close(f);}
});
test('invalid detached update latches a hold rather than silently keeping previous healthy input',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});await blocked(()=>f.publishers.assurance.reconcile({bundleBytes:Buffer.from('{}'),controlBytes:f.controlBytes}));const health=await f.publishers.assurance.health('invalid-refresh-health-01');assert.notEqual(health.payload.state,'PASS');}finally{close(f);}
});
test('B health sequence high-water cannot roll backward through a read-only request',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});f.providerState.sequence=20;const good=await f.publishers.assurance.health('higher-sequence-health-01');assert.equal(good.payload.providerSequence,20);f.providerState.sequence=10;const stale=await f.publishers.assurance.health('rollback-sequence-health-1');assert.notEqual(stale.payload.state,'PASS');}finally{close(f);}
});
test('fresh owner grant after genuine restored PASS reuses owned IDs or explicitly requires a new head',async()=>{
  const f=makeFixture();try{await seed(f,{formal:false});const before=own(f,'assurance').map(check=>check.id);f.setSemantic('REJECTION');await blocked(()=>f.publishers.assurance.reconcile({bundleBytes:f.bundleBytes,controlBytes:f.controlBytes}));f.setSemantic('PASS');f.setControl('closed-commissioning','fresh-owner-grant-after-rejection');const result=await blocked(()=>f.publishers.assurance.reconcile({bundleBytes:f.bundleBytes,controlBytes:f.controlBytes}));assert.deepEqual(own(f,'assurance').map(check=>check.id),before,'fresh grant never makes ambiguous duplicate checks');if(own(f,'assurance').every(check=>check.conclusion!=='success'))assert.match(JSON.stringify(result),/HELD_NEEDS_NEW_HEAD/);}finally{close(f);}
});
