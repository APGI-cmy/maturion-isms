'use strict';
// Runs only from the protected workflow. No App key or installation token here.
const fs=require('node:fs');
function identityUrl(origin){
  const value=new URL(origin);
  if(value.protocol!=='https:'||value.username||value.password||value.search||value.hash||!['','/'].includes(value.pathname))throw new Error('Invalid broker origin');
  return value.origin+'/github/identity';
}
function boundAudience(endpoint,{prNumber,headSha,baseSha,runId,attempt}){
  if(!Number.isSafeInteger(prNumber)||prNumber<1||!Number.isSafeInteger(runId)||runId<1||!Number.isSafeInteger(attempt)||attempt<1||!['headSha','baseSha'].every(name=>/^[a-f0-9]{40}$/.test(name==='headSha'?headSha:baseSha)))throw new Error('Invalid bound identity');
  const value=new URL(endpoint);
  value.searchParams.set('pr',String(prNumber));value.searchParams.set('head',headSha);value.searchParams.set('base',baseSha);value.searchParams.set('run',String(runId));value.searchParams.set('attempt',String(attempt));return value.href;
}
function readEvent(filename){
  if(typeof filename!=='string'||!filename||fs.statSync(filename).size>1024*1024)throw new Error('Invalid target event envelope');
  return JSON.parse(fs.readFileSync(filename,'utf8'));
}
async function boundedJson(response,maximum){
  if(!response.ok)throw new Error('Identity exchange failed');
  const reader=response.body.getReader();const chunks=[];let size=0;
  try{while(true){const result=await reader.read();if(result.done)break;size+=result.value.byteLength;if(size>maximum)throw new Error('Identity response bound');chunks.push(Buffer.from(result.value));}}finally{await reader.cancel();}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function emitIdentity(environment,{fetchImpl=globalThis.fetch,eventData}={}){
  if(environment.GITHUB_EVENT_NAME!=='pull_request_target'||environment.GITHUB_REPOSITORY!=='APGI-cmy/maturion-isms')throw new Error('Identity requires canonical protected target workflow');
  const target=identityUrl(environment.FORMAL_GATE_BROKER_URL);
  const event=eventData||readEvent(environment.GITHUB_EVENT_PATH);
  if(event.repository?.id!==1108482416||event.repository.full_name!==environment.GITHUB_REPOSITORY)throw new Error('Wrong target event repository');
  const audience=boundAudience(target,{prNumber:event.pull_request?.number,headSha:event.pull_request?.head?.sha,baseSha:event.pull_request?.base?.sha,runId:Number(environment.GITHUB_RUN_ID),attempt:Number(environment.GITHUB_RUN_ATTEMPT)});
  const request=new URL(environment.ACTIONS_ID_TOKEN_REQUEST_URL);
  if(request.protocol!=='https:'||request.username||request.password||!request.hostname.endsWith('.actions.githubusercontent.com')||request.hash)throw new Error('Invalid GitHub OIDC endpoint');
  if(typeof environment.ACTIONS_ID_TOKEN_REQUEST_TOKEN!=='string'||!environment.ACTIONS_ID_TOKEN_REQUEST_TOKEN||/[\r\n]/.test(environment.ACTIONS_ID_TOKEN_REQUEST_TOKEN))throw new Error('Missing OIDC request credential');
  request.searchParams.set('audience',audience);
  const result=await boundedJson(await fetchImpl(request.href,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+environment.ACTIONS_ID_TOKEN_REQUEST_TOKEN}}),32768);
  if(typeof result.value!=='string'||result.value.length>16384)throw new Error('Missing OIDC assertion');
  const receipt=await fetchImpl(target,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({token:result.value})});
  if(!receipt.ok)throw new Error('Broker did not authenticate identity');
  // Do not print JWTs, upstream response bodies or claim-controlled strings.
  return {source_identity_received:true};
}
if(require.main===module)emitIdentity(process.env).then(()=>{delete process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;console.log('Protected workflow identity received by probe broker.');}).catch(()=>{delete process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;console.error('::error::Protected workflow identity could not be authenticated; authority remains blocked.');process.exitCode=1;});
module.exports={identityUrl,boundAudience,emitIdentity,readEvent};
