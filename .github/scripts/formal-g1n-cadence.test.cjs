'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeFixture,hash}=require('./formal-g1n-fixture.cjs');
const {NativePublisher}=require('./formal-g1n-runtime.cjs');
const host=require('./formal-g1n-host.cjs');
const BASE='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';
function setup(edits={},wrap){
  fs.mkdirSync(BASE,{recursive:true});const directory=fs.mkdtempSync(path.join(BASE,'cadence-')),f=makeFixture(edits),stateDirectory=path.join(directory,'state');fs.mkdirSync(stateDirectory);
  const options=f.publisherOptions('assurance',stateDirectory);if(wrap)options.fetchImpl=wrap(f);const publisher=new NativePublisher(options);f.publishers.assurance=publisher;
  const bundleFile=path.join(directory,'bundle.json'),controlFile=path.join(directory,'control.json');
  function write(){fs.writeFileSync(bundleFile,f.bundleBytes);fs.writeFileSync(controlFile,f.controlBytes);}write();return {f,publisher,stateDirectory,bundleFile,controlFile,write};
}
function loopFor(s){assert.equal(typeof host.HostLoop,'function','frozen HostLoop interface must exist; absence is interface RED');return new host.HostLoop({publisher:s.publisher,bundleFile:s.bundleFile,controlFile:s.controlFile});}
function status(value){assert.deepEqual(Object.keys(value).sort(),['action','failures','nextNetworkAt','stopped']);assert.ok(['LOCAL','ASSESS','NEGATIVE','HELD','BUSY'].includes(value.action));assert.equal(Number.isSafeInteger(value.nextNetworkAt),true);assert.equal(Number.isSafeInteger(value.failures),true);assert.equal(typeof value.stopped,'boolean');}
function clock(t){const now=Date.now();t.mock.timers.enable({apis:['Date'],now});return now;}
async function admit(s){assert.ok((await s.publisher.reconcile()).admissionId);assert.equal(s.f.checks[0].conclusion,'success');}
function close(s,loop){if(loop)loop.stop();s.publisher.journal.close();}
async function healthRequest(s,loop){
  const server=host.serverFor(s.publisher,loop),request={socket:{remoteAddress:'127.0.0.1'},url:'/v1/g1n/health?nonce=cadence-health-0123456789&subject='+hash(s.publisher.subject)+'&config='+hash(s.publisher.config),method:'GET',headers:{}};
  let code,bytes;const response={headersSent:false,writeHead(value){code=value;this.headersSent=true;},end(value){bytes=value;},destroy(){throw new Error('Unexpected destroyed response');}};
  try{await server.listeners('request')[0](request,response);return {code,value:JSON.parse(bytes.toString('utf8'))};}finally{server.removeAllListeners();}
}
test('scheduler rejects a fabricated publisher and unknown option instead of accepting proof callbacks',()=>{
  assert.equal(typeof host.HostLoop,'function','HostLoop absent');assert.throws(()=>new host.HostLoop({publisher:{reconcile:async()=>({admissionId:'fake'})},bundleFile:'x',controlFile:'y'}));
  const s=setup();try{assert.throws(()=>new host.HostLoop({publisher:s.publisher,bundleFile:s.bundleFile,controlFile:s.controlFile,verified:true}));}finally{close(s);}
});
test('unchanged ten-second local ticks make no GitHub request and expose scheduling metadata only',async t=>{
  const now=clock(t),s=setup();let loop;try{loop=loopFor(s);status(await loop.tick());assert.equal(s.f.checks[0].conclusion,'success');const count=s.f.requests.length;for(let i=1;i<=4;i++){t.mock.timers.setTime(now+i*10000);const result=await loop.tick();status(result);assert.equal(result.action,'LOCAL');}assert.equal(s.f.requests.length,count);assert.equal(loop.inputsCurrent(),true);}finally{close(s,loop);}
});
test('background metadata schedules300 seconds while actual expired signed authority still fails closed',async t=>{
  const now=clock(t),s=setup({control:payload=>{payload.expiresAt=new Date(now+60000).toISOString();}});let loop;
  try{
    assert.equal(Date.parse(s.f.control.payload.expiresAt),now+60000);loop=loopFor(s);const initial=await loop.tick();assert.equal(s.f.checks[0].conclusion,'success');assert.ok(initial.nextNetworkAt>=now+300000,'background timing metadata is not a claim of300-second signed freshness');
    const count=s.f.requests.length,writes=s.f.writes.length;t.mock.timers.setTime(now+300000);s.f.advanceServerClock(300000);const result=await loop.tick();status(result);assert.ok(s.f.requests.length>count);assert.equal(s.f.checks[0].conclusion,'failure','the genuine60-second grant is expired while current role credentials still permit a negative result');
    assert.ok(s.f.writes.slice(writes).some(write=>write.method==='PATCH'&&write.body.conclusion==='failure'),'reachable negative retry uses verified current role credentials without needing expired semantic authority');assert.equal(s.f.checks.length,1);assert.equal((await s.publisher.health('expired-control-health-0123456789')).payload.state,'HELD');
    await assert.rejects(()=>require('./formal-g1n-guard.cjs').inspectNativeRelease(s.f.guardArgs('prepare-window')),error=>/^G1[NR]_/.test(error.code));
  }finally{close(s,loop);}
});
test('a genuinely signed staged control requests early complete reassessment while custody remains held',async t=>{
  const now=clock(t),s=setup();let loop;try{loop=loopFor(s);await loop.tick();const count=s.f.requests.length;s.f.setControl('supervised-release','cadence-fresh-staged-control');s.write();assert.equal(loop.inputsCurrent(),false);t.mock.timers.setTime(now+1000);const result=await loop.tick();status(result);assert.ok(s.f.requests.length>count);assert.equal(s.publisher.journal.value.held,false);assert.equal(s.f.checks.length,1);assert.equal(loop.inputsCurrent(),true);}finally{close(s,loop);}
});
test('only a fully verified packet establishes read-only current deadline and input digest snapshots',async()=>{
  const s=setup();try{assert.equal(Number.isFinite(s.publisher.lastCurrentExpiresAt)&&s.publisher.lastCurrentExpiresAt>0,false);await admit(s);assert.ok(s.publisher.lastCurrentExpiresAt>Date.now());assert.match(s.publisher.validatedInputDigest,/^[a-f0-9]{64}$/);assert.throws(()=>{s.publisher.lastCurrentExpiresAt=Date.now()+999999999;});assert.throws(()=>{s.publisher.validatedInputDigest='f'.repeat(64);});}finally{close(s);}
});
test('known current deadline expiry is detected locally without renewing authority or calling GitHub',async t=>{
  clock(t);const s=setup({inventory:value=>{value.expiresAt=new Date(Date.now()+8000).toISOString();}});try{await admit(s);const count=s.f.requests.length,admission=structuredClone(s.publisher.journal.value.admission);assert.equal(typeof s.publisher.observeLocalDeadline,'function');t.mock.timers.setTime(Date.parse(s.f.inventory.expiresAt)+1);s.publisher.observeLocalDeadline();assert.equal(s.publisher.journal.value.held,true);assert.equal(s.f.requests.length,count);assert.deepEqual(s.publisher.journal.value.admission,admission);}finally{close(s);}
});
test('already-held negative retry has priority without new admission and cannot be used on a healthy journal',async()=>{
  const s=setup();try{await admit(s);assert.equal(typeof s.publisher.retryNegative,'function');await assert.rejects(()=>s.publisher.retryNegative());s.f.failures.patch=true;await s.publisher.hold('G1N_CADENCE_LOCAL_NEGATIVE');assert.equal(s.f.checks[0].conclusion,'success');s.f.failures.patch=false;const loop=loopFor(s);try{const result=await loop.tick();status(result);assert.equal(s.f.checks[0].conclusion,'failure');assert.equal(s.f.checks.length,1);}finally{loop.stop();}}finally{close(s);}
});
test('overlapping scheduler ticks serialize the actual network assessment',{timeout:5000},async()=>{
  let release,entered;const waiting=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});let blocked=false;
  const s=setup({onFetch:async request=>{if(!blocked&&new URL(request.url).origin==='https://api.github.com'){blocked=true;entered();await gate;}}});let loop;
  try{loop=loopFor(s);const first=loop.tick();await waiting;const count=s.f.requests.length,result=await loop.tick();assert.equal(result.action,'BUSY');assert.equal(s.f.requests.length,count);release();await first;assert.equal(s.f.checks.length,1);}finally{release();close(s,loop);}
});
function rateSetup(headers,code=429){let calls=0;const s=setup({},f=>async(input,options)=>{const response=await f.fetchImpl(input,options);if(new URL(input).origin==='https://api.github.com'){calls++;if(calls===1)return f.response(code===200?await response.json():{message:'rate boundary'},code,typeof headers==='function'?headers(f):headers);}return response;});return {s,calls:()=>calls};}
test('actual429 Retry-After and reset persist the later cooldown before a second genuine GitHub request',async()=>{
  const {s,calls}=rateSetup(f=>({'retry-after':'350','x-ratelimit-remaining':'0','x-ratelimit-reset':String(Math.floor(f.now/1000)+600)}));try{await s.publisher.reconcile();await s.publisher.reconcile();assert.equal(calls(),1,'known quota restriction prevents internal and later requests');assert.ok(s.publisher.journal.value.rate.notBefore>=Math.floor(s.f.now/1000)*1000+601000);assert.equal(s.publisher.journal.value.rate.stopped,false);}finally{close(s);}
});
test('a genuine200 exhausted primary-budget header also prevents the next request',async()=>{
  const {s,calls}=rateSetup(f=>({'x-ratelimit-remaining':'0','x-ratelimit-reset':String(Math.floor(f.now/1000)+600)}),200);try{await s.publisher.reconcile();assert.equal(calls(),1);assert.ok(s.publisher.journal.value.rate.notBefore>Date.now());assert.equal(s.f.writes.length,0);}finally{close(s);}
});
for(const [label,headers]of [
  ['missing exhausted reset',{'x-ratelimit-remaining':'0'}],
  ['malformed exhausted reset',{'x-ratelimit-remaining':'0','x-ratelimit-reset':'1e20'}],
  ['reset beyond24 hours',f=>({'x-ratelimit-remaining':'0','x-ratelimit-reset':String(Math.floor(f.now/1000)+86401)})]
])test('actual rate metadata '+label+' durably stops rather than guessing a quota window',async()=>{
  const {s,calls}=rateSetup(headers);try{await s.publisher.reconcile();await s.publisher.reconcile();assert.equal(calls(),1);assert.equal(s.publisher.journal.value.rate.stopped,true);assert.equal(s.publisher.journal.value.held,true);}finally{close(s);}
});
test('cooldown restrictions survive restart and file changes without consuming blocked-cycle failures',async()=>{
  const {s,calls}=rateSetup({'retry-after':'600'});let loop;try{await s.publisher.reconcile();const rate=structuredClone(s.publisher.journal.value.rate);assert.ok(rate.notBefore>Date.now());s.publisher.journal.close();s.publisher=new NativePublisher(s.f.publisherOptions('assurance',s.stateDirectory));s.f.publishers.assurance=s.publisher;assert.deepEqual(s.publisher.journal.value.rate,rate);loop=loopFor(s);s.f.setControl('supervised-release');s.write();const before=s.f.requests.length;await loop.tick();await loop.tick();assert.equal(s.f.requests.length,before);assert.equal(calls(),1);assert.equal(s.publisher.journal.value.rate.failures,rate.failures);}finally{close(s,loop);}
});
test('six genuine failed network cycles use bounded backoff then require operator action',async t=>{
  clock(t);const s=setup();s.f.failures.github=true;let loop;try{loop=loopFor(s);for(let count=1;count<=6;count++){const before=Date.now(),result=await loop.tick();status(result);assert.equal(result.failures,count);if(count<6){assert.ok(result.nextNetworkAt>=before+[300000,600000,1200000,1800000,1800000][count-1]);t.mock.timers.setTime(result.nextNetworkAt);}}assert.equal(s.publisher.journal.value.rate.stopped,true);const requests=s.f.requests.length;s.f.setControl('supervised-release');s.write();await loop.tick();assert.equal(s.f.requests.length,requests);assert.equal(s.publisher.journal.value.rate.failures,6);}finally{close(s,loop);}
});
for(const when of ['before','during'])test('default health ingress refuses changed fixed inputs '+when+' full on-demand verification',async()=>{
  let active=false,changed=false;const s=setup({onFetch:request=>{if(active&&!changed&&new URL(request.url).origin==='https://api.github.com'){changed=true;s.f.setControl('supervised-release','changed-during-health');s.write();}}});let loop;
  try{loop=loopFor(s);await loop.tick();const writes=s.f.writes.length;if(when==='before'){s.f.setControl('supervised-release','changed-before-health');s.write();}else active=true;const result=await healthRequest(s,loop);assert.notEqual(result.value.payload?.state,'PASS');assert.equal(s.f.writes.length,writes,'read-only health never publishes checks');assert.equal(loop.inputsCurrent(),false);}finally{close(s,loop);}
});
test('a complete healthy assessment preserves original credential-free public HTTPS challenge transport',async()=>{
  const s=setup();try{await admit(s);const publicRequests=s.f.requests.filter(request=>new URL(request.url).origin===s.f.config.core.providerOrigin);assert.ok(publicRequests.length>=2);for(const request of publicRequests){assert.equal(new URL(request.url).pathname,s.f.config.core.providerPath);assert.equal(Object.keys(request.headers).some(name=>name.toLowerCase()==='authorization'),false);}}finally{close(s);}
});
