'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const helper=require('./prepare-formal-gate-data.cjs');
function git(root,args,options={}){return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],...options}).trim();}
function write(root,name,value){const target=path.join(root,...name.split('/'));fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,value);}
function commit(root,message){git(root,['add','--all']);git(root,['-c','core.hooksPath=','-c','user.name=Gate fixture','-c','user.email=gate@example.invalid','commit','-qm',message]);return git(root,['rev-parse','HEAD']);}
function fixture(change){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'isms-formal-data-'));
  git(root,['init','-q','-b','main']);git(root,['config','core.autocrlf','false']);
  write(root,'.github/scripts/trusted.cjs','base executable');write(root,'governance/canon/POLICY.md','base canon');
  write(root,'governance/sync_state.json','{"source":"base"}');write(root,'governance/CANON_INVENTORY.json','{"canons":[]}');
  write(root,'.agent-admin/control/schemas/check.json','{"policy":"base"}');
  write(root,'.agent-admin/assurance/old.md','stale proof');write(root,'PREHANDOVER_PROOF.md','stale root proof');
  write(root,'.agent-workspace/reviewer/knowledge/POLICY.md','base knowledge');
  const baseSha=commit(root,'base');
  write(root,'.github/scripts/trusted.cjs','throw new Error("Untrusted head must not run")');
  write(root,'governance/canon/POLICY.md','head self approval');write(root,'.agent-admin/control/schemas/check.json','{"policy":"head"}');
  write(root,'.agent-workspace/reviewer/knowledge/POLICY.md','head knowledge');
  fs.unlinkSync(path.join(root,'.agent-admin/assurance/old.md'));fs.unlinkSync(path.join(root,'PREHANDOVER_PROOF.md'));
  write(root,'.agent-admin/assurance/pr.md','genuine candidate data');write(root,'.github/agents/api-builder.md','candidate contract data');
  write(root,'.agent-workspace/reviewer/memory/session.md','candidate session data');
  if(change)change(root);
  const headSha=commit(root,'head');git(root,['checkout','-q','--detach',baseSha]);
  return {root,options:{repoRoot:root,repository:'APGI-cmy/maturion-isms',prNumber:'2089',headSha,baseSha,baseRef:'main'}};
}
function clean(root){const resolved=path.resolve(root);assert.equal(path.dirname(resolved),path.resolve(os.tmpdir()));assert.ok(path.basename(resolved).startsWith('isms-formal-data-'));fs.rmSync(resolved,{recursive:true,force:true});}

