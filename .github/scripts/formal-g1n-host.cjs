'use strict';
// Future loopback ingress; an independently commissioned TLS proxy is required.
const fs=require('node:fs');
const http=require('node:http');
const {NativePublisher,typed,externalPath,inputDigest}=require('./formal-g1n-runtime.cjs');
const {core,fail}=require('./formal-g1n-evidence.cjs');
const LOCAL_TICK_MS=10000,NETWORK_INTERVAL_MS=300000,MAX_FAILURE_DELAY_MS=1800000,MAX_FAILURES=6;
class HostLoop{
  #publisher;#bundleFile;#controlFile;#busy=false;#timer=null;#stopped=false;#nextNetworkAt=0;#negativeDone=false;
  constructor(options){
    core.exact(options,['publisher','bundleFile','controlFile']);if(!(options.publisher instanceof NativePublisher))fail('G1N_HOST_LOOP_PUBLISHER');
    this.#publisher=options.publisher;this.#bundleFile=externalPath(options.bundleFile,{code:'G1N_HOST_FILE'});this.#controlFile=externalPath(options.controlFile,{code:'G1N_HOST_FILE'});
  }
  get publisher(){return this.#publisher;}
  #inputs(){const bundleBytes=externalFile(this.#bundleFile),controlBytes=externalFile(this.#controlFile);return {bundleBytes,controlBytes,digest:inputDigest(bundleBytes,controlBytes)};}
  inputsCurrent(){try{return !this.#stopped&&!this.#publisher.journal.value.held&&this.#publisher.validatedInputDigest!==null&&this.#inputs().digest===this.#publisher.validatedInputDigest;}catch{return false;}}
  #status(action){const rate=this.#publisher.journal.value.rate;return {action,nextNetworkAt:this.#publisher.journal.value.held&&!this.#negativeDone?rate.notBefore:Math.max(this.#nextNetworkAt,rate.notBefore),failures:rate.failures,stopped:this.#stopped||rate.stopped};}
  #recordCycle(before,result){
    const publisher=this.#publisher,rate=publisher.journal.value.rate;if(publisher.githubRequestCount===before)return;
    const healthy=!publisher.journal.value.held&&typeof result?.admissionId==='string'&&publisher.validatedInputDigest!==null;
    if(healthy){if(rate.failures){rate.failures=0;publisher.journal.save();}return;}
    rate.failures=Math.min(MAX_FAILURES,rate.failures+1);rate.notBefore=Math.max(rate.notBefore,Date.now()+Math.min(MAX_FAILURE_DELAY_MS,NETWORK_INTERVAL_MS*2**(rate.failures-1)));if(rate.failures===MAX_FAILURES)rate.stopped=true;publisher.journal.save();
  }
  async tick(){
    const publisher=this.#publisher;if(this.#busy||publisher.busy)return this.#status('BUSY');
    this.#busy=true;
    try{
      publisher.observeLocalDeadline();let inputs;try{inputs=this.#inputs();}catch{publisher.localHold('G1N_LOCAL_INPUT_UNAVAILABLE');}
      const rate=publisher.journal.value.rate,now=Date.now();if(this.#stopped||rate.stopped||rate.notBefore>now)return this.#status('HELD');
      if(publisher.journal.value.held){
        if(this.#negativeDone)return this.#status('HELD');const before=publisher.githubRequestCount;let result;
        try{result=await publisher.retryNegative();}finally{this.#recordCycle(before,result);}
        this.#negativeDone=result?.invalidation_confirmed===true;this.#nextNetworkAt=Date.now()+NETWORK_INTERVAL_MS;return this.#status('NEGATIVE');
      }
      if(!inputs)fail('G1N_LOCAL_INPUT_UNAVAILABLE');
      const changed=inputs.digest!==publisher.validatedInputDigest;if(!changed&&now<this.#nextNetworkAt)return this.#status('LOCAL');
      const before=publisher.githubRequestCount;let result;
      try{result=await publisher.reconcile({bundleBytes:inputs.bundleBytes,controlBytes:inputs.controlBytes});}finally{this.#recordCycle(before,result);}
      this.#negativeDone=publisher.journal.value.held&&result?.invalidation_confirmed===true;this.#nextNetworkAt=Date.now()+NETWORK_INTERVAL_MS;return this.#status('ASSESS');
    }finally{this.#busy=false;}
  }
  async start(){
    if(this.#timer!==null)fail('G1N_HOST_LOOP_STARTED');this.#stopped=false;
    this.#timer=setInterval(()=>{void this.tick().catch(()=>{this.#stopped=true;try{this.#publisher.localHold('G1N_HOST_LOOP_FAILURE');}catch{ /* No healthy ingress is served after this local stop. */ }});},LOCAL_TICK_MS);this.#timer.unref();return await this.tick();
  }
  async stop(){this.#stopped=true;if(this.#timer!==null){clearInterval(this.#timer);this.#timer=null;}return this.#status('HELD');}
}
function response(res,status,value){const bytes=Buffer.from(core.canonical(value));res.writeHead(status,{'Content-Type':'application/json','Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(bytes);}
async function body(req,maximum=20000){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>maximum)fail('G1N_HOST_BODY');chunks.push(Buffer.from(chunk));}return Buffer.concat(chunks);}
function serverFor(publisher,loop){
  if(!(publisher instanceof NativePublisher))fail('G1N_HOST_PUBLISHER');
  if(loop!==undefined&&(!(loop instanceof HostLoop)||loop.publisher!==publisher))fail('G1N_HOST_LOOP_PUBLISHER');
  const server=http.createServer(async(req,res)=>{
    try{
      if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||typeof req.url!=='string'||req.url.length>4096||!req.url.startsWith('/')||req.url.startsWith('//')||/[\\#]/.test(req.url))fail('G1N_HOST_REQUEST');
      const url=new URL(req.url,'http://127.0.0.1');
      if(publisher.role==='formal'&&req.method==='POST'&&url.pathname==='/github/identity'&&!url.search){
        if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']||''))fail('G1N_HOST_CONTENT_TYPE');const value=JSON.parse((await body(req)).toString('utf8'));core.exact(value,['token']);await publisher.acceptIdentity(value.token);response(res,200,{source_identity_received:true});return;
      }
      if(publisher.role==='formal'&&req.method==='GET'&&url.pathname==='/v1/g1n/evidence'){
        if([...url.searchParams.keys()].length!==1||url.searchParams.get('subject')!==core.hash(publisher.subject))fail('G1N_HOST_SUBJECT');response(res,200,{schema:'apgi-g1n-source-packet-v1',bundle:core.parseCanonical(publisher.bundleBytes),control:core.parseCanonical(publisher.controlBytes)});return;
      }
      if(publisher.role==='assurance'&&req.method==='GET'&&url.pathname==='/v1/g1n/health'){
        const keys=[...url.searchParams.keys()].sort();if(core.canonical(keys)!==core.canonical(['config','nonce','subject'])||url.searchParams.get('subject')!==core.hash(publisher.subject)||url.searchParams.get('config')!==core.hash(publisher.config))fail('G1N_HOST_SUBJECT');if(loop&&!loop.inputsCurrent())fail('G1N_HOST_INPUT_PENDING');const health=await publisher.health(url.searchParams.get('nonce'));if(loop&&!loop.inputsCurrent())fail('G1N_HOST_INPUT_PENDING');response(res,200,health);return;
      }
      response(res,404,{code:'G1N_HOST_ROUTE'});
    }catch(error){if(!res.headersSent)response(res,400,{code:typed(error,'G1N_HOST_REFUSED').code});else res.destroy();}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=1000;server.maxHeadersCount=32;server.on('clientError',(_error,socket)=>socket.destroy());return server;
}
function externalFile(file){return fs.readFileSync(externalPath(file,{code:'G1N_HOST_FILE'}));}
function startHost(options){
  core.exact(options,['role','configFile','bundleFile','controlFile','stateDirectory','privateKeyFile','healthPrivateKeyFile','port']);if(!Number.isInteger(options.port)||options.port<1024||options.port>65535)fail('G1N_HOST_PORT');
  // Preflight every public input and state before any private-key path is touched.
  for(const file of [options.configFile,options.bundleFile,options.controlFile])externalPath(file,{code:'G1N_HOST_FILE'});
  externalPath(options.stateDirectory,{directory:true,code:'G1N_HOST_FILE'});
  externalPath(options.privateKeyFile,{code:'G1N_HOST_FILE'});if(options.role==='assurance')externalPath(options.healthPrivateKeyFile,{code:'G1N_HOST_FILE'});
  const config=core.parseCanonical(externalFile(options.configFile)),publisher=new NativePublisher({role:options.role,config,bundleBytes:externalFile(options.bundleFile),controlBytes:externalFile(options.controlFile),stateDirectory:options.stateDirectory,privateKey:externalFile(options.privateKeyFile).toString('utf8'),...(options.role==='assurance'?{healthPrivateKey:externalFile(options.healthPrivateKeyFile).toString('utf8')}:{})}),loop=new HostLoop({publisher,bundleFile:options.bundleFile,controlFile:options.controlFile}),server=serverFor(publisher,loop);
  server.on('close',()=>{void loop.stop();publisher.journal.close();});server.listen(options.port,'127.0.0.1');void loop.start().catch(()=>{void loop.stop();try{publisher.localHold('G1N_HOST_LOOP_FAILURE');}catch{ /* A stopped loop never serves default healthy ingress. */ }});return {server,publisher,loop};
}
function main(){const args=process.argv.slice(2),names={'--role':'role','--config-file':'configFile','--bundle-file':'bundleFile','--control-file':'controlFile','--state-directory':'stateDirectory','--private-key-file':'privateKeyFile','--health-private-key-file':'healthPrivateKeyFile','--port':'port'},options={healthPrivateKeyFile:null},seen=new Set();if(args.length%2)fail('G1N_HOST_ARGUMENTS');for(let index=0;index<args.length;index+=2){const key=names[args[index]];if(!key||seen.has(key))fail('G1N_HOST_ARGUMENTS');seen.add(key);options[key]=key==='port'?Number(args[index+1]):args[index+1];}startHost(options);}
if(require.main===module){try{main();}catch(error){console.error('::error::'+typed(error,'G1N_HOST_REFUSED').code);process.exitCode=1;}}
module.exports={serverFor,startHost,HostLoop};
