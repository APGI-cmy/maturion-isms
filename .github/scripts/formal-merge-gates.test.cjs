'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const bash=process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'bash';
function workflow(name){return fs.readFileSync(path.join(root,'.github/workflows',name),'utf8').replace(/\r\n/g,'\n');}
function job(text,id){const start=text.indexOf(`\n  ${id}:\n`);assert.ok(start>=0,`Missing ${id}`);const tail=text.slice(start+1);const end=tail.slice(1).search(/\n {2}[a-z][\w-]*:\n/);return end<0?tail:tail.slice(0,end+1);}
function shell(text,name){const start=text.indexOf(`- name: ${name}\n`);assert.ok(start>=0,`Missing step ${name}`);const tail=text.slice(start);const marker=tail.indexOf('run: |\n');assert.ok(marker>=0);const lines=tail.slice(marker+7).split('\n');const result=[];for(const line of lines){if(line.trim()&&!line.startsWith('          '))break;result.push(line.slice(10));}return result.join('\n');}
function execute(script,env={},cwd=root){const safeEnv={};for(const name of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','TEMP','TMP','HOME','USERPROFILE'])if(process.env[name])safeEnv[name]=process.env[name];return spawnSync(bash,['--noprofile','--norc','-e','-c',script],{cwd,encoding:'utf8',env:{...safeEnv,...env}});}
const files=['merge-gate-interface.yml','agent-contract-audit.yml','agent-contract-format-gate.yml','iaa-prebrief-gate.yml'];
for(const file of files)test(`${file} preserves the formal evaluator trust boundary`,()=>{
  const text=workflow(file);const formal=file!=='iaa-prebrief-gate.yml';
  assert.match(text,formal?/\n {2}pull_request_target:\n/:/\n {2}pull_request:\n/);
  if(formal){assert.doesNotMatch(text,/ref: \$\{\{ github\.event\.pull_request\.head/);assert.match(text,/ref: \$\{\{ github\.event\.pull_request\.base\.sha/);assert.equal((text.match(/run: node \.github\/scripts\/prepare-formal-gate-data\.cjs\n/g)||[]).length,(text.match(/uses: actions\/checkout@/g)||[]).length-1);const identity=job(text,'formal-source-identity');assert.match(identity,/id-token: write/);assert.match(identity,/ref: \$\{\{ github\.event\.pull_request\.base\.sha/);assert.match(identity,/run: node \.github\/scripts\/formal-publisher-identity\.cjs/);assert.doesNotMatch(identity,/prepare-formal-gate-data|FORMAL_GATE_APP_PRIVATE_KEY/);}
  const permissions=text.match(/^permissions:\n((?: {2}.+\n)+)/m)?.[1];assert.ok(permissions);assert.doesNotMatch(permissions,/: write/);
  for(const checkout of text.split(/uses: actions\/checkout@/).slice(1))assert.match(checkout.split(/\n {6}- name:/)[0],/persist-credentials: false/);
});
const audit=workflow('agent-contract-audit.yml');
const authority=job(audit,'authority-check');
const authorityShell=shell(authority,'Authority check');
function authorityRun(overrides={}){
  const env={DETECTION_RESULT:'success',CHANGES:'true',CS2_RESULT:'success',ACTOR_RESULT:'success',IAA_RESULT:'success',...overrides};
  // Substitute baseline expressions only to reproduce the previous production step.
  const source=authorityShell.replace(/\$\{\{ needs\.agent-contract-diff-report\.outputs\.agent_files_changed \}\}/g,env.CHANGES);
  return execute(source,env);
}
test('required authority status waits for every actual review and runs after failures',()=>{
  assert.match(authority,/if: always\(\)/);for(const id of ['agent-contract-diff-report','cs2-authorization-check','actor-authority-check','iaa-assurance-check'])assert.match(authority,new RegExp(`needs:[^\n]*${id}`));
});
test('authority succeeds when changed contracts pass all three reviews',()=>assert.equal(authorityRun().status,0));
test('authority allows no-change only after successful detection',()=>assert.equal(authorityRun({CHANGES:'false',CS2_RESULT:'skipped',ACTOR_RESULT:'skipped',IAA_RESULT:'skipped'}).status,0));
for(const result of ['failure','cancelled','skipped',''])test(`authority rejects ${result||'missing'} change detection`,()=>assert.notEqual(authorityRun({DETECTION_RESULT:result,CHANGES:''}).status,0));
for(const field of ['CS2_RESULT','ACTOR_RESULT','IAA_RESULT'])for(const result of ['failure','cancelled','skipped',''])test(`authority rejects ${field}=${result||'missing'} for changed contracts`,()=>assert.notEqual(authorityRun({[field]:result}).status,0));
test('authority rejects an unknown change classification',()=>assert.notEqual(authorityRun({CHANGES:'unknown'}).status,0));
for(const state of ['failure','cancelled','skipped',''])test(`format verdict rejects ${state||'missing'} change detection`,()=>{
  const source=shell(job(workflow('agent-contract-format-gate.yml'),'verdict'),'Evaluate final verdict').replace(/\$\{\{ needs\.detect-changes\.outputs\.agent_files_changed \}\}/g,'').replace(/\$\{\{ needs\.(?:yaml-validation|placeholder-check)\.result \}\}/g,'skipped');
  assert.notEqual(execute(source,{DETECTION_RESULT:state}).status,0);
});
test('PR text remains shell data in the classification step',()=>{
  const text=workflow('merge-gate-interface.yml');const source=shell(job(text,'classify-pr'),'Classify PR');
  assert.doesNotMatch(source,/\$\{\{\s*github\.event\.pull_request\.(?:head\.ref|base\.ref|title|body|labels)/);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'isms-gate-data-'));try{
    const output=path.join(dir,'output');const sentinel=path.join(dir,'executed');
    const branch=`feature/$(touch '${sentinel.replace(/\\/g,'/')}')`;
    const rendered=source.replace(/\$\{\{ contains\([^\n]*?\) \}\}/g,'false');
    const result=execute(rendered,{GATE_PR_HEAD_REF:branch,GATE_PR_BASE_REF:'main',GATE_PR_BASE_SHA:'HEAD',GATE_PR_HEAD_SHA:'HEAD',GITHUB_OUTPUT:output});
    assert.equal(result.status,0,result.stderr);assert.equal(fs.existsSync(sentinel),false);assert.match(fs.readFileSync(output,'utf8'),/pr_type=code/);
  }finally{const resolved=path.resolve(dir);assert.equal(path.dirname(resolved),path.resolve(os.tmpdir()));assert.ok(path.basename(resolved).startsWith('isms-gate-data-'));fs.rmSync(resolved,{recursive:true,force:true});}
});
test('read-only IAA notice never posts comments or claims formal assurance',()=>{
  const text=workflow('iaa-prebrief-gate.yml');assert.doesNotMatch(text,/github\.rest\.issues\.(?:create|update)Comment/);assert.match(text,/GITHUB_STEP_SUMMARY/);
});
test('candidate YAML validation cannot be replaced by narrative evidence',()=>{
  const source=shell(job(workflow('merge-gate-interface.yml'),'merge-gate-verdict'),'Validate YAML Syntax (BL-028)');
  assert.match(source,/bash \.github\/scripts\/validate-yaml\.sh/);assert.doesNotMatch(source,/check-evidence|skip_execution/);
});
function formatFixture(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'isms-gate-data-'));
  function git(args){const r=spawnSync('git',args,{cwd:dir,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();}
  git(['init','-q','-b','main']);git(['config','core.autocrlf','false']);
  const commit=()=>{git(['add','--all']);git(['-c','core.hooksPath=','-c','user.name=Gate fixture','-c','user.email=gate@example.invalid','commit','-qm','fixture']);return git(['rev-parse','HEAD']);};
  fs.writeFileSync(path.join(dir,'README.md'),'base');const base=commit();fs.mkdirSync(path.join(dir,'.github/agents'),{recursive:true});
  for(let n=0;n<61;n++)fs.writeFileSync(path.join(dir,'.github/agents',`agent-${String(n).padStart(2,'0')}.md`),'contract');
  const head=commit();return {dir,base,head};
}
for(const invalid of [false,true])test(`format detection ${invalid?'rejects an invalid commit':'retains contract changes after the fiftieth file'} under Actions bash -e`,()=>{
  const {dir,base,head}=formatFixture();try{
    const output=path.join(dir,'output');const source=shell(job(workflow('agent-contract-format-gate.yml'),'detect-changes'),'Detect changed agent contract files').replace(/\$\{\{ github\.event\.pull_request\.base\.sha \}\}/g,invalid?'0'.repeat(40):base).replace(/\$\{\{ github\.event\.pull_request\.head\.sha \}\}/g,head);
    const result=execute(source,{PR_LABELS:'',PR_BRANCH:'feature/test',GITHUB_OUTPUT:output},dir);
    if(invalid)assert.notEqual(result.status,0);else{assert.equal(result.status,0,result.stderr);assert.match(fs.readFileSync(output,'utf8'),/agent-60\.md/);}
  }finally{const resolved=path.resolve(dir);assert.equal(path.dirname(resolved),path.resolve(os.tmpdir()));assert.ok(path.basename(resolved).startsWith('isms-gate-data-'));fs.rmSync(resolved,{recursive:true,force:true});}
});
