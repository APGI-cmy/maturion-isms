'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeFixture,canonical,hash,B_CONTEXT,HEAD,MERGE,REPOSITORY_ID}=require('./formal-g1n-fixture.cjs');
function typed(error){return typeof error?.code==='string'&&/^G1[NR]_/.test(error.code);}
async function seed(f){
  const {NativePublisher}=require('./formal-g1n-runtime.cjs'),base='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';fs.mkdirSync(base,{recursive:true});
  for(const role of ['assurance','formal']){const dir=fs.mkdtempSync(path.join(base,'guard-'+role+'-')),p=new NativePublisher(f.publisherOptions(role,dir));f.publishers[role]=p;if(role==='formal')for(let i=0;i<3;i++)await p.acceptIdentity(f.oidc(i));await p.reconcile();}
  f.setControl('prepare-owner-window');
}
function close(f){for(const p of Object.values(f.publishers))p.journal.close();}
async function inspect(f,stage='prepare-window',changes={}){return require('./formal-g1n-guard.cjs').inspectNativeRelease({...f.guardArgs(stage),...changes});}
test('prepare guard is read-only despite actual App checks/provider/B health/CodeQL inspection',async()=>{const f=makeFixture();try{await seed(f);const first=f.requests.length,writes=f.writes.length,result=await inspect(f);assert.equal(result.eligible_for_owner_window_review,true);assert.equal(result.merge_authorized,false);assert.equal(result.activation_authorized,false);assert.equal(f.writes.length,writes);for(const request of f.requests.slice(first))if(request.method!=='GET'){assert.equal(new URL(request.url).pathname,'/graphql');assert.match(request.body.query,/^query /);}}finally{close(f);}});
for(const [name,change]of [
  ['B health outage with five cached native successes',f=>{f.failures.health=true;}],
  ['current provider outage with five cached native successes',f=>{f.failures.provider=true;}],
  ['same-head B required failure',f=>{f.checks.find(row=>row.name===B_CONTEXT).conclusion='failure';}],
  ['wrong formal check App source',f=>{f.checks.find(row=>row.name==='merge-gate/verdict').app.id=f.config.assuranceApp.id;}],
  ['missing independent check',f=>{f.checks.splice(f.checks.findIndex(row=>row.name===B_CONTEXT),1);}],
  ['ambiguous duplicate formal check',f=>{const check=structuredClone(f.checks.find(row=>row.name==='merge-gate/verdict'));check.id=40000;f.checks.push(check);}],
  ['current CodeQL high alert',f=>{f.alerts.push({number:1,rule:{severity:'warning',security_severity_level:'high'},tool:{name:'CodeQL'}});}],
  ['current CodeQL analysis error',f=>{f.analyses[0].error='analysis failed';}],
  ['current CodeQL job failure',f=>{f.codeqlJobs[0].conclusion='failure';}],
  ['wrong synthetic merge parent',f=>{f.old.commits.get(MERGE).parents[0].sha='f'.repeat(40);}],
  ['unresolved cancelled diagnostic',f=>{f.diagnostics=[{id:9900,workflow_id:9900,run_number:1,run_attempt:1,head_sha:HEAD,repository:{id:REPOSITORY_ID},status:'completed',conclusion:'cancelled'}];}],
  ['current owner window while prepare requires held',f=>{f.setPhase('owner-window');}],
  ['actual baseline CodeQL drift',f=>{f.native.rulesets[0].rules.find(row=>row.type==='code_scanning').parameters.code_scanning_tools[0].security_alerts_threshold='critical';}],
  ['owner custody bypass broadened',f=>{f.native.rulesets[2].bypass_actors=[{actor_id:5,actor_type:'RepositoryRole',bypass_mode:'always'}];}]
])test('guard blocks '+name,async()=>{const f=makeFixture();try{await seed(f);change(f);await assert.rejects(()=>inspect(f),typed);}finally{close(f);}});
test('open inspection refuses actual held custody even with genuine release owner signature',async()=>{const f=makeFixture();try{await seed(f);f.setControl('supervised-release');await assert.rejects(()=>inspect(f,'inspect-open'),typed);}finally{close(f);}});
test('guard refuses a genuinely owner-signed expired prepare control',async()=>{const f=makeFixture();try{await seed(f);const payload={...structuredClone(f.control.payload),expiresAt:f.time(-1000)},control=f.sign('g1n','control',payload,'control');await assert.rejects(()=>inspect(f,'prepare-window',{controlBytes:Buffer.from(canonical(control))}),typed);}finally{close(f);}});
test('guard refuses forged B health while genuine underlying check stays successful',async()=>{const f=makeFixture();try{await seed(f);const original=f.fetchImpl;const fetchImpl=async(url,options)=>{const response=await original(url,options);if(new URL(url).origin!==f.config.healthOrigin)return response;const value=await response.json();value.signature='A'.repeat(86)+'==';return new Response(canonical(value),{status:200,headers:{date:new Date(f.now).toUTCString()}});};await assert.rejects(()=>inspect(f,'prepare-window',{fetchImpl}),typed);assert.ok(f.checks.every(check=>check.conclusion==='success'));}finally{close(f);}});
test('published immutable admission hash excludes only its own admissionId',async()=>{const f=makeFixture();try{await seed(f);for(const check of f.checks){const summary=JSON.parse(check.output.summary),certificate=structuredClone(summary.certificate),admissionId=certificate.admissionId;delete certificate.admissionId;assert.equal(admissionId,hash(certificate));assert.equal(summary.certificateSha256,hash(summary.certificate));assert.equal(check.external_id,'g1n:'+admissionId+':'+check.name);}}finally{close(f);}});