test('metadata and branch validation reject every ASCII control code without rejecting ordinary paths',()=>{
  const valid={repository:'APGI-cmy/maturion-isms',prNumber:'2089',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),baseRef:'main'};
  for(const code of [...Array(32).keys(),127]){
    assert.throws(()=>helper.safePath('proof/'+String.fromCharCode(code)+'.md'));
    assert.throws(()=>helper.validateIdentity({...valid,baseRef:'main'+String.fromCharCode(code)+'branch'}));
  }
  assert.throws(()=>helper.validateIdentity({...valid,baseRef:'main branch'}));
  assert.equal(helper.safePath('proof/ordinary name.md'),'proof/ordinary name.md');
  assert.doesNotThrow(()=>helper.validateIdentity(valid));
});
test('projection uses exact head evidence and removes stale base proofs without head execution',()=>{
  const {root,options}=fixture();try{
    const result=helper.prepareSnapshot(options);assert.equal(result.headSha,options.headSha);assert.equal(result.metadataFiles,3);
    assert.equal(fs.readFileSync(path.join(root,'.agent-admin/assurance/pr.md'),'utf8'),'genuine candidate data');
    assert.equal(fs.existsSync(path.join(root,'.agent-admin/assurance/old.md')),false);assert.equal(fs.existsSync(path.join(root,'PREHANDOVER_PROOF.md')),false);
    assert.equal(fs.readFileSync(path.join(root,'.github/scripts/trusted.cjs'),'utf8'),'base executable');
    assert.equal(fs.readFileSync(path.join(root,'governance/canon/POLICY.md'),'utf8'),'base canon');
    assert.equal(fs.readFileSync(path.join(root,'.agent-admin/control/schemas/check.json'),'utf8'),'{"policy":"base"}');
    assert.equal(fs.readFileSync(path.join(root,'.agent-workspace/reviewer/knowledge/POLICY.md'),'utf8'),'base knowledge');
    assert.equal(git(root,['rev-parse','HEAD']),options.headSha);
    assert.match(git(root,['diff','--name-only','origin/main...HEAD']),/\.github\/scripts\/trusted\.cjs/);
  }finally{clean(root);}
});
test('projection refuses a non-base working copy before replacing metadata',()=>{
  const {root,options}=fixture();try{git(root,['checkout','-q','--detach',options.headSha]);assert.throws(()=>helper.prepareSnapshot(options),/protected event base/);}finally{clean(root);}
});
for(const limits of [{files:2},{fileBytes:4},{totalBytes:8}])test(`metadata limits fail closed: ${Object.keys(limits)[0]}`,()=>{
  const {root,options}=fixture();try{assert.throws(()=>helper.prepareSnapshot({...options,limits:{...helper.LIMITS,...limits}}),/limit exceeded/);assert.equal(git(root,['rev-parse','HEAD']),options.baseSha);assert.equal(fs.readFileSync(path.join(root,'PREHANDOVER_PROOF.md'),'utf8'),'stale root proof');}finally{clean(root);}
});
test('Git symlink evidence is rejected without following its target',()=>{
  const {root,options}=fixture(root=>{
    const blob=git(root,['hash-object','-w','--stdin'],{input:'../../outside.md'});
    git(root,['update-index','--add','--cacheinfo',`120000,${blob},.agent-admin/assurance/link.md`]);
  });try{
    // fixture commit's git add cannot retain index-only path; build the symlink tree directly.
    const blob=git(root,['hash-object','-w','--stdin'],{input:'../../outside.md'});
    git(root,['read-tree',options.headSha]);git(root,['update-index','--add','--cacheinfo',`120000,${blob},.agent-admin/assurance/link.md`]);
    const tree=git(root,['write-tree']);const bad=git(root,['-c','user.name=Gate fixture','-c','user.email=gate@example.invalid','commit-tree',tree,'-p',options.headSha],{input:'symlink fixture'});
    assert.throws(()=>helper.prepareSnapshot({...options,headSha:bad}),/Non-regular metadata/);
  }finally{clean(root);}
});
test('candidate YAML is extracted as bounded data without replacing trusted policy files',()=>{
  const {root,options}=fixture(root=>write(root,'.github/workflows/head.yml','name: [unterminated\n'));
  const output=fs.mkdtempSync(path.join(os.tmpdir(),'isms-formal-data-yaml-'));
  try{
    const result=helper.extractCandidateYaml({repoRoot:root,headSha:options.headSha,destination:output});
    assert.equal(result.yamlFiles,1);assert.equal(fs.readFileSync(path.join(output,'.github/workflows/head.yml'),'utf8'),'name: [unterminated\n');
    assert.equal(fs.existsSync(path.join(root,'.github/workflows/head.yml')),false);
    assert.equal(fs.readFileSync(path.join(root,'governance/canon/POLICY.md'),'utf8'),'base canon');
  }finally{clean(root);clean(output);}
});
test('oversized YAML blobs fail before writing a partial data snapshot',()=>{
  const {root,options}=fixture(root=>write(root,'.github/workflows/head.yml','name: candidate\n'));
  const output=fs.mkdtempSync(path.join(os.tmpdir(),'isms-formal-data-yaml-'));
  try{assert.throws(()=>helper.extractCandidateYaml({repoRoot:root,headSha:options.headSha,destination:output,limits:{...helper.LIMITS,fileBytes:4}}),/YAML data limit/);assert.equal(fs.readdirSync(output).length,0);}finally{clean(root);clean(output);}
});
test('yamllint nonzero status blocks even when diagnostics contain no error keyword',()=>{
  const {root,options}=fixture(root=>write(root,'.github/workflows/head.yml','name: [unterminated\n'));
  const tools=fs.mkdtempSync(path.join(os.tmpdir(),'isms-formal-data-tools-'));
  try{
    fs.writeFileSync(path.join(tools,'yamllint'),'#!/usr/bin/env bash\nif [ "$1" = "--version" ]; then echo "yamllint 1.38.0"; exit 0; fi\nprintf "diagnostic without magic keyword\\n"\nexit 23\n',{mode:0o700});
    const posix=name=>process.platform==='win32'?name.replace(/^([a-z]):/i,(_,drive)=>'/'+drive.toLowerCase()).replace(/\\/g,'/'):name;
    const env={};for(const name of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','TEMP','TMP','HOME','USERPROFILE'])if(process.env[name])env[name]=process.env[name];
    env.PATH=posix(tools)+':'+posix(path.dirname(process.execPath))+':'+(env.PATH||env.Path||'');
    env.GATE_PR_HEAD_SHA=options.headSha;env.TMPDIR=posix(tools);
    const result=require('node:child_process').spawnSync(process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'bash',['--noprofile','--norc',posix(path.join(__dirname,'validate-yaml.sh'))],{cwd:root,env,encoding:'utf8'});
    assert.notEqual(result.status,0);assert.match(result.stdout,/diagnostic without magic keyword/);assert.match(result.stdout,/YAML validation failed/);
  }finally{clean(root);clean(tools);}
});
for(const name of ['sync_state.json','CANON_INVENTORY.json'])test(`alignment rejects malformed head ${name} while base JSON stays valid`,()=>{
  const {root,options}=fixture(root=>write(root,'governance/'+name,'{"unfinished":'));
  try{
    assert.throws(()=>helper.validateCandidateJson({repoRoot:root,headSha:options.headSha}));
    assert.doesNotThrow(()=>JSON.parse(fs.readFileSync(path.join(root,'governance',name),'utf8')));
    const text=fs.readFileSync(path.join(__dirname,'../workflows/merge-gate-interface.yml'),'utf8');
    assert.match(text,/name: Check Governance Artifact Integrity[\s\S]*?GATE_PR_HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}[\s\S]*?run: node \.github\/scripts\/prepare-formal-gate-data\.cjs --json/);
  }finally{clean(root);}
});
test('valid exact-head alignment JSON passes without replacing protected files',()=>{
  const {root,options}=fixture(root=>write(root,'governance/sync_state.json','{"source":"candidate"}'));
  try{const result=helper.validateCandidateJson({repoRoot:root,headSha:options.headSha});assert.ok(result.documents.every(item=>item.present&&item.validity==='valid-json'));assert.equal(fs.readFileSync(path.join(root,'governance/sync_state.json'),'utf8'),'{"source":"base"}');assert.throws(()=>helper.validateCandidateJson({repoRoot:root,headSha:'f'.repeat(40)}),/Git operation failed/);}finally{clean(root);}
});
test('alignment explicitly reports optional absence and rejects oversized JSON',()=>{
  const {root,options}=fixture(root=>fs.unlinkSync(path.join(root,'governance/sync_state.json')));
  try{const result=helper.validateCandidateJson({repoRoot:root,headSha:options.headSha});assert.equal(result.documents.find(item=>item.path.endsWith('sync_state.json')).validity,'optional-absent');assert.throws(()=>helper.validateCandidateJson({repoRoot:root,headSha:options.headSha,limits:{...helper.LIMITS,fileBytes:4}}),/JSON data limit/);}finally{clean(root);}
});
test('candidate JSON rejects invalid UTF8 instead of accepting replacement characters',()=>{
  const {root,options}=fixture(root=>write(root,'governance/sync_state.json',Buffer.concat([Buffer.from('{"a":"'),Buffer.from([255]),Buffer.from('"}')])));
  try{assert.throws(()=>helper.validateCandidateJson({repoRoot:root,headSha:options.headSha}));}finally{clean(root);}
});
test('wrong preinstalled yamllint cannot lint or approve the candidate',()=>{
  const {root,options}=fixture(root=>write(root,'.github/workflows/head.yml','name: safe\n'));
  const tools=fs.mkdtempSync(path.join(os.tmpdir(),'isms-formal-data-tools-'));
  try{
    fs.writeFileSync(path.join(tools,'yamllint'),'#!/usr/bin/env bash\nif [ "$1" = "--version" ]; then echo "yamllint 0.0.0"; exit 0; fi\ntouch "$UNVERIFIED_LINT_SENTINEL"\nexit 0\n',{mode:0o700});
    fs.writeFileSync(path.join(tools,'python3'),'#!/usr/bin/env bash\necho "provisioning requested"\nexit 29\n',{mode:0o700});
    const posix=name=>process.platform==='win32'?name.replace(/^([a-z]):/i,(_,drive)=>'/'+drive.toLowerCase()).replace(/\\/g,'/'):name;
    const env={};for(const name of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','TEMP','TMP','HOME','USERPROFILE'])if(process.env[name])env[name]=process.env[name];
    env.PATH=posix(tools)+':'+posix(path.dirname(process.execPath))+':'+(env.PATH||env.Path||'');env.GATE_PR_HEAD_SHA=options.headSha;env.TMPDIR=posix(tools);env.UNVERIFIED_LINT_SENTINEL=posix(path.join(tools,'unverified-lint-ran'));
    const result=require('node:child_process').spawnSync(process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'bash',['--noprofile','--norc',posix(path.join(__dirname,'validate-yaml.sh'))],{cwd:root,env,encoding:'utf8'});
    assert.notEqual(result.status,0);assert.match(result.stdout,/provisioning requested/);assert.equal(fs.existsSync(path.join(tools,'unverified-lint-ran')),false);
  }finally{clean(root);clean(tools);}
});
for(const name of ['../escape.md','.agent-admin/assurance/../../escape.md','.agent-admin/assurance/a\\b.md','.agent-admin/assurance/NUL.md','.agent-admin/assurance/x./a.md'])test(`unsafe metadata path rejected: ${name}`,()=>assert.throws(()=>helper.safePath(name)));
test('public Git fetch binds canonical repository, PR ref and exact event head; token stays out of arguments',()=>{
  const calls=[];const options={repoRoot:'unused',repository:'APGI-cmy/maturion-isms',prNumber:'2089',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),baseRef:'main',token:'synthetic-test-token'};
  helper.fetchCandidate({...options,runGit:(cwd,args,config)=>{calls.push({args,config:config?{env:{...config.env}}:null});return args[0]==='rev-parse'?options.headSha+'\n':'';}});
  assert.ok(calls[0].args.includes('https://github.com/APGI-cmy/maturion-isms.git'));assert.ok(calls[0].args.includes('+refs/pull/2089/head:refs/formal-gate/pr-2089'));
  assert.equal(JSON.stringify(calls.map(c=>c.args)).includes(options.token),false);assert.equal(calls[0].config.env.FORMAL_GATE_READ_TOKEN,undefined);
  assert.ok(calls[0].config.env.GIT_CONFIG_VALUE_1.startsWith('AUTHORIZATION: basic '));
  assert.throws(()=>helper.fetchCandidate({...options,runGit:()=>options.baseSha}),/PR head changed/);
});
for(const change of [{repository:'evil.invalid/repo/extra'},{prNumber:'1;touch bad'},{headSha:'main'},{baseRef:'main; touch bad'},{baseRef:'../main'}])test(`invalid event identity fails before fetch: ${Object.keys(change)[0]}`,()=>{
  let called=false;assert.throws(()=>helper.fetchCandidate({repoRoot:'unused',repository:'APGI-cmy/maturion-isms',prNumber:'2089',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),baseRef:'main',...change,runGit:()=>{called=true;}}));assert.equal(called,false);
});
