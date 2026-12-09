'use strict';
// Trusted-base helper. Candidate blobs are data, never executable imports or scripts.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {TextDecoder}=require('node:util');
const LIMITS=Object.freeze({files:5000,fileBytes:1024*1024,totalBytes:64*1024*1024,treeBytes:8*1024*1024});
const DATA_PREFIXES=['assurance','builder-appointments','scope-declarations','prs','prehandover','evidence','rca','checkpoints','delegation-proofs','signoffs','owner-decisions'].map(name=>`.agent-admin/${name}/`).concat(['.agent-admin/control/delegation-orders/','.agent-admin/control/wave-reviews/']);
function hasControl(value,maximum){
  for(const character of value){const code=character.codePointAt(0);if(code<=maximum||code===127)return true;}
  return false;
}
function validateIdentity({repository,prNumber,headSha,baseSha,baseRef}){
  if(typeof repository!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repository))throw new Error('Invalid canonical repository');
  if(!/^[1-9][0-9]{0,9}$/.test(String(prNumber)))throw new Error('Invalid PR number');
  for(const sha of [headSha,baseSha])if(typeof sha!=='string'||!/^[a-f0-9]{40}$/.test(sha))throw new Error('Invalid commit identity');
  if(typeof baseRef!=='string'||!baseRef||baseRef.startsWith('-')||hasControl(baseRef,32)||/[\\:~^?*[\]]/.test(baseRef)||baseRef.includes('..')||baseRef.includes('@{'))throw new Error('Invalid base ref');
}
function safePath(name){
  if(typeof name!=='string'||!name||Buffer.byteLength(name)>1024||hasControl(name,31)||/[\\:]/.test(name))throw new Error('Invalid metadata path');
  const parts=name.split('/');
  if(parts.some(p=>!p||p==='.'||p==='..'||p.toLowerCase()==='.git'||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)))throw new Error('Unsafe metadata path');
  return name;
}
function isDataPath(name){
  if(!/\.(?:md|json|yaml|yml)$/i.test(name))return false;
  return DATA_PREFIXES.some(prefix=>name.startsWith(prefix))||
    /^\.agent-workspace\/[^/]+\/(?:memory|evidence)\//.test(name)||
    name.startsWith('.github/agents/')||
    /^SCOPE_DECLARATION(?:_[^/]*)?\.md$/.test(name)||/^PREHANDOVER[^/]*\.md$/.test(name);
}
function isDataRegion(name){return /^(?:\.agent-admin|\.agent-workspace|\.github\/agents)(?:\/|$)/.test(name)||isDataPath(name);}
function inside(root,name){const target=path.resolve(root,...safePath(name).split('/'));const relative=path.relative(root,target);if(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative))throw new Error('Metadata path escaped workspace');return target;}
function git(root,args,options={}){
  try{return execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:LIMITS.treeBytes,stdio:['ignore','pipe','pipe'],...options});}
  catch{throw new Error('Formal-gate Git operation failed');}
}
function fetchCandidate({repoRoot,repository,prNumber,headSha,baseSha,baseRef,token,runGit=git}){
  validateIdentity({repository,prNumber,headSha,baseSha,baseRef});
  const env={...process.env};
  for(const key of Object.keys(env))if(/^GIT_(?:CONFIG|TRACE|CURL|ASKPASS)|^FORMAL_GATE_READ_TOKEN$/.test(key))delete env[key];
  env.GIT_TERMINAL_PROMPT='0';env.GIT_CONFIG_COUNT='2';
  env.GIT_CONFIG_KEY_0='credential.helper';env.GIT_CONFIG_VALUE_0='';
  env.GIT_CONFIG_KEY_1='http.https://github.com/.extraheader';
  env.GIT_CONFIG_VALUE_1=token?'AUTHORIZATION: basic '+Buffer.from('x-access-token:'+token).toString('base64'):'';
  const ref=`refs/formal-gate/pr-${prNumber}`;
  try{
    runGit(repoRoot,['fetch','--no-tags','--no-recurse-submodules','--force',`https://github.com/${repository}.git`,`+refs/pull/${prNumber}/head:${ref}`],{env});
    if(runGit(repoRoot,['rev-parse','--verify',ref+'^{commit}']).trim()!==headSha)throw new Error('PR head changed during preparation');
  }finally{delete env.GIT_CONFIG_VALUE_1;}
}
function assertNoSymlinkParents(root,target){
  const relative=path.relative(root,target);let current=root;
  for(const part of relative.split(path.sep)){
    current=path.join(current,part);
    let stat;try{stat=fs.lstatSync(current);}catch(error){if(error.code==='ENOENT')continue;throw error;}
    if(stat.isSymbolicLink())throw new Error('Symlink in metadata workspace');
  }
}
function prepareSnapshot({repoRoot,repository,prNumber,headSha,baseSha,baseRef,limits=LIMITS}){
  validateIdentity({repository,prNumber,headSha,baseSha,baseRef});
  const root=fs.realpathSync(repoRoot);
  if(git(root,['rev-parse','--verify','HEAD']).trim()!==baseSha)throw new Error('Workspace is not the protected event base');
  let symbolic=false;try{symbolic=Boolean(execFileSync('git',['symbolic-ref','-q','HEAD'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim());}catch{/* A detached HEAD has no symbolic reference. */}
  if(symbolic)throw new Error('Formal preparation requires detached base checkout');
  git(root,['check-ref-format','refs/heads/'+baseRef]);
  git(root,['merge-base',baseSha,headSha]);
  const raw=git(root,['ls-tree','-rlz',headSha],{encoding:null,maxBuffer:limits.treeBytes});
  const rows=new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\0').filter(Boolean);
  const selected=[];let total=0;const caseNames=new Map();
  for(const row of rows){
    const split=row.indexOf('\t');if(split<0)throw new Error('Invalid Git tree metadata');
    const name=row.slice(split+1);
    if(isDataRegion(name)&&!/^100(?:644|755) blob /.test(row.slice(0,split)))throw new Error('Non-regular metadata entry');
    if(!isDataPath(name))continue;
    safePath(name);
    const match=/^(100644|100755) blob ([a-f0-9]{40}) +([0-9]+)$/.exec(row.slice(0,split));
    if(!match)throw new Error('Only regular metadata blobs are permitted');
    const size=Number(match[3]);total+=size;
    if(selected.length>=limits.files||size>limits.fileBytes||total>limits.totalBytes)throw new Error('Metadata projection limit exceeded');
    let prefix='';for(const segment of name.split('/')){prefix=prefix?prefix+'/'+segment:segment;const folded=prefix.toLowerCase();if(caseNames.has(folded)&&caseNames.get(folded)!==prefix)throw new Error('Case-colliding metadata paths');caseNames.set(folded,prefix);}
    const data=git(root,['cat-file','blob',match[2]],{encoding:null,maxBuffer:limits.fileBytes+1});
    if(data.length!==size)throw new Error('Blob size mismatch');
    selected.push({name,data});
  }
  // Clear every allowlisted base metadata file so deleted PR evidence cannot fall back.
  function clear(directory){
    for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
      if(entry.name==='.git')continue;
      const full=path.join(directory,entry.name);const relative=path.relative(root,full).split(path.sep).join('/');
      if(entry.isSymbolicLink()){if(isDataPath(relative)||DATA_PREFIXES.some(prefix=>prefix.startsWith(relative+'/')||relative.startsWith(prefix))||relative==='.agent-workspace'||relative==='.github/agents')throw new Error('Symlink in metadata workspace');continue;}
      if(entry.isDirectory()){
        if(DATA_PREFIXES.some(prefix=>prefix.startsWith(relative+'/')||relative.startsWith(prefix))||relative==='.agent-workspace'||relative.startsWith('.agent-workspace/')||relative==='.github'||relative==='.github/agents'||relative.startsWith('.github/agents/'))clear(full);
      }else if(isDataPath(relative)){const target=inside(root,relative);assertNoSymlinkParents(root,target);fs.unlinkSync(target);}
    }
  }
  clear(root);
  const digest=crypto.createHash('sha256');
  for(const {name,data} of selected){
    const target=inside(root,name);assertNoSymlinkParents(root,target);fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,data,{flag:'wx',mode:0o600});digest.update(name+'\0').update(crypto.createHash('sha256').update(data).digest());
  }
  // Move object refs, not the worktree: base executable files and policies stay untouched.
  git(root,['update-ref','refs/remotes/origin/'+baseRef,baseSha]);
  git(root,['update-ref','refs/heads/'+baseRef,baseSha]);
  git(root,['update-ref','--no-deref','HEAD',headSha,baseSha]);
  return {headSha,baseSha,metadataFiles:selected.length,metadataBytes:total,metadataSha256:digest.digest('hex')};
}
function extractCandidateYaml({repoRoot,headSha,destination,limits=LIMITS}){
  if(typeof headSha!=='string'||!/^[a-f0-9]{40}$/.test(headSha))throw new Error('Invalid YAML candidate identity');
  const root=fs.realpathSync(repoRoot);const output=fs.realpathSync(destination);
  const relative=path.relative(root,output);
  if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw new Error('YAML data must stay outside trusted workspace');
  if(fs.lstatSync(destination).isSymbolicLink()||fs.readdirSync(output).length)throw new Error('YAML destination must be a fresh regular directory');
  const raw=git(root,['ls-tree','-rlz',headSha],{encoding:null,maxBuffer:limits.treeBytes});
  const rows=new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\0').filter(Boolean);
  const blobs=[];let bytes=0;const seen=new Set();
  for(const row of rows){
    const split=row.indexOf('\t');if(split<0)throw new Error('Invalid YAML Git tree');
    const name=row.slice(split+1);if(!/^(?:\.github|governance)(?:\/|$)/.test(name))continue;
    const match=/^(100644|100755) blob ([a-f0-9]{40}) +([0-9]+)$/.exec(row.slice(0,split));
    if(!match)throw new Error('Only regular YAML source paths are permitted');
    if(!/\.ya?ml$/i.test(name))continue;safePath(name);
    const size=Number(match[3]);bytes+=size;
    if(blobs.length>=limits.files||size>limits.fileBytes||bytes>limits.totalBytes)throw new Error('YAML data limit exceeded');
    if(seen.has(name.toLowerCase()))throw new Error('Case-colliding YAML paths');seen.add(name.toLowerCase());
    const data=git(root,['cat-file','blob',match[2]],{encoding:null,maxBuffer:limits.fileBytes+1});
    if(data.length!==size)throw new Error('YAML blob size mismatch');blobs.push({name,data});
  }
  fs.mkdirSync(path.join(output,'.github'));fs.mkdirSync(path.join(output,'governance'));
  for(const {name,data} of blobs){const target=inside(output,name);assertNoSymlinkParents(output,target);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data,{flag:'wx',mode:0o600});}
  return {headSha,yamlFiles:blobs.length,yamlBytes:bytes};
}
const ALIGNMENT_JSON_PATHS=Object.freeze(['governance/sync_state.json','governance/CANON_INVENTORY.json']);
function validateCandidateJson({repoRoot,headSha,limits=LIMITS}){
  if(typeof headSha!=='string'||!/^[a-f0-9]{40}$/.test(headSha))throw new Error('Invalid JSON candidate identity');
  const root=fs.realpathSync(repoRoot);
  const raw=git(root,['ls-tree','-rlz',headSha,'--',...ALIGNMENT_JSON_PATHS],{encoding:null,maxBuffer:limits.treeBytes});
  const rows=new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\0').filter(Boolean);const found=new Map();let bytes=0;
  for(const row of rows){
    const split=row.indexOf('\t');if(split<0)throw new Error('Invalid JSON Git tree');
    const name=row.slice(split+1);if(!ALIGNMENT_JSON_PATHS.includes(name)||found.has(name))throw new Error('Unsupported JSON candidate path');
    const match=/^(100644|100755) blob ([a-f0-9]{40}) +([0-9]+)$/.exec(row.slice(0,split));if(!match)throw new Error('Only regular JSON blobs are permitted');
    const size=Number(match[3]);bytes+=size;if(size>limits.fileBytes||bytes>limits.totalBytes)throw new Error('JSON data limit exceeded');
    const data=git(root,['cat-file','blob',match[2]],{encoding:null,maxBuffer:limits.fileBytes+1});if(data.length!==size)throw new Error('JSON blob size mismatch');
    // Never copy candidate policy JSON into the trusted worktree or print its body.
    JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));found.set(name,true);
  }
  // Preserve the legacy optional-file behavior, but explicitly report absence.
  // A Git/tree/blob/read failure throws above; it is never treated as an absent file.
  return {headSha,documents:ALIGNMENT_JSON_PATHS.map(name=>({path:name,present:found.has(name),validity:found.has(name)?'valid-json':'optional-absent'}))};
}
if(require.main===module){
  try{
    if(process.argv[2]==='--json'){
      console.log(JSON.stringify(validateCandidateJson({repoRoot:process.cwd(),headSha:process.env.GATE_PR_HEAD_SHA})));
      process.exit(0);
    }
    if(process.argv[2]==='--yaml'){
      console.log(JSON.stringify(extractCandidateYaml({repoRoot:process.cwd(),headSha:process.env.GATE_PR_HEAD_SHA,destination:process.argv[3]})));
      process.exit(0);
    }
    const options={repoRoot:process.cwd(),repository:process.env.FORMAL_GATE_REPOSITORY,prNumber:process.env.FORMAL_GATE_PR_NUMBER,headSha:process.env.FORMAL_GATE_HEAD_SHA,baseSha:process.env.FORMAL_GATE_BASE_SHA,baseRef:process.env.FORMAL_GATE_BASE_REF,token:process.env.FORMAL_GATE_READ_TOKEN};
    fetchCandidate(options);delete options.token;delete process.env.FORMAL_GATE_READ_TOKEN;
    const result=prepareSnapshot(options);console.log(JSON.stringify(result));
  }catch{delete process.env.FORMAL_GATE_READ_TOKEN;console.error('::error::Trusted formal-gate data preparation failed; no authority result may be accepted.');process.exitCode=1;}
}
module.exports={validateIdentity,isDataPath,safePath,fetchCandidate,prepareSnapshot,extractCandidateYaml,validateCandidateJson,LIMITS};
