'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync,execFileSync}=require('node:child_process');
const evidence=require('./formal-g1n-evidence.cjs');
const controls=require('./formal-g1n-controls.cjs');
const runtime=require('./formal-g1n-runtime.cjs');
const {ReadOnlyGitHubApi}=require('./formal-release-guard.cjs');
const {core,fail}=evidence;
const ROLES=['gate','stop-and-fix','cs2','actor','iaa','self-modification'];
const SELECTOR='.github/formal-g1n-policy.json';
function localSelector(environment){
  const options={cwd:environment.GITHUB_WORKSPACE||process.cwd(),maxBuffer:core.MAX_BYTES,stdio:['ignore','pipe','pipe']};let bytes;try{const tree=execFileSync('git',['ls-tree',environment.GITHUB_SHA,'--',SELECTOR],options).toString('utf8');if(!tree)return null;if(!/^100644 blob [a-f0-9]{40}\t\.github\/formal-g1n-policy\.json\n$/.test(tree))fail('G1N_PROTECTED_SELECTOR');bytes=execFileSync('git',['show',environment.GITHUB_SHA+':'+SELECTOR],options);}catch{fail('G1N_PROTECTED_CHECKOUT');}
  const selector=core.parseCanonical(bytes);core.exact(selector,['schema','mode','enrollment']);if(selector.schema!=='apgi-g1n-selector-v1')fail('G1N_PROTECTED_SELECTOR');return selector.mode===null&&selector.enrollment===null?null:selector;
}
async function routeSource(input){
  try{
    core.exact(input,['role',...(Object.hasOwn(input,'environment')?['environment']:[]),...(Object.hasOwn(input,'fetchImpl')?['fetchImpl']:[])]);if(!ROLES.includes(input.role))fail('G1N_SOURCE_ROLE');const environment=input.environment||process.env;
    if(environment.GITHUB_EVENT_NAME!=='pull_request_target'||environment.GITHUB_REPOSITORY!==core.REPOSITORY||!core.sha(environment.GITHUB_SHA)||environment.GITHUB_WORKFLOW_SHA!==environment.GITHUB_SHA)fail('G1N_SOURCE_EVENT');
    const checkout=execFileSync('git',['rev-parse','HEAD'],{cwd:environment.GITHUB_WORKSPACE||process.cwd(),encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();if(checkout!==environment.GITHUB_SHA)fail('G1N_PROTECTED_CHECKOUT');
    const event=JSON.parse(fs.readFileSync(environment.GITHUB_EVENT_PATH,'utf8')),pr=event.pull_request;if(event.repository?.id!==core.REPOSITORY_ID||event.repository.full_name!==core.REPOSITORY||event.repository.owner?.id!==core.OWNER_ID||pr?.base?.sha!==environment.GITHUB_SHA||pr.base.ref!=='main'||pr.base.repo?.id!==core.REPOSITORY_ID||!core.positive(pr.number)||!core.sha(pr.head?.sha))fail('G1N_SOURCE_EVENT_IDENTITY');
    const api=new ReadOnlyGitHubApi({token:environment.FORMAL_GATE_READ_TOKEN,fetchImpl:input.fetchImpl});
    // Selector is always the immutable target base, never candidate/environment bytes.
    const bytes=await controls.readFile({api,config:{core:{repository:core.REPOSITORY}},commit:pr.base.sha,file:SELECTOR}),selector=core.parseCanonical(bytes),config=controls.materializeSelector(selector,pr.base.sha,bytes);
    const bundleOrigin=new URL(config.identityAudience).origin,subject={repositoryId:core.REPOSITORY_ID,pr:pr.number,head:pr.head.sha,base:pr.base.sha,source:pr.base.sha,registrySha256:config.core.registrySha256,canonSha256:config.core.canonSha256,buildSha256:config.core.buildSha256,jobId:config.core.jobId,waveId:config.core.waveId};core.validateSubject(subject,config.core);
    // Exact subject field conventions come from the trusted signed packet, then bind event identity.
    const response=await controls.publicJSON({origin:bundleOrigin,path:'/v1/g1n/evidence',query:{subject:core.hash(subject)},fetchImpl:input.fetchImpl});core.exact(response.value,['schema','bundle','control']);if(response.value.schema!=='apgi-g1n-source-packet-v1')fail('G1N_SOURCE_PACKET');
    const bundleBytes=Buffer.from(core.canonical(response.value.bundle)),controlBytes=Buffer.from(core.canonical(response.value.control)),actual=runtime.subjectFor(bundleBytes,config);if(core.hash(actual)!==core.hash(subject))fail('G1N_SOURCE_PACKET_SUBJECT');
    const native=await controls.observeNative({api,config,subject:actual,phase:'held'}),b=(await runtime.checkSet(api,config,actual,['assurance']))[0],packet=await controls.loadPacket({api,config,bundleBytes,controlBytes,subject:actual,native,admittedAt:b.certificate.admittedAt});if(packet.purpose!=='closed-commissioning'||packet.bundleDigest!==b.certificate.bundleDigest)fail('G1N_SOURCE_COMMISSION');
    await runtime.checkpointPair({config,packet,fetchImpl:input.fetchImpl,now:controls.providerClock(api),minimum:b.certificate.providerSequence});await runtime.verifyHealth({config,packet,check:b.check,fetchImpl:input.fetchImpl,now:controls.providerClock(api)});
    // Contract edits still require the separate precise actor path; no role-name inference.
    const changed=await api.list('/repos/'+core.REPOSITORY+'/pulls/'+actual.pr+'/files',null);if(changed.length!==native.pr.changed_files||changed.some(row=>typeof row.filename!=='string'||row.filename.startsWith('.github/agents/')||typeof row.previous_filename==='string'&&row.previous_filename.startsWith('.github/agents/')))fail('G1N_PROTECTED_CONTRACT_AUTHORITY');
    const after=await controls.observeNative({api,config,subject:actual,phase:'held'});if(after.nativeDigest!==native.nativeDigest)fail('G1N_SOURCE_CHANGED');const finalB=(await runtime.checkSet(api,config,actual,['assurance']))[0];if(runtime.checkDigest(finalB.check)!==runtime.checkDigest(b.check))fail('G1N_SOURCE_B_CHANGED');await runtime.checkpointPair({config,packet,fetchImpl:input.fetchImpl,now:controls.providerClock(api),minimum:b.certificate.providerSequence});await runtime.verifyHealth({config,packet,check:finalB.check,fetchImpl:input.fetchImpl,now:controls.providerClock(api)});await controls.loadPacket({api,config,bundleBytes,controlBytes,subject:actual,native:after,admittedAt:b.certificate.admittedAt});return {role:input.role,accepted:true,basis:'authenticated-independent-runtime',headSha:actual.head,baseSha:actual.base,...runtime.closed()};
  }catch(error){throw runtime.typed(error,'G1N_SOURCE_REFUSED');}
}
async function main(){
  if(process.argv.length!==4||process.argv[2]!=='--role'||!ROLES.includes(process.argv[3]))fail('G1N_SOURCE_ARGUMENTS');
  const environment=process.env;if(!core.sha(environment.GITHUB_SHA))fail('G1N_SOURCE_EVENT');
  const head=execFileSync('git',['rev-parse','HEAD'],{cwd:environment.GITHUB_WORKSPACE||process.cwd(),encoding:'utf8'}).trim();if(head!==environment.GITHUB_SHA)fail('G1N_PROTECTED_CHECKOUT');
  if(localSelector(environment)===null){const result=spawnSync(process.execPath,[path.join(__dirname,'formal-evidence.cjs'),'--role',process.argv[3]],{cwd:environment.GITHUB_WORKSPACE||process.cwd(),env:environment,encoding:'utf8'});process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');process.exitCode=result.status??1;return;}
  console.log(JSON.stringify(await routeSource({role:process.argv[3]})));
}
if(require.main===module)main().catch(error=>{console.error('::error::'+runtime.typed(error,'G1N_SOURCE_REFUSED').code);process.exitCode=1;});
module.exports={routeSource};
