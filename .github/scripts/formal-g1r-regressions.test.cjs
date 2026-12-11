'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const dns=require('node:dns');
const https=require('node:https');
const {EventEmitter}=require('node:events');
const {makeFixture,canonical}=require('./formal-g1r-fixture.cjs');
const {inspectClosed,publicHttpsGet}=require('./formal-g1r-closed.cjs');
const BOM=Buffer.from([0xef,0xbb,0xbf]);

test('regression: detached UTF-8 BOM refuses an otherwise genuinely signed canonical bundle before HTTP',async()=>{
  const f=makeFixture(),args=f.inspectArgs();
  args.bundleBytes=Buffer.concat([BOM,args.bundleBytes]);
  await assert.rejects(()=>inspectClosed(args),error=>error.code==='G1R_JSON_CANONICAL');
  assert.equal(f.requests.length,0);
});

test('regression: provider UTF-8 BOM refuses an otherwise genuinely signed checkpoint',async()=>{
  const f=makeFixture({providerResponse:({envelope})=>new Response(Buffer.concat([BOM,Buffer.from(canonical(envelope))]),{status:200,headers:{date:new Date(envelope.payload.issuedAt).toUTCString(),'content-type':'application/json'}})});
  await assert.rejects(()=>inspectClosed(f.inspectArgs()),error=>error.code==='G1R_JSON_CANONICAL');
  assert.equal(f.checkpointEnvelopes.length,1);
});

test('regression: independent signed sessions may share an enclosing run without gaining release authority',async()=>{
  const f=makeFixture({runtimes:items=>{items[1].runId=items[0].runId;}});
  const [producer,reviewer]=f.bundle.runtimes.map(item=>item.payload);
  assert.equal(producer.runId,reviewer.runId);
  for(const field of ['instanceId','sessionId','invocationId','custodyId','signerFingerprint'])assert.notEqual(producer[field],reviewer[field],field);
  const result=await inspectClosed(f.inspectArgs());
  for(const field of ['publication_authorized','release_eligible','merge_authorized','activation_authorized','live_authority'])assert.equal(result[field],false,field);
  assert.match(JSON.stringify(result),/G1R_NATIVE_REJECTION_OUTAGE_UNPROVISIONED/);
});

// These replace only Node's DNS/HTTPS boundary: the real production transport,
// absolute timer, stream bounds and cleanup execute without live DNS or TLS.
function stubNetwork({lookup,reply}={}){
  const savedLookup=dns.promises.lookup,savedRequest=https.request,requests=[];
  dns.promises.lookup=lookup||(async()=>[{address:'8.8.8.8',family:4}]);
  https.request=(options,onResponse)=>{
    const request=new EventEmitter();request.destroyed=false;request.inactivityCalled=false;
    request.setTimeout=(duration,callback)=>{request.inactivityCallback=callback;return request;};
    request.destroy=()=>{request.destroyed=true;};
    request.end=()=>{if(reply)queueMicrotask(()=>reply({options,onResponse,request}));};
    requests.push(request);return request;
  };
  return {requests,restore(){dns.promises.lookup=savedLookup;https.request=savedRequest;}};
}
async function absoluteDeadline(){
  let watchdog;
  try{return await Promise.race([
    publicHttpsGet(new URL('https://attest.apgi.example/v1/g1r/current'),()=>40).then(()=> 'unexpected-success',error=>error.code),
    new Promise(resolve=>{watchdog=setTimeout(()=>resolve('deadline-did-not-fire'),500);})
  ]);}finally{clearTimeout(watchdog);}
}

test('regression: absolute provider deadline covers DNS that never completes',async()=>{
  let lookupCalled=false;
  const network=stubNetwork({lookup:()=>{lookupCalled=true;return new Promise(()=>{});}});
  try{
    assert.equal(await absoluteDeadline(),'G1R_PROVIDER_TIMEOUT');
    assert.equal(lookupCalled,true);assert.equal(network.requests.length,0);
  }finally{network.restore();}
});

test('regression: absolute provider deadline covers a socket with no completion or inactivity callback',async()=>{
  const network=stubNetwork();
  try{
    assert.equal(await absoluteDeadline(),'G1R_PROVIDER_TIMEOUT');
    assert.equal(network.requests.length,1);
    assert.equal(typeof network.requests[0].inactivityCallback,'function');
    assert.equal(network.requests[0].destroyed,true);
  }finally{network.restore();}
});

test('regression: continuously active body cannot renew the absolute provider deadline',async()=>{
  let interval,streamDestroyed=false,chunks=0;
  const network=stubNetwork({reply:({onResponse})=>{
    const stream=new EventEmitter();stream.statusCode=200;stream.headers={date:new Date().toUTCString()};
    stream.destroy=()=>{streamDestroyed=true;clearInterval(interval);};
    onResponse(stream);
    interval=setInterval(()=>{chunks++;stream.emit('data',Buffer.from(' '));},2);
  }});
  try{
    assert.equal(await absoluteDeadline(),'G1R_PROVIDER_TIMEOUT');
    assert.ok(chunks>0);assert.equal(streamDestroyed,true);
    assert.equal(network.requests.length,1);assert.equal(network.requests[0].destroyed,true);
  }finally{clearInterval(interval);network.restore();}
});
