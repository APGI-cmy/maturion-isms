'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {check,allowed,changedFiles,IMMUTABLE_PROJECT_FIELDS}=require('./deployment-preflight.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const baseline=require('./deployment-baseline-20261210.json');
const NOW=Date.parse('2026-12-10T07:00:00Z');
function fixture(){const x=structuredClone(baseline);x.checked_at_utc='2026-12-10T06:55:00Z';x.render.recorded_at_utc=x.checked_at_utc;
  for(const p of x.vercel)p.commandForIgnoringBuildStep='exit 0';for(const s of x.render.services){s.autoDeployTrigger='Off';s.repositoryUrl='https://github.com/APGI-cmy/maturion-isms';}
  for(const w of x.github_deployment_workflows)w.state='disabled_manually';x.installation_checks={no_pending_provider_deployments:true,no_repo_ignore_command_override:true,operator_dispatch_freeze:true};return x;}
test('current provider observations fail closed: interlocks have not been applied',()=>{assert.equal(check(baseline,['.github/scripts/formal-publisher.cjs'],NOW).offline_consistent,false);});
test('synthetic complete interlock proof remains offline and never authorizes merge',()=>{const r=check(fixture(),['.github/scripts/formal-publisher.cjs'],NOW);assert.deepEqual(r,{offline_consistent:true,live_authority:false,merge_authorized:false,errors:[]});});
for(const [name,mutate] of [
  ['stale observations',x=>{x.checked_at_utc='2026-12-09T06:55:00Z';}],
  ['future observations',x=>{x.checked_at_utc='2026-12-11T06:55:00Z';}],
  ['missing Render timestamp',x=>{delete x.render.recorded_at_utc;}],
  ['main advanced',x=>{x.pr2090.base_sha='a'.repeat(40);}],
  ['wrong repository',x=>{x.vercel[0].link.repoId=1;}],
  ['changed Vercel production',x=>{x.vercel[0].production_target.id='moved';}],
  ['Vercel still builds',x=>{x.vercel[0].commandForIgnoringBuildStep='exit 1';}],
  ['duplicate Vercel project',x=>{x.vercel[0]=x.vercel[1];}],
  ['Render still deploys',x=>{x.render.services[0].autoDeployTrigger='On Commit';}],
  ['Render live SHA changed',x=>{x.render.services[0].liveCommitSha='a'.repeat(40);}],
  ['Render service missing',x=>{x.render.services.pop();}],
  ['deployment workflow enabled',x=>{x.github_deployment_workflows[0].state='active';}],
  ['diagnosis deployment workflow missing',x=>{x.github_deployment_workflows=x.github_deployment_workflows.filter(w=>!w.path.endsWith('mmm-live-dashboard-diagnosis.yml'));}],
  ['no queue check',x=>{delete x.installation_checks.no_pending_provider_deployments;}],
  ['repository ignore override',x=>{x.installation_checks.no_repo_ignore_command_override=false;}],
  ['no dispatch freeze',x=>{x.installation_checks.operator_dispatch_freeze=false;}],
  ['already merged',x=>{x.pr2090.merged=true;}],
])test('reject '+name,()=>{const x=fixture();mutate(x);assert.equal(check(x,['.github/scripts/formal-publisher.cjs'],NOW).offline_consistent,false);});
for(const file of ['apps/mat-ai-gateway/main.py','package-lock.json','vercel.json','render.yaml','.github/workflows/codeql.yml','.github/workflows/deploy-pit-vercel.yml','docs/security/activation/pr2090/../outside.md'])test('reject scope '+file,()=>assert.equal(allowed(file),false));

for(const field of IMMUTABLE_PROJECT_FIELDS)for(const remove of [false,true])test(`reject ${remove?'missing':'changed'} Vercel ${field}`,()=>{
  const observed=fixture();if(remove)delete observed.vercel[0][field];else observed.vercel[0][field]={unreviewed:true};
  assert.equal(check(observed,['.github/scripts/formal-publisher.cjs'],NOW).offline_consistent,false);
});
test('reject unverified Render repository URL',()=>{const observed=fixture();delete observed.render.services[0].repositoryUrl;assert.equal(check(observed,['.github/scripts/formal-publisher.cjs'],NOW).offline_consistent,false);});
test('an app renamed into the allowed docs directory cannot evade the actual Git scope guard',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'isms-deploy-scope-'));
  const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  const commit=()=>{git(['add','--all']);git(['-c','core.hooksPath=','-c','user.name=Scope fixture','-c','user.email=scope@example.invalid','commit','-qm','fixture']);return git(['rev-parse','HEAD']);};
  try{
    git(['init','-q']);git(['config','core.autocrlf','false']);fs.mkdirSync(path.join(root,'apps/example'),{recursive:true});fs.writeFileSync(path.join(root,'apps/example/app.js'),'production source\n');const base=commit();
    fs.mkdirSync(path.join(root,'docs/security/activation/pr2090'),{recursive:true});fs.renameSync(path.join(root,'apps/example/app.js'),path.join(root,'docs/security/activation/pr2090/copied.js'));const head=commit();
    const files=changedFiles(root,base,head);assert.ok(files.includes('apps/example/app.js'));assert.ok(files.includes('docs/security/activation/pr2090/copied.js'));
    assert.equal(check(fixture(),files,NOW).offline_consistent,false);
  }finally{assert.equal(path.dirname(path.resolve(root)),path.resolve(os.tmpdir()));assert.match(path.basename(root),/^isms-deploy-scope-/);fs.rmSync(root,{recursive:true,force:true});}
});
