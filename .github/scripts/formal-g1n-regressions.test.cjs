'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeFixture,realSourceFactory,canonical}=require('./formal-g1n-fixture.cjs');
const {NativePublisher}=require('./formal-g1n-runtime.cjs');
const {inspectNativeRelease}=require('./formal-g1n-guard.cjs');
const {startHost}=require('./formal-g1n-host.cjs');
const BASE='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';
function directory(label){fs.mkdirSync(BASE,{recursive:true});return fs.mkdtempSync(path.join(BASE,label+'-'));}
function start(f,role,fetchImpl=f.fetchImpl){const publisher=new NativePublisher({...f.publisherOptions(role,directory('regression-'+role)),fetchImpl});f.publishers[role]=publisher;return publisher;}
function close(f){for(const publisher of Object.values(f.publishers))publisher.journal.close();}
async function seed(f){for(const role of ['assurance','formal']){const publisher=start(f,role);if(role==='formal')for(let i=0;i<3;i++)await publisher.acceptIdentity(f.oidc(i));const result=await publisher.reconcile();assert.ok(result.admissionId,'valid independently signed fixture must admit before its short current deadline');}}
function shortCurrent(kind){let expiresAt;const f=makeFixture({[kind]:value=>{expiresAt=new Date(Math.floor(Date.now()/1000)*1000+8000).toISOString();value.expiresAt=expiresAt;}});return {f,expiresAt};}

for(const kind of ['inventory','registry']){
  test('B health cannot outlive authenticated current '+kind+' expiry',async()=>{
    const {f,expiresAt}=shortCurrent(kind);
    try{await seed(f);const health=await f.publishers.assurance.health('current-expiry-health-'+kind);assert.equal(health.payload.state,'PASS');assert.ok(Date.parse(health.payload.expiresAt)<=Date.parse(expiresAt),'current '+kind+' bounds the signed health receipt');}finally{close(f);}
  });
  test('guard advice cannot outlive authenticated current '+kind+' expiry',async()=>{
    const {f,expiresAt}=shortCurrent(kind);
    try{await seed(f);f.setControl('prepare-owner-window');const brief=await inspectNativeRelease(f.guardArgs('prepare-window'));assert.equal(brief.merge_authorized,false);assert.ok(Date.parse(brief.expiresAt)<=Date.parse(expiresAt),'current '+kind+' bounds owner-window advice');}finally{close(f);}
  });
}

function tokenExpiryFetch(f,expiresAt){return async(input,options)=>{
  const response=await f.fetchImpl(input,options);if(!new URL(input).pathname.endsWith('/access_tokens'))return response;
  const value=await response.json();if(expiresAt===undefined)delete value.expires_at;else value.expires_at=expiresAt;
  return new Response(canonical(value),{status:response.status,headers:response.headers});
};}
for(const [label,expiresAt]of [['absent',undefined],['empty',''],['malformed','not-a-genuine-UTC-time']]){
  test('actual installation token '+label+' expiry cannot reach check publication',async()=>{
    const f=makeFixture();try{const publisher=start(f,'assurance',tokenExpiryFetch(f,expiresAt)),result=await publisher.reconcile();assert.equal(result.held,true);assert.equal(f.checks.some(check=>check.conclusion==='success'),false);assert.equal(f.writes.length,0,'invalid token metadata is rejected before any check write');}finally{close(f);}
  });
}
test('genuine GitHub whole-second UTC token expiry remains supported',async()=>{
  const f=makeFixture(),expiresAt=f.time(3600000).replace(/\.\d{3}Z$/,'Z');
  try{const publisher=start(f,'assurance',tokenExpiryFetch(f,expiresAt)),result=await publisher.reconcile();assert.ok(result.admissionId);assert.equal(f.checks.length,1);assert.equal(f.checks[0].conclusion,'success');}finally{close(f);}
});

test('host rejects Git-owned public inputs or state before touching a nonexistent key',()=>{
  const f=makeFixture({sourceFactory:realSourceFactory}),inside=f.sourceEnvironment().GITHUB_WORKSPACE,outside=directory('public-host-inputs'),gitFileDirectory=directory('git-metadata-file');
  fs.writeFileSync(path.join(gitFileDirectory,'.git'),'gitdir: '+path.join(inside,'.git').replace(/\\/g,'/')+'\n');
  const configFile=path.join(outside,'public-config.json'),bundleFile=path.join(outside,'public-bundle.json'),controlFile=path.join(outside,'public-control.json');
  fs.writeFileSync(configFile,canonical(f.config));fs.writeFileSync(bundleFile,f.bundleBytes);fs.writeFileSync(controlFile,f.controlBytes);
  const observations=[],dummyKey=path.join(outside,'NO_PRIVATE_KEY_EXISTS');
  for(const [label,configDirectory,stateDirectory]of [['git-directory',inside,outside],['git-metadata-file',gitFileDirectory,outside],['git-owned-state',outside,inside]]){
    const candidate=path.join(configDirectory,'host-public-config-'+label+'.json');fs.writeFileSync(candidate,canonical(f.config));
    const keyTouches=[],originals=new Map();
    const record=(operation,input)=>{if((typeof input==='string'||Buffer.isBuffer(input))&&path.resolve(String(input))===path.resolve(dummyKey))keyTouches.push(operation);};
    for(const operation of ['lstatSync','statSync','realpathSync','readFileSync','openSync','existsSync','accessSync']){
      const original=fs[operation],guarded=function(...args){record(operation,args[0]);return Reflect.apply(original,fs,args);};
      if(typeof original.native==='function')guarded.native=function(...args){record(operation+'.native',args[0]);return Reflect.apply(original.native,fs,args);};
      originals.set(operation,original);fs[operation]=guarded;
    }
    let observed;
    try{startHost({role:'formal',configFile:candidate,bundleFile,controlFile,stateDirectory,privateKeyFile:dummyKey,healthPrivateKeyFile:null,port:43219});}
    catch(error){observed=error;}
    finally{for(const [operation,original]of originals)fs[operation]=original;}
    observations.push({label,code:observed?.code,keyTouches});
  }
  assert.deepEqual(observations,[{label:'git-directory',code:'G1N_HOST_FILE',keyTouches:[]},{label:'git-metadata-file',code:'G1N_HOST_FILE',keyTouches:[]},{label:'git-owned-state',code:'G1N_HOST_FILE',keyTouches:[]}]);
  assert.equal(f.requests.length,0,'no provider interaction or host reconciliation is reached');
});
