'use strict';
// Explicit external CLOSED commissioning host. Nothing starts on import or in CI.
const http=require('node:http');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {regularExternalFile,assertSecretOutsideGit}=require('./formal-publisher-host.cjs');
const {GitHubApi}=require('./formal-publisher.cjs');
const {AdmissionEngine,AdmissionJournal,validateConfig}=require('./formal-admission.cjs');
const controls=require('./formal-g2-controls.cjs');
function inputs(options){
  const config=validateConfig(JSON.parse(regularExternalFile(options.configPath,131072)));controls.validateConfig(config);
  if(!Number.isSafeInteger(options.port)||options.port<1024||options.port>65535)throw new Error('An explicit unprivileged loopback port is required');
  assertSecretOutsideGit(options.privateKeyPath);
  const privateKey=regularExternalFile(options.privateKeyPath,32768),key=crypto.createPrivateKey(privateKey);
  if(key.asymmetricKeyType!=='rsa'||key.asymmetricKeyDetails?.modulusLength<2048)throw new Error('A protected RSA key is required');
  const stateReal=fs.realpathSync(options.stateDirectory),source=fs.realpathSync(path.resolve(__dirname,'../..')),relative=path.relative(source,stateReal);
  if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw new Error('Commissioning state must be outside the source checkout');
  return {config,privateKey,stateDirectory:options.stateDirectory,port:options.port};
}
function serverFor(engine,onFailure=()=>{}){
  let active=0;
  const server=http.createServer(async(request,response)=>{
    if(request.method!=='POST'||request.url!=='/github/identity'||request.headers['content-type']!=='application/json'){response.writeHead(404);response.end();return;}
    if(active>=4){response.writeHead(503);response.end('Identity capacity reached.');return;}
    active++;request.setTimeout(10000,()=>request.destroy());
    try{
      const chunks=[];let size=0;
      for await(const chunk of request){size+=chunk.length;if(size>20000)throw new Error('Identity body too large');chunks.push(chunk);}
      const value=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)));
      if(!value||Object.keys(value).join(',')!=='token'||typeof value.token!=='string')throw new Error('Invalid identity envelope');
      await engine.acceptIdentity(value.token);
      response.writeHead(200,{'Content-Type':'text/plain'});response.end('Source identity recorded; no release authority.');
    }catch{onFailure('G2 source identity rejected; commissioning remains held.');response.writeHead(503);response.end('Source identity unavailable.');}
    finally{active--;}
  });
  server.headersTimeout=10000;server.requestTimeout=10000;server.keepAliveTimeout=1000;server.maxRequestsPerSocket=10;
  return server;
}
function reconciler(engine,{intervalMs=60000,onFailure=()=>{}}={}){
  if(!Number.isSafeInteger(intervalMs)||intervalMs<60000||intervalMs>300000)throw new Error('Commissioning poll interval must be bounded');
  let active=false,closed=false;
  const tick=async()=>{if(active||closed)return;active=true;try{await engine.admit(engine.config.canaryPrNumber);}catch{onFailure('G2 admission blocked; no release authority.');}finally{active=false;}};
  const timer=setInterval(()=>{void tick();},intervalMs);timer.unref();
  return {tick,stop:()=>{closed=true;clearInterval(timer);}};
}
async function startHost(options,{api=new GitHubApi(),onFailure=()=>{},engineFactory=arguments_=>new AdmissionEngine(arguments_)}={}){
  const values=inputs(options),journal=new AdmissionJournal(values.stateDirectory);let server,poller;
  try{
    const engine=engineFactory({...values,api,journal});
    // Before serving, independently authenticate a real closed-custody grant.
    // This never creates configuration, merges or opens an owner release window.
    const token=await engine.tokenFactory(api,values.config,values.privateKey);await engine.controls(token);
    server=serverFor(engine,onFailure);
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(values.port,'127.0.0.1',()=>{server.off('error',reject);resolve();});});
    poller=reconciler(engine,{onFailure});void poller.tick();
    let closing;
    const close=()=>{if(closing)return closing;poller.stop();closing=(async()=>{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));await engine.queue;journal.close();})();return closing;};
    return {engine,server,close};
  }catch(error){if(poller)poller.stop();if(server?.listening)await new Promise(resolve=>server.close(resolve));journal.close();throw error;}
}
function cliOptions(args){
  const names=['--config','--state','--private-key-file','--port'];
  if(args.length!==8)throw new Error('Four explicit commissioning host options are required');
  const values={};for(let index=0;index<args.length;index+=2){if(!names.includes(args[index])||Object.hasOwn(values,args[index]))throw new Error('Unknown or duplicate host option');values[args[index]]=args[index+1];}
  if(Object.keys(values).length!==4)throw new Error('Commissioning host options are incomplete');
  return {configPath:values['--config'],stateDirectory:values['--state'],privateKeyPath:values['--private-key-file'],port:Number(values['--port'])};
}
if(require.main===module){
  startHost(cliOptions(process.argv.slice(2)),{onFailure:message=>console.error(message)}).then(host=>{
    console.log('Closed-commissioning admission host listening on loopback; native release remains blocked.');
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void host.close().catch(()=>{console.error('Preserve commissioning state for operator recovery.');process.exitCode=1;});});
  }).catch(()=>{console.error('G2 commissioning startup rejected; no native configuration or release authority was granted.');process.exitCode=1;});
}
module.exports={inputs,serverFor,reconciler,startHost,cliOptions};
