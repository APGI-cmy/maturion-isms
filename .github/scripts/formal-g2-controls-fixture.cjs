'use strict';
// Synthetic GitHub metadata fixtures only; never imported by production adapters.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const controls=require('./formal-g2-controls.cjs');
const design=require('../../docs/security/activation/pr2090/enforcement-design.cjs');
function fixture(){
  const now=Math.floor(Date.now()/1000)*1000,source='b'.repeat(40),head='a'.repeat(40),p=design.preview({appId:77777777,iaaId:200,iaaLogin:'independent-iaa'});
  const policy={schema_version:1,repository:'APGI-cmy/maturion-isms',repository_id:1108482416,cs2_user_id:253484265,codexadvisor_user_ids:[100],iaa_user_ids:[200],maximum_review_age_seconds:86400,allow_cs2_direct_agent_contract_action:true};
  const files=new Map(),config={repository:'APGI-cmy/maturion-isms',repositoryId:1108482416,ownerId:253484265,sourceSha:source,appId:77777777,installationId:999,iaaId:200,iaaLogin:'independent-iaa',canonSha256:controls.hash(Buffer.from('{"canons":[{}]}')),canaryPrNumber:2100,workflows:[],evidencePolicy:policy,nativeExpectedPayloads:{baseline:p.baseline_candidate,overlay:p.authoritative_overlay,custodyHeld:p.custody_held,custodyOwnerWindow:p.custody_owner_window},rulesetIds:{baseline:12682591,overlay:222,custody:333}};
  const put=(commit,file,data)=>files.set(commit+':'+file,Buffer.isBuffer(data)?data:Buffer.from(typeof data==='string'?data:JSON.stringify(data)));
  put(source,'.github/CODEOWNERS',p.codeowners_proposal.replace('# Exactly one independently appointed IAA; not an applied CODEOWNERS file.\n','# Exactly one independently appointed IAA.\n'));
  put(source,'.github/formal-evidence-policy.json',policy);put(source,'governance/CANON_INVENTORY.json','{"canons":[{}]}');
  const digest=controls.configDigest(config),cases=[];
  for(const id of [...design.read().required_hosted_proofs,'credential-inventory']){
    const file='.agent-admin/evidence/'+id+'.json';const value={schema:'apgi-g2-observation-v1',case_id:id,config_sha256:digest,source_sha:source,observed_at:new Date(now-120000).toISOString(),source_url:'https://github.com/APGI-cmy/maturion-isms/actions/runs/123'};
    const bytes=Buffer.from(JSON.stringify(value));put(head,file,bytes);cases.push({id,result:'observed-pass',artifact_path:file,artifact_sha256:controls.hash(bytes)});
  }
  const evidence={schema:'apgi-g2-control-evidence-v1',phase:'supervised-release',config_sha256:digest,source_sha:source,cases:cases.slice(0,-1),credential_inventory:cases.at(-1)};
  const evidencePath='.agent-admin/evidence/control.json',evidenceBytes=Buffer.from(JSON.stringify(evidence));put(head,evidencePath,evidenceBytes);
  config.controlRecord={prNumber:2200,headSha:head,reviewId:10,evidencePath,evidenceSha256:controls.hash(evidenceBytes)};
  const envelope={schema:'apgi-g2-controls-v1',repository_id:config.repositoryId,control_pr:2200,control_head:head,base_sha:source,config_sha256:digest,evidence_path:evidencePath,evidence_sha256:config.controlRecord.evidenceSha256,purpose:'supervised-release',expires_at:new Date(now+3600000).toISOString()};
  const reviews=[{id:10,user:{id:config.ownerId},state:'APPROVED',commit_id:head,submitted_at:new Date(now-60000).toISOString().replace('.000Z','Z'),body:JSON.stringify(envelope)}];
  const pr={number:2200,state:'open',head:{sha:head},base:{sha:source,ref:'main',repo:{id:config.repositoryId}}};
  const payloads=[config.nativeExpectedPayloads.baseline,config.nativeExpectedPayloads.overlay,config.nativeExpectedPayloads.custodyHeld];
  const repo={id:config.repositoryId,full_name:config.repository,private:false,visibility:'public',owner:{id:config.ownerId,type:'User'},default_branch:'main',allow_auto_merge:false};
  const collabs=[{id:config.ownerId,login:'APGI-cmy',permissions:{admin:true,push:true}},{id:200,login:'independent-iaa',type:'User',permissions:{admin:false,push:true}}];
  const edits=new Map(),calls=[],trees=new Map(),blobs=new Map();
  function build(){
    for(const commit of [source,head]){
      const paths=[...files].filter(([key])=>key.startsWith(commit+':')).map(([key,bytes])=>({parts:key.slice(41).split('/'),bytes}));
      function tree(rows){const entries=[],groups=new Map();for(const row of rows){if(row.parts.length===1){const object=Buffer.concat([Buffer.from('blob '+row.bytes.length+'\0'),row.bytes]),id=crypto.createHash('sha1').update(object).digest('hex');blobs.set(id,{sha:id,size:row.bytes.length,encoding:'base64',content:row.bytes.toString('base64')});entries.push({path:row.parts[0],type:'blob',mode:'100644',size:row.bytes.length,sha:id});}else{const name=row.parts[0];if(!groups.has(name))groups.set(name,[]);groups.get(name).push({parts:row.parts.slice(1),bytes:row.bytes});}}
        for(const [name,group]of groups)entries.push({path:name,type:'tree',mode:'040000',sha:tree(group)});
        const id=crypto.createHash('sha1').update(JSON.stringify(entries)).digest('hex');trees.set(id,{sha:id,truncated:false,tree:entries});return id;}
      trees.set(commit,{sha:commit,tree:{sha:tree(paths)}});
    }
  }
  build();
  const api={serverNow:now,async request(method,route){assert.equal(method,'GET');calls.push(route);if(edits.has(route))return {value:structuredClone(edits.get(route))};const prefix='/repos/'+config.repository;let value;
    if(route===prefix)value=repo;
    else if(route===prefix+'/git/ref/heads/main')value={object:{sha:source,type:'commit'}};
    else if(route===prefix+'/pulls/2200')value=pr;
    else if(route.startsWith(prefix+'/git/commits/'))value=trees.get(route.split('/').at(-1));
    else if(route.startsWith(prefix+'/git/trees/'))value=trees.get(route.split('/').at(-1));
    else if(route.startsWith(prefix+'/git/blobs/'))value=blobs.get(route.split('/').at(-1));
    else if(route.startsWith(prefix+'/rulesets/')){const index=Object.values(config.rulesetIds).indexOf(Number(route.split('/').at(-1)));value={id:Object.values(config.rulesetIds)[index],source_type:'Repository',source:config.repository,...payloads[index]};}
    else if(route===prefix+'/rules/branches/main')value=payloads.flatMap(payload=>payload.rules);
    else if(route===prefix+'/codeowners/errors?ref='+source)value={errors:[]};
    else throw new Error('Unexpected fixture GET: '+route);
    return {value:structuredClone(value)};
  },async list(route,key){assert.equal(key,null);calls.push(route);if(edits.has(route))return structuredClone(edits.get(route));if(route.endsWith('/reviews'))return structuredClone(reviews);if(route.includes('/rulesets?'))return payloads.map((p,index)=>({id:Object.values(config.rulesetIds)[index],target:p.target,enforcement:p.enforcement}));if(route.includes('/collaborators?'))return structuredClone(collabs);throw new Error('Unexpected fixture list');}};
  return {api,config,now,files,put,build,reviews,pr,repo,collabs,edits,calls,prefix:'/repos/'+config.repository};
}
module.exports={fixture};
