'use strict';
// Generic external host adapter. Never started by a PR workflow or imported test.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {validateConfig,GitHubApi,DiskState,Publisher,serverFor,startReconciler}=require('./formal-publisher.cjs');
function regularExternalFile(filename,maximum){
  const resolved=fs.realpathSync(filename),stat=fs.lstatSync(filename);
  if(stat.isSymbolicLink()||!stat.isFile()||stat.size>maximum||/(?:^|[\\/])OneDrive(?:[\\/]|$)/i.test(resolved))throw new Error('Host files must be protected external regular files');
  return fs.readFileSync(resolved,'utf8');
}
function assertSecretOutsideGit(filename){
  const resolved=fs.realpathSync(filename);let directory=path.dirname(resolved);
  while(true){
    if(fs.existsSync(path.join(directory,'.git')))throw new Error('Host secrets must remain outside every Git checkout');
    const parent=path.dirname(directory);if(parent===directory)break;directory=parent;
  }
}
function loadHostInputs({configPath,stateDirectory,privateKeyPath,webhookSecretPath,port}){
  const config=validateConfig(JSON.parse(regularExternalFile(configPath,131072)));
  if(!Number.isSafeInteger(port)||port<1024||port>65535)throw new Error('Explicit unprivileged loopback port required');
  assertSecretOutsideGit(privateKeyPath);assertSecretOutsideGit(webhookSecretPath);
  const privateKey=regularExternalFile(privateKeyPath,32768),key=crypto.createPrivateKey(privateKey);
  if(key.asymmetricKeyType!=='rsa'||key.asymmetricKeyDetails?.modulusLength<2048)throw new Error('Invalid protected RSA key');
  const webhookSecret=regularExternalFile(webhookSecretPath,4096).trim();
  if(Buffer.byteLength(webhookSecret)<32)throw new Error('Invalid protected webhook secret');
  const stateReal=fs.realpathSync(stateDirectory),sourceReal=path.resolve(__dirname,'../..');
  const relative=path.relative(sourceReal,stateReal);
  if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw new Error('Persistent host state must be outside the source checkout');
  return {config,stateDirectory,privateKey,webhookSecret,port};
}
async function startHost(options,{api=new GitHubApi(),oidcVerifier,onFailure=()=>{}}={}){
  const inputs=loadHostInputs(options),state=new DiskState(inputs.stateDirectory);
  let publisher,server,stop;
  try{
    publisher=new Publisher({...inputs,api,state,oidcVerifier});
    await publisher.recoverQueued();await publisher.reconcileAll();
    server=serverFor(publisher);
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(inputs.port,'127.0.0.1',()=>{server.off('error',reject);resolve();});});
    stop=startReconciler(publisher,{onFailure});
    let closing;
    const close=()=>{
      if(closing)return closing;
      stop();closing=(async()=>{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));await publisher.queue;state.close();})();return closing;
    };
    return {publisher,server,close};
  }catch(error){if(stop)stop();if(server?.listening)await new Promise(resolve=>server.close(resolve));if(publisher)await publisher.queue;state.close();throw error;}
}
function cliOptions(args){
  if(args.length!==10)throw new Error('Five explicit host options required');
  const values={};for(let index=0;index<args.length;index+=2){if(values[args[index]]!==undefined)throw new Error('Duplicate host option');values[args[index]]=args[index+1];}
  if(Object.keys(values).sort().join(',')!==['--config','--port','--private-key-file','--state','--webhook-secret-file'].sort().join(','))throw new Error('Unknown host option');
  return {configPath:values['--config'],stateDirectory:values['--state'],privateKeyPath:values['--private-key-file'],webhookSecretPath:values['--webhook-secret-file'],port:Number(values['--port'])};
}
if(require.main===module){
  let started;
  Promise.resolve().then(()=>startHost(cliOptions(process.argv.slice(2)),{onFailure:message=>console.error(message)})).then(host=>{
    started=host;console.log('Probe broker is listening on loopback behind the approved TLS ingress.');
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void host.close().catch(()=>{console.error('Probe broker shutdown requires operator recovery.');process.exitCode=1;});});
  }).catch(()=>{console.error('Probe broker refused startup; no authority is available.');process.exitCode=1;});
  process.once('uncaughtException',()=>{process.exitCode=1;if(started)void started.close();});
}
module.exports={regularExternalFile,assertSecretOutsideGit,loadHostInputs,startHost,cliOptions};
