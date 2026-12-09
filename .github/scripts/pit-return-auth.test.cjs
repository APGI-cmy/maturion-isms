'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const ts=require('../../node_modules/typescript');
const root=path.resolve(__dirname,'../..');
const TOKEN='pit_return_'+'a1'.repeat(32);
const ORG='10000000-0000-4000-8000-000000000001';
const OTHER_ORG='10000000-0000-4000-8000-000000000002';
const EXPORT='20000000-0000-4000-8000-000000000001';
const ASSESSMENT='30000000-0000-4000-8000-000000000001';
const FRAMEWORK='40000000-0000-4000-8000-000000000001';
const OTHER_FRAMEWORK='40000000-0000-4000-8000-000000000002';
const CRITERION='50000000-0000-4000-8000-000000000001';
const MPS='60000000-0000-4000-8000-000000000001';
const DOMAIN='70000000-0000-4000-8000-000000000001';
const EVIDENCE='80000000-0000-4000-8000-000000000001';
const BODY={pit_export_id:EXPORT,criterion_id:CRITERION,evidence_ref:EVIDENCE,implementation_status:'COMPLETE',notes:'Implementation evidence'};

function setup(options={}) {
  const rows={
    mmm_pit_exports:{id:EXPORT,assessment_id:ASSESSMENT,organisation_id:ORG,status:'SENT',sent_at:'2026-12-09T10:00:00Z',pit_task_id:'acknowledged-pit-task',payload_json:{export_id:EXPORT,organisation_id:ORG,framework_id:FRAMEWORK,findings:[{criterion_id:CRITERION}],recommendations:[],implementation_tasks:[]}},
    mmm_assessments:{id:ASSESSMENT,organisation_id:ORG,framework_id:FRAMEWORK},
    mmm_frameworks:{id:FRAMEWORK,organisation_id:ORG},
    mmm_criteria:{id:CRITERION,mps_id:MPS},
    mmm_maturity_process_steps:{id:MPS,domain_id:DOMAIN},
    mmm_domains:{id:DOMAIN,framework_id:FRAMEWORK},
  };
  options.mutate?.(rows);
  const writes=[],reads=[];let clients=0,handler;
  const sdk=options.actualSDK?require('../../node_modules/@supabase/supabase-js'):null;
  class Query {
    constructor(table){this.table=table;this.filters=[];this.isWrite=false;}
    select(){return this;}
    eq(key,value){this.filters.push([key,value]);return this;}
    insert(value){this.isWrite=true;writes.push({table:this.table,value});return this;}
    result(){
      if(this.isWrite)return {data:options.noEvidence?null:{id:EVIDENCE},error:options.writeError??null};
      reads.push({table:this.table,filters:this.filters});
      if(options.readError&&(!options.readErrorTable||this.table===options.readErrorTable))return {data:null,error:typeof options.readError==='object'?options.readError:{message:'private-database-message'}};
      const row=rows[this.table];
      return {data:row&&(options.ignoreFilters||this.filters.every(([k,v])=>row[k]===v))?row:null,error:null};
    }
    maybeSingle(){return Promise.resolve(this.result());}
    single(){return Promise.resolve(this.result());}
    then(resolve,reject){return Promise.resolve(this.result()).then(resolve,reject);}
    catch(reject){return Promise.resolve(this.result()).catch(reject);}
  }
  const env={SUPABASE_URL:'https://project.invalid',PIT_RETURN_SERVICE_TOKEN:TOKEN,PIT_RETURN_ORGANISATION_ID:ORG,...options.env};
  const source=fs.readFileSync(path.join(root,'supabase/functions/mmm-pit-evidence-return/index.ts'),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const sandbox={exports:{},Request,Response,TextEncoder,TextDecoder,Uint8Array,crypto:options.crypto??webcrypto,console:{error(){},warn(){}},Deno:{env:{get:key=>env[key]},serve:fn=>{handler=fn;}}};
  sandbox.require=name=>{
    if(name.includes('supabase-keys'))return {getSupabaseServerKey:()=> 'sb_secret_synthetic-database-only'};
    if(name.includes('mmm-auth'))return {corsHeaders:()=>({}),jsonResponse:(body,status)=>Response.json(body,{status})};
    if(name.includes('supabase-js'))return {createClient:()=>{
      clients++;
      if(!sdk)return {from:table=>new Query(table)};
      return sdk.createClient(env.SUPABASE_URL,'sb_secret_synthetic-database-only',{
        auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
        global:{fetch:async(input,init)=>{
          const url=new URL(typeof input==='string'?input:input.url);
          const query=new Query(url.pathname.split('/').at(-1));
          for(const [key,value] of url.searchParams)if(key!=='select')query.eq(key,value.replace(/^eq\./,''));
          if(init.method==='POST')query.insert(JSON.parse(init.body));
          const result=query.result();
          if(result.error)return Response.json(result.error,{status:result.error.code==='42501'?403:400});
          if(init.method==='POST')return result.data&&url.searchParams.has('select')?Response.json(result.data,{status:201}):new Response(null,{status:201});
          return Response.json(result.data?[result.data]:[]);
        }},
      });
    }};
    throw new Error('Unexpected import: '+name);
  };
  vm.runInNewContext(compiled,sandbox);
  return {writes,reads,get clients(){return clients;},rawRequest:body=>handler(new Request('https://project.invalid/functions/v1/mmm-pit-evidence-return',{method:'POST',headers:{Authorization:'Bearer '+TOKEN},body})),request:(body=BODY,authorization='Bearer '+TOKEN,method='POST')=>{
    const headers={'Content-Type':'application/json'};if(authorization!==null)headers.Authorization=authorization;
    return handler(new Request('https://project.invalid/functions/v1/mmm-pit-evidence-return',{method,headers,...(method==='POST'?{body:JSON.stringify(body)}:{})}));
  }};
}

for(const table of ['mmm_pit_exports','mmm_assessments','mmm_frameworks','mmm_criteria','mmm_maturity_process_steps','mmm_domains']) {
  test(`PIT return preserves real SDK RLS denial during ${table} lookup`,async()=>{
    const api=setup({actualSDK:true,readError:{code:'42501',message:'private-database-message'},readErrorTable:table});
    const response=await api.request();assert.equal(response.status,403);assert.equal(api.writes.length,0);
    assert.doesNotMatch(await response.text(),/private-database-message|42501/);
  });
}

for(const [name,authorization] of [['missing',null],['arbitrary','Bearer arbitrary'],['empty','Bearer '],['user JWT','Bearer eyJhbGciOiJFUzI1NiJ9.synthetic-user-token.signature'],['legacy database key','Bearer sb_secret_synthetic-database-only'],['legacy PIT token','Bearer synthetic-old-outbound-pit-token'],['well-formed wrong token','Bearer pit_return_'+'b2'.repeat(32)],['one byte changed','Bearer '+TOKEN.slice(0,-2)+'a2'],['wrong token plus suffix','Bearer '+TOKEN+'suffix']]) {
  test(`PIT return rejects ${name} credentials before database access`,async()=>{
    const api=setup();assert.equal((await api.request(BODY,authorization)).status,401);assert.equal(api.clients,0);assert.equal(api.writes.length,0);
  });
}
for(const [name,env] of [['missing token',{PIT_RETURN_SERVICE_TOKEN:undefined}],['empty token',{PIT_RETURN_SERVICE_TOKEN:''}],['short token',{PIT_RETURN_SERVICE_TOKEN:'pit_return_short'}],['database JWT configured',{PIT_RETURN_SERVICE_TOKEN:'eyJhbGciOiJIUzI1NiJ9.service-role.signature'}],['missing scope',{PIT_RETURN_ORGANISATION_ID:undefined}],['invalid scope',{PIT_RETURN_ORGANISATION_ID:'any-organisation'}]]) {
  test(`PIT return fails closed with ${name}`,async()=>{
    const api=setup({env});assert.equal((await api.request()).status,503);assert.equal(api.clients,0);assert.equal(api.writes.length,0);
  });
}
const denials=[
  ['export belongs to another organisation',r=>{r.mmm_pit_exports.organisation_id=OTHER_ORG;},404],
  ['export not sent',r=>{r.mmm_pit_exports.status='PENDING';},409],
  ['no send acknowledgement',r=>{r.mmm_pit_exports.pit_task_id=null;},409],
  ['no send time',r=>{r.mmm_pit_exports.sent_at=null;},409],
  ['snapshot belongs to another organisation',r=>{r.mmm_pit_exports.payload_json.organisation_id=OTHER_ORG;},403],
  ['snapshot belongs to another export',r=>{r.mmm_pit_exports.payload_json.export_id=EVIDENCE;},403],
  ['criterion was not exported',r=>{r.mmm_pit_exports.payload_json.findings=[];},403],
  ['assessment belongs to another organisation',r=>{r.mmm_assessments.organisation_id=OTHER_ORG;},404],
  ['framework belongs to another organisation',r=>{r.mmm_frameworks.organisation_id=OTHER_ORG;},404],
  ['assessment framework differs from snapshot',r=>{r.mmm_assessments.framework_id=OTHER_FRAMEWORK;},403],
  ['criterion now belongs to another framework',r=>{r.mmm_domains.framework_id=OTHER_FRAMEWORK;},403],
];
for(const [name,mutate,status] of denials) {
  test(`PIT return makes no writes when ${name}`,async()=>{
    const api=setup({mutate});assert.equal((await api.request()).status,status);assert.equal(api.writes.length,0);
  });
}
for(const [name,body] of [['legacy bulk',{assessment_id:ASSESSMENT,organisation_id:OTHER_ORG,evidence_items:[{criterion_id:CRITERION,content:'Forged'}]}],['tenant override',{...BODY,organisation_id:OTHER_ORG}],['non UUID criterion',{...BODY,criterion_id:'not-a-uuid'}],['invalid status',{...BODY,implementation_status:'APPROVED'}],['missing evidence reference',{...BODY,evidence_ref:undefined}],['object notes',{...BODY,notes:{html:'unsafe'}}],['oversized notes',{...BODY,notes:'x'.repeat(10001)}],['null',null],['array',[]]]) {
  test(`PIT return rejects ${name} payload without writes`,async()=>{
    const api=setup();assert.equal((await api.request(body)).status,400);assert.equal(api.writes.length,0);
  });
}
for(const status of ['COMPLETE','IN_PROGRESS']) {
  test(`PIT return accepts a scoped authenticated ${status} callback bound to a sent export`,async()=>{
    const api=setup();const response=await api.request({...BODY,implementation_status:status});assert.equal(response.status,201);const body=await response.json();assert.equal(body.evidence_id,EVIDENCE);assert.equal(body.criterion_id,CRITERION);assert.equal(api.writes.length,3);
    const evidence=api.writes.find(w=>w.table==='mmm_evidence').value;assert.equal(evidence.organisation_id,ORG);assert.equal(evidence.assessment_id,ASSESSMENT);assert.equal(evidence.criterion_id,CRITERION);assert.equal(evidence.source,'PIT_RETURN');assert.equal(evidence.pit_export_id,EXPORT);
    assert.equal(api.writes.find(w=>w.table==='mmm_score_proposals').value.proposed_score,status==='COMPLETE'?5:3);
  });
}
test('PIT return handles query failure without writes or internal diagnostics',async()=>{
  const api=setup({readError:true});const response=await api.request();assert.equal(response.status,500);assert.equal(api.writes.length,0);assert.equal((await response.text()).includes('private-database-message'),false);
});
test('PIT return preserves explicit RLS denial without exposing database details',async()=>{
  const api=setup({writeError:{code:'42501',message:'private-database-message'}});const response=await api.request();assert.equal(response.status,403);assert.equal(api.writes.length,1);assert.equal((await response.text()).includes('private-database-message'),false);
});
test('PIT return does not report success without an inserted evidence row',async()=>{
  const api=setup({noEvidence:true});assert.equal((await api.request()).status,500);assert.equal(api.writes.length,1);
});
test('PIT return method guards do not use credentials or database',async()=>{
  const api=setup({env:{PIT_RETURN_SERVICE_TOKEN:undefined}});assert.equal((await api.request(undefined,null,'OPTIONS')).status,200);assert.equal((await api.request(undefined,null,'GET')).status,405);assert.equal(api.clients,0);
});
test('PIT return rejects malformed JSON without database access',async()=>{
  const api=setup();assert.equal((await api.rawRequest('{broken')).status,400);assert.equal(api.clients,0);assert.equal(api.writes.length,0);
});
test('PIT return enforces its raw byte limit before parsing or database access',async()=>{
  const api=setup();assert.equal((await api.rawRequest(' '.repeat(65537))).status,413);assert.equal(api.clients,0);assert.equal(api.writes.length,0);
});
test('PIT return fails closed if the authentication runtime fails',async()=>{
  const api=setup({crypto:{subtle:{importKey:async()=>{throw new Error('synthetic-private-auth-error');}}}});const response=await api.request();assert.equal(response.status,503);assert.equal(api.clients,0);assert.equal((await response.text()).includes('synthetic-private-auth-error'),false);
});
test('PIT return uses real Supabase query/insert semantics with an offline transport',async()=>{
  const api=setup({actualSDK:true});const response=await api.request();assert.equal(response.status,201);assert.equal(api.reads.length,6);assert.equal(api.writes.length,3);
  for(const table of ['mmm_pit_exports','mmm_assessments','mmm_frameworks'])assert.ok(api.reads.find(read=>read.table===table).filters.some(([column,value])=>column==='organisation_id'&&value===ORG));
});
test('PIT return preserves real Supabase RLS error semantics with an offline transport',async()=>{
  const api=setup({actualSDK:true,writeError:{code:'42501',message:'synthetic-private-database-diagnostic'}});const response=await api.request();assert.equal(response.status,403);assert.equal(api.writes.length,1);assert.equal((await response.text()).includes('synthetic-private-database-diagnostic'),false);
});
