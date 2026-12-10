'use strict';
// Test-only simulated provider. Private keys are generated per fixture in memory.
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../..');
const REPOSITORY='APGI-cmy/maturion-isms',REPOSITORY_ID=1108482416,OWNER_ID=253484265;
const SOURCE='a'.repeat(40),HEAD='b'.repeat(40),PR=2090;
const REGISTRY_PATH='docs/security/activation/pr2090/g1r-role-registry.json';
const BUILD_PATHS=['.github/scripts/formal-g1r-closed.cjs','.github/scripts/formal-g1r-evidence.cjs'];
function canonical(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
}
function hash(value){return crypto.createHash('sha256').update(Buffer.isBuffer(value)||typeof value==='string'?value:canonical(value)).digest('hex');}
function publicKey(pair){return pair.publicKey.export({format:'der',type:'spki'}).toString('base64');}
function fingerprint(encoded){return hash(Buffer.from(encoded,'base64'));}
function keypair(){return crypto.generateKeyPairSync('ed25519');}
function gitBlob(bytes){return crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');}
function repositoryBytes(file){return Buffer.from(fs.readFileSync(path.join(ROOT,file),'utf8').replace(/\r\n/g,'\n'));}
function makeFixture(edits={}){
  const now=Math.floor(Date.now()/1000)*1000,time=delta=>new Date(now+delta).toISOString();
  const pairs={root:keypair(),provider:keypair(),control:keypair(),producer:keypair(),iaa:keypair()};
  const key=(name,id)=>({id,publicKey:publicKey(pairs[name]),notBefore:time(-60000),expiresAt:time(7200000)});
  function privateFor(encoded){const pair=Object.values(pairs).find(item=>publicKey(item)===encoded);if(!pair)throw new Error('Fixture has no matching private key');return pair.privateKey;}
  function sign(kind,payload,encoded){return {schema:'apgi-g1r-'+kind+'-v1',payload:structuredClone(payload),signature:crypto.sign(null,Buffer.concat([Buffer.from('APGI-G1R/v1/'+kind+'\0'),Buffer.from(canonical(payload))]),privateFor(encoded)).toString('base64')};}
  const files=new Map(),contractPaths=['.github/agents/integration-builder.md','.github/agents/independent-assurance-agent.md'];
  for(const file of [...contractPaths,'governance/CANON_INVENTORY.json','.github/workflows/codeql.yml'])files.set(SOURCE+':'+file,repositoryBytes(file));
  for(const file of BUILD_PATHS)files.set(SOURCE+':'+file,Buffer.from('// frozen simulated deployment bytes for '+file+'\n'));
  const evidencePath='.agent-admin/assurance/g1r-test-review.md';
  files.set(HEAD+':'+evidencePath,Buffer.from('Independent semantic review fixture: candidate and known provenance inspected.\n'));
  const registry={repositoryId:REPOSITORY_ID,ownerId:OWNER_ID,notBefore:time(-60000),expiresAt:time(3600000),providerKey:key('provider','provider-custody'),ownerControlKey:key('control','owner-control-custody'),roles:[
    {agent:'integration-builder',contractPath:contractPaths[0],contractSha256:hash(files.get(SOURCE+':'+contractPaths[0])),key:key('producer','producer-key'),custodyId:'producer-custody'},
    {agent:'independent-assurance-agent',contractPath:contractPaths[1],contractSha256:hash(files.get(SOURCE+':'+contractPaths[1])),key:key('iaa','iaa-key'),custodyId:'iaa-custody'}
  ],providerOrigin:'https://attest.apgi.example',providerPath:'/v1/g1r/current',ledgerId:'provider-ledger-01',stateStoreId:'provider-durable-store-01'};
  if(edits.registry)edits.registry(registry);
  const registryEnvelope=sign('registry',registry,publicKey(pairs.root)),registryBytes=Buffer.from(canonical(registryEnvelope));
  files.set(SOURCE+':'+REGISTRY_PATH,registryBytes);
  const build=Object.fromEntries(BUILD_PATHS.map(file=>[file,hash(files.get(SOURCE+':'+file))]));
  const manifest={schema:'apgi-g1r-manifest-v1',repository:REPOSITORY,repositoryId:REPOSITORY_ID,ownerId:OWNER_ID,sourceSha:SOURCE,canaryPrNumber:PR,rootPublicKey:publicKey(pairs.root),rootFingerprint:fingerprint(publicKey(pairs.root)),registryPath:REGISTRY_PATH,registrySha256:hash(registryBytes),canonSha256:hash(files.get(SOURCE+':governance/CANON_INVENTORY.json')),buildSha256:hash(build),jobId:'PR2090-G1R-20261210',waveId:'G1R',custodyRulesetId:27000001,additionalRulesets:[],providerOrigin:registry.providerOrigin,providerPath:registry.providerPath,ledgerId:registry.ledgerId,stateStoreId:registry.stateStoreId,minimumSequence:10};
  if(edits.manifest)edits.manifest(manifest);
  const subject={repositoryId:manifest.repositoryId,pr:manifest.canaryPrNumber,head:HEAD,base:manifest.sourceSha,source:manifest.sourceSha,registrySha256:manifest.registrySha256,canonSha256:manifest.canonSha256,buildSha256:manifest.buildSha256,jobId:manifest.jobId,waveId:manifest.waveId};
  if(edits.subject)edits.subject(subject);
  const baseline=JSON.parse(repositoryBytes('docs/security/activation/pr2090/baseline.json')).ruleset_payload;
  const custody={name:'APGI G1-R closed custody',target:'branch',enforcement:'active',conditions:{ref_name:{include:['refs/heads/main'],exclude:[]}},bypass_actors:[],rules:[{type:'update'},{type:'deletion'},{type:'non_fast_forward'}]};
  const native={
    repo:{id:REPOSITORY_ID,full_name:REPOSITORY,private:false,visibility:'public',owner:{id:OWNER_ID,login:'APGI-cmy',type:'User'},default_branch:'main',allow_auto_merge:false},
    main:{object:{sha:SOURCE,type:'commit'}},
    pr:{number:PR,state:'open',merged:false,draft:false,user:{id:OWNER_ID,login:'APGI-cmy',type:'User'},head:{sha:HEAD},base:{sha:SOURCE,ref:'main',repo:{id:REPOSITORY_ID,full_name:REPOSITORY}},auto_merge:null,commits:1},
    commits:[{sha:HEAD,author:{id:OWNER_ID,login:'APGI-cmy'},committer:{id:OWNER_ID,login:'APGI-cmy'}}],
    rulesets:[{id:12682591,source_type:'Repository',source:REPOSITORY,...structuredClone(baseline)},{id:manifest.custodyRulesetId,source_type:'Repository',source:REPOSITORY,...structuredClone(custody)}]
  };
  native.effective=native.rulesets.flatMap(set=>set.rules.map(rule=>({...structuredClone(rule),ruleset_id:set.id,ruleset_source:REPOSITORY,ruleset_source_type:'Repository'})));
  // This map is independently specified by the frozen architecture, not imported.
  function nativeSnapshot(){
    const payload=set=>Object.fromEntries(['name','target','enforcement','conditions','rules','bypass_actors'].map(k=>[k,structuredClone(set[k])]));
    const effective=native.effective.map(row=>{const rule=structuredClone(row);delete rule.ruleset_id;delete rule.ruleset_source;delete rule.ruleset_source_type;return {rulesetId:row.ruleset_id,rule};}).sort((a,b)=>a.rulesetId-b.rulesetId||(canonical(a.rule)<canonical(b.rule)?-1:canonical(a.rule)>canonical(b.rule)?1:0));
    return {repo:{id:native.repo.id,ownerId:native.repo.owner.id,visibility:native.repo.visibility,defaultBranch:native.repo.default_branch,allowAutoMerge:native.repo.allow_auto_merge},main:native.main.object.sha,pr:{number:native.pr.number,head:native.pr.head.sha,base:native.pr.base.sha,creatorId:native.pr.user.id,autoMerge:native.pr.auto_merge},commits:native.commits.map(c=>({sha:c.sha,authorId:c.author?.id??null,committerId:c.committer?.id??null})),rulesets:native.rulesets.map(set=>({id:set.id,payload:payload(set)})).sort((a,b)=>a.id-b.id),effective};
  }
  const nativeDigest=hash(nativeSnapshot());
  const runtimePayloads=registry.roles.map((role,index)=>({subject:structuredClone(subject),agent:role.agent,instanceId:'instance-'+index,sessionId:'session-'+index,invocationId:'invocation-'+index,runId:1000+index,attempt:1,signerFingerprint:fingerprint(role.key.publicKey),custodyId:role.custodyId,issuedAt:time(-5000),expiresAt:time(600000)}));
  if(edits.runtimes)edits.runtimes(runtimePayloads);
  const runtimes=runtimePayloads.map(payload=>sign('runtime',payload,registry.providerKey.publicKey));
  const producerIndices=registry.roles.map((role,index)=>role.agent==='independent-assurance-agent'?-1:index).filter(index=>index>=0),iaaIndex=registry.roles.findIndex(role=>role.agent==='independent-assurance-agent');
  const provenancePayload={subject:structuredClone(subject),closureId:'complete-closure-01',producerRuntimeDigests:producerIndices.map(index=>hash(runtimes[index])),creatorId:OWNER_ID,commits:native.commits.map(commit=>({sha:commit.sha,authorId:OWNER_ID,committerId:OWNER_ID,sessionIds:producerIndices.map(index=>runtimePayloads[index].sessionId)})),issuedAt:time(-4000),expiresAt:time(600000)};
  if(edits.provenance)edits.provenance(provenancePayload);
  const provenance=sign('provenance',provenancePayload,registry.providerKey.publicKey);
  const evidence=[{path:evidencePath,sha256:hash(files.get(HEAD+':'+evidencePath))}];
  const evidenceDigest=hash({subject,runtimes,provenance,evidence});
  const verdictPayload={subject:structuredClone(subject),runtimeDigest:hash(runtimes[iaaIndex]),provenanceDigest:hash(provenance),evidenceDigest,nativeDigest,verdictId:'iaa-verdict-01',verdict:'PASS',reasonDigest:evidence[0].sha256,issuedAt:time(-3000),expiresAt:time(600000)};
  if(edits.verdict)edits.verdict(verdictPayload);
  const verdict=sign('verdict',verdictPayload,registry.roles[iaaIndex].key.publicKey);
  const controlPayload={subject:structuredClone(subject),purpose:'closed-commissioning',configDigest:hash(manifest),evidenceDigest,verdictDigest:hash(verdict),provenanceDigest:hash(provenance),nativeDigest,grantNonce:'owner-grant-0123456789abcdef0123456789abcdef',minimumSequence:10,issuedAt:time(-2000),expiresAt:time(600000)};
  if(edits.control)edits.control(controlPayload);
  const control=sign('control',controlPayload,registry.ownerControlKey.publicKey);
  const bundle={schema:'apgi-g1r-bundle-v1',subject,runtimes,provenance,evidence,verdict,control};
  if(edits.bundle)edits.bundle(bundle);
  // The simulated independent provider keeps its own state, not caller aliases.
  const providerState=Object.freeze({origin:manifest.providerOrigin,path:manifest.providerPath,subjectDigest:hash(subject),controlDigest:hash(bundle.control),currentVerdictDigest:hash(bundle.verdict),ledgerId:manifest.ledgerId,stateStoreId:manifest.stateStoreId,publicKey:registry.providerKey.publicKey});
  const trees=new Map(),blobs=new Map(),commits=new Map();
  function buildGit(){
    trees.clear();blobs.clear();commits.clear();
    for(const commit of [SOURCE,HEAD]){
      const paths=[...files].filter(([file])=>file.startsWith(commit+':')).map(([file,bytes])=>({parts:file.slice(41).split('/'),bytes}));
      function tree(rows){
        const entries=[],groups=new Map();
        for(const row of rows){if(row.parts.length===1){const sha=gitBlob(row.bytes);blobs.set(sha,{sha,size:row.bytes.length,encoding:'base64',content:row.bytes.toString('base64')});entries.push({path:row.parts[0],mode:'100644',type:'blob',sha,size:row.bytes.length});}else{const name=row.parts[0];if(!groups.has(name))groups.set(name,[]);groups.get(name).push({parts:row.parts.slice(1),bytes:row.bytes});}}
        for(const [name,rows_]of groups)entries.push({path:name,mode:'040000',type:'tree',sha:tree(rows_)});
        entries.sort((a,b)=>Buffer.compare(Buffer.from(a.path+(a.type==='tree'?'/':'')),Buffer.from(b.path+(b.type==='tree'?'/':''))));
        const raw=Buffer.concat(entries.map(entry=>Buffer.concat([Buffer.from((entry.mode==='040000'?'40000':entry.mode)+' '+entry.path+'\0'),Buffer.from(entry.sha,'hex')])));
        const sha=crypto.createHash('sha1').update(Buffer.from('tree '+raw.length+'\0')).update(raw).digest('hex');trees.set(sha,{sha,truncated:false,tree:entries});return sha;
      }
      commits.set(commit,{sha:commit,tree:{sha:tree(paths)}});
    }
  }
  buildGit();
  const requests=[],checkpointEnvelopes=[];let snapshotReads=0,checkpointReads=0;
  const response=(value,status=200,headers={})=>new Response(typeof value==='string'?value:canonical(value),{status,headers:{date:new Date(now).toUTCString(),'content-type':'application/json',...headers}});
  async function fetchImpl(input,options={}){
    const url=new URL(input);requests.push({url:url.href,method:options.method,headers:structuredClone(options.headers||{}),redirect:options.redirect});
    assert.equal(options.method,'GET','Only real GET requests are expected');
    if(edits.onFetch)await edits.onFetch({url,options,native,files,trees,blobs,requests});
    if(url.origin===providerState.origin){
      assert.equal(url.pathname,providerState.path);assert.equal(Object.keys(options.headers||{}).some(key=>key.toLowerCase()==='authorization'),false,'GitHub token must never reach checkpoint provider');
      const index=checkpointReads++,nonce=url.searchParams.get('nonce');
      const payload={subjectDigest:providerState.subjectDigest,controlDigest:providerState.controlDigest,inspectionNonce:nonce,ledgerId:providerState.ledgerId,stateStoreId:providerState.stateStoreId,sequence:10,currentVerdictDigest:providerState.currentVerdictDigest,status:'PASS',revokedFingerprints:[],issuedAt:time(0),expiresAt:time(10000)};
      if(edits.checkpoint)edits.checkpoint(payload,index,{url,requests});
      const envelope=sign('checkpoint',payload,providerState.publicKey);checkpointEnvelopes.push(envelope);
      if(edits.providerResponse)return edits.providerResponse({envelope,index,response,checkpointEnvelopes});
      return response(envelope);
    }
    assert.equal(url.origin,'https://api.github.com','Unexpected HTTP origin');
    const prefix='/repos/'+REPOSITORY,route=url.pathname;let value;
    if(route===prefix){snapshotReads++;if(edits.snapshot)edits.snapshot(native,snapshotReads);value=native.repo;}
    else if(route===prefix+'/git/ref/heads/main')value=native.main;
    else if(route===prefix+'/pulls/'+PR)value=native.pr;
    else if(route===prefix+'/pulls/'+PR+'/commits')value=native.commits;
    else if(route===prefix+'/rulesets')value=native.rulesets.map(set=>({id:set.id,enforcement:set.enforcement,target:set.target}));
    else if(route.startsWith(prefix+'/rulesets/'))value=native.rulesets.find(set=>set.id===Number(route.split('/').at(-1)));
    else if(route===prefix+'/rules/branches/main')value=native.effective;
    else if(route.startsWith(prefix+'/git/commits/'))value=commits.get(route.split('/').at(-1));
    else if(route.startsWith(prefix+'/git/trees/'))value=trees.get(route.split('/').at(-1));
    else if(route.startsWith(prefix+'/git/blobs/'))value=blobs.get(route.split('/').at(-1));
    else throw new Error('Unexpected fixture GitHub GET '+route);
    if(edits.githubResponse)return edits.githubResponse({url,value,response,reads:snapshotReads});
    assert.notEqual(value,undefined,'Missing fixture route '+route);return response(value);
  }
  return {now,time,manifest,subject,registry,registryEnvelope,registryBytes,bundle,native,nativeDigest,nativeSnapshot,files,trees,blobs,commits,buildGit,requests,checkpointEnvelopes,fetchImpl,sign,publicKeys:Object.fromEntries(Object.entries(pairs).map(([name,pair])=>[name,publicKey(pair)])),
    pureArgs(){return {manifest,registryEnvelope,bundle,subject,nativeDigest,producerCommitShas:native.commits.map(commit=>commit.sha),now};},
    inspectArgs(){return {manifest,bundleBytes:Buffer.from(canonical(bundle)),token:'test-read-only-token',fetchImpl};}
  };
}
module.exports={makeFixture,canonical,hash,fingerprint,gitBlob,REPOSITORY,REPOSITORY_ID,OWNER_ID,SOURCE,HEAD,PR,BUILD_PATHS,REGISTRY_PATH};
