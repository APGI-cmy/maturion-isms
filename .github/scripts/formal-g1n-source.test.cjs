'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {makeFixture,realSourceFactory,canonical,REPOSITORY,REPOSITORY_ID,OWNER_ID,HEAD,SOURCE}=require('./formal-g1n-fixture.cjs');
const ROOT=path.resolve(__dirname,'../..');
const ROLES=['gate','stop-and-fix','cs2','actor','iaa','self-modification'];
function legacyEnvironment(){
  const result=spawnSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'});assert.equal(result.status,0);const base=result.stdout.trim();
  const dir='C:\\Users\\Johan\\Codex-Work\\ISMS-Free-Checks-20261203\\pit-gates-20261209\\g1n-qa-20261210';fs.mkdirSync(dir,{recursive:true});const file=path.join(fs.mkdtempSync(path.join(dir,'legacy-event-')),'event.json');
  fs.writeFileSync(file,canonical({repository:{id:REPOSITORY_ID,full_name:REPOSITORY,owner:{id:OWNER_ID,login:'APGI-cmy'}},pull_request:{number:2090,state:'open',head:{sha:HEAD},base:{sha:base,ref:'main',repo:{id:REPOSITORY_ID,full_name:REPOSITORY}}}}));
  return {...process.env,GITHUB_EVENT_NAME:'pull_request_target',GITHUB_EVENT_PATH:file,GITHUB_REPOSITORY:REPOSITORY,GITHUB_SHA:base,GITHUB_WORKFLOW_SHA:base,GITHUB_WORKSPACE:ROOT,FORMAL_GATE_READ_TOKEN:'',GITHUB_TOKEN:'',GH_TOKEN:''};
}
test('actual protected selector default is legacy, preserving genuine evaluator failures for all six roles',()=>{
  const env=legacyEnvironment();
  for(const role of ROLES){
    const direct=spawnSync(process.execPath,[path.join(__dirname,'formal-evidence.cjs'),'--role',role],{cwd:ROOT,env,encoding:'utf8'});
    const routed=spawnSync(process.execPath,[path.join(__dirname,'formal-g1n-source.cjs'),'--role',role],{cwd:ROOT,env,encoding:'utf8'});
    assert.notEqual(direct.status,0);assert.equal(routed.status,direct.status);assert.equal(routed.stdout,direct.stdout);assert.equal(routed.stderr,direct.stderr,'legacy delegation preserves the real evidence rejection');
  }
});
test('untrusted environment mode cannot enable native routing over protected legacy default',()=>{
  const env=legacyEnvironment(),role='gate',direct=spawnSync(process.execPath,[path.join(__dirname,'formal-evidence.cjs'),'--role',role],{cwd:ROOT,env,encoding:'utf8'});
  const routed=spawnSync(process.execPath,[path.join(__dirname,'formal-g1n-source.cjs'),'--role',role],{cwd:ROOT,env:{...env,FORMAL_G1N_MODE:'native-v1',G1N_MODE:'native-v1',G1N_CONFIG:'forged'},encoding:'utf8'});
  assert.equal(routed.status,direct.status);assert.equal(routed.stderr,direct.stderr);
});
test('router rejects caller-selected config or mode instead of falling back after invalidity',async()=>{
  const f=makeFixture(),source=require('./formal-g1n-source.cjs');
  await assert.rejects(()=>source.routeSource({role:'gate',environment:f.sourceEnvironment(),fetchImpl:f.fetchImpl,config:f.config,mode:'native-v1'}),error=>/^G1[NR]_/.test(error.code));
});
test('native source router rejects mismatched actual protected checkout before any HTTP proof',async()=>{const f=makeFixture({sourceFactory:realSourceFactory}),environment=f.sourceEnvironment();environment.GITHUB_SHA=SOURCE;environment.GITHUB_WORKFLOW_SHA=SOURCE;await assert.rejects(()=>require('./formal-g1n-source.cjs').routeSource({role:'gate',environment,fetchImpl:f.fetchImpl}),error=>error.code==='G1N_PROTECTED_CHECKOUT');assert.equal(f.requests.length,0);});
for(const args of [['--mode','native-v1'],['--role','gate','--config','untrusted.json'],['--role','unknown']])test('source CLI rejects unapproved arguments '+args.join(' '),()=>{
  const result=spawnSync(process.execPath,[path.join(__dirname,'formal-g1n-source.cjs'),...args],{cwd:ROOT,env:legacyEnvironment(),encoding:'utf8'});assert.equal(result.status,1);assert.match(result.stderr,/G1N_/);
});
test('protected workflow routing preserves pinned base checkout and objective checks',()=>{
  const merge=fs.readFileSync(path.join(ROOT,'.github/workflows/merge-gate-interface.yml'),'utf8'),audit=fs.readFileSync(path.join(ROOT,'.github/workflows/agent-contract-audit.yml'),'utf8'),format=fs.readFileSync(path.join(ROOT,'.github/workflows/agent-contract-format-gate.yml'),'utf8');
  assert.match(merge,/formal-g1n-source\.cjs --role gate/);assert.match(merge,/formal-g1n-source\.cjs --role stop-and-fix/);assert.match(audit,/formal-g1n-source\.cjs --role iaa/);
  for(const body of [merge,audit,format]){assert.match(body,/ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);assert.match(body,/persist-credentials: false/);assert.doesNotMatch(body,/G1N_MODE:|FORMAL_G1N_MODE:|--mode native/);}
  assert.match(merge,/validate-scope-to-diff|Scope-to-Diff|scope-to-diff/);assert.match(format,/yaml\.safe_load|CORE-001/);assert.match(audit,/git diff/);
});
test('host import never starts listeners, reads keys or publishes checks',()=>{
  const file=path.join(__dirname,'formal-g1n-host.cjs'),result=spawnSync(process.execPath,['-e','globalThis.fetch=()=>{throw new Error("unexpected network on import")};require('+JSON.stringify(file)+');'],{cwd:ROOT,encoding:'utf8',timeout:2000});assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,'');
});
test('unprovisioned host refuses activation shortcut before a listener or credential',()=>{
  const result=spawnSync(process.execPath,[path.join(__dirname,'formal-g1n-host.cjs'),'--activate'],{cwd:ROOT,encoding:'utf8',timeout:2000});assert.equal(result.status,1);assert.match(result.stderr,/G1N_/);
});
