'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {makeFixture,canonical}=require('./formal-g1n-fixture.cjs');
const {ReadOnlyGitHubApi}=require('./formal-release-guard.cjs');
const controls=require('./formal-g1n-controls.cjs');
const PREFIX='/repos/APGI-cmy/maturion-isms';
function datedApi(dates){let index=0;return new ReadOnlyGitHubApi({token:'clock-fixture-read-only',fetchImpl:async()=>new Response('{}',{headers:{date:new Date(dates[Math.min(index++,dates.length-1)]).toUTCString()}})});}
test('stale authenticated HTTP Date cannot backdate the effective authorization clock',async()=>{
  const before=Date.now(),api=datedApi([before-120000]);await api.request('GET',PREFIX);
  assert.ok(api.serverNow<before-119000);assert.ok(controls.providerClock(api)>=before);
});
test('effective provider time never regresses when a later authenticated Date moves backward',async()=>{
  const now=Date.now(),api=datedApi([now+120000,now-120000]);await api.request('GET',PREFIX);const first=controls.providerClock(api);await api.request('GET',PREFIX);const second=controls.providerClock(api);assert.ok(second>=first);
});
test('provider clock rejects an observation outside the allowed wall-clock skew',()=>{
  assert.throws(()=>controls.providerClock({serverNow:Date.now()-360000}),error=>error.code==='G1N_PROVIDER_CLOCK');
});
test('default immutable packet loader refuses expired 60-second authority despite stale HTTP Date',async()=>{
  const f=makeFixture();f.setControl('prepare-owner-window');
  const payload={...structuredClone(f.control.payload),issuedAt:f.time(-50000),expiresAt:f.time(-1000)},control=f.sign('g1n','control',payload,'control');
  const api=new ReadOnlyGitHubApi({token:'clock-fixture-read-only',fetchImpl:async(url,options)=>{
    const response=await f.fetchImpl(url,options),headers=new Headers(response.headers);headers.set('date',new Date(f.now-120000).toUTCString());return new Response(Buffer.from(await response.arrayBuffer()),{status:response.status,headers});
  }});
  const native=await controls.observeNative({api,config:f.config,subject:f.subject,phase:'held'});
  await assert.rejects(()=>controls.loadPacket({api,config:f.config,bundleBytes:f.bundleBytes,controlBytes:Buffer.from(canonical(control)),subject:f.subject,native,admittedAt:null}),error=>error.code==='G1N_VALIDITY');
});
