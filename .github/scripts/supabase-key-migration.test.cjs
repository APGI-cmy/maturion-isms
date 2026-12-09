'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../../node_modules/typescript');
const root = path.resolve(__dirname, '../..');
function loadKeys(env) {
  const source=fs.readFileSync(path.join(root,'supabase/functions/_shared/supabase-keys.ts'),'utf8');
  const sandbox={exports:{},Deno:{env:{get:name=>env[name]}}};
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,sandbox);
  return sandbox.exports;
}
// Deliberately invalid fixtures; no provider values or external requests are used.
const secret='sb_secret_fixture_only_not_a_valid_provider_key';
const publishable='sb_publishable_fixture_only_not_a_valid_provider_key';
test('server clients prefer the modern secret dictionary over the legacy JWT',()=>{
  assert.equal(loadKeys({SUPABASE_SECRET_KEYS:JSON.stringify({default:secret}),SUPABASE_SERVICE_ROLE_KEY:'invalid-legacy-fixture'}).getSupabaseServerKey(),secret);
});
test('public clients select publishable keys independently of privileged keys',()=>{
  const keys=loadKeys({SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:publishable}),SUPABASE_SECRET_KEYS:JSON.stringify({default:secret}),SUPABASE_ANON_KEY:'invalid-anon-fixture'});
  assert.equal(keys.getSupabasePublicKey(),publishable);
});
test('owner-selected named keys allow rotation without relying on JSON property order',()=>{
  const keys=loadKeys({SUPABASE_SECRET_KEYS:JSON.stringify({default:secret,rotation:'sb_secret_other_invalid_fixture'}),APGI_SUPABASE_SECRET_KEY_NAME:'rotation'});
  assert.equal(keys.getSupabaseServerKey(),'sb_secret_other_invalid_fixture');
  assert.equal(loadKeys({SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({rotation:publishable}),APGI_SUPABASE_PUBLISHABLE_KEY_NAME:'rotation'}).getSupabasePublicKey(),publishable);
});
test('legacy compatibility is limited to absent modern dictionaries',()=>{
  const keys=loadKeys({SUPABASE_SERVICE_ROLE_KEY:'invalid-legacy-fixture',SUPABASE_ANON_KEY:'invalid-anon-fixture'});
  assert.equal(keys.getSupabaseServerKey(),'invalid-legacy-fixture');
  assert.equal(keys.getSupabasePublicKey(),'invalid-anon-fixture');
  assert.equal(loadKeys({}).getSupabaseServerKey(),'');
  assert.equal(loadKeys({}).getSupabasePublicKey(),'');
});
for(const dictionary of ['', '{bad-json-private-fixture', 'null','[]','{}',JSON.stringify({default:publishable}),JSON.stringify({default:123})]) {
  test(`bad modern server configuration fails closed: ${dictionary.slice(0,12)}`,()=>{
    assert.throws(()=>loadKeys({SUPABASE_SECRET_KEYS:dictionary,SUPABASE_SERVICE_ROLE_KEY:'invalid-legacy-fixture'}).getSupabaseServerKey(),error=>error.message==='Invalid Supabase key configuration');
  });
}
test('inherited property names and missing selected keys cannot fall back to exposed legacy values',()=>{
  for(const name of ['__proto__','constructor','missing']) {
    assert.throws(()=>loadKeys({SUPABASE_SECRET_KEYS:JSON.stringify({default:secret}),APGI_SUPABASE_SECRET_KEY_NAME:name,SUPABASE_SERVICE_ROLE_KEY:'invalid-legacy-fixture'}).getSupabaseServerKey(),/Invalid Supabase key configuration/);
  }
});
test('public selection rejects privileged values and malformed dictionaries without disclosure',()=>{
  for(const dictionary of ['null',JSON.stringify({default:secret}),JSON.stringify({default:''})]) {
    assert.throws(()=>loadKeys({SUPABASE_PUBLISHABLE_KEYS:dictionary,SUPABASE_ANON_KEY:'invalid-anon-fixture'}).getSupabasePublicKey(),error=>error.message==='Invalid Supabase key configuration');
  }
});
function chatApplication({user=null,profile=null}={}) {
  const created=[];let handler;
  const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEYS:JSON.stringify({default:secret})};
  const keyModule=loadKeys(env);
  const authSource=fs.readFileSync(path.join(root,'supabase/functions/_shared/mmm-auth.ts'),'utf8');
  const auth={exports:{},Response};
  vm.runInNewContext(ts.transpileModule(authSource,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,auth);
  const source=fs.readFileSync(path.join(root,'supabase/functions/mmm-ai-chat/index.ts'),'utf8');
  const client={
    auth:{getUser:async()=>({data:{user},error:user?null:{message:'invalid'}})},
    from:table=>{
      assert.equal(table,'mmm_profiles');
      const query={select:()=>query,eq:(name,value)=>{assert.equal(name,'id');assert.equal(value,user.id);return query;},maybeSingle:async()=>({data:profile,error:null})};
      return query;
    },
  };
  const sandbox={exports:{},Response,Request,Headers,console:{log(){},error(){}},Deno:{env:{get:name=>env[name]},serve:fn=>{handler=fn;}}};
  sandbox.require=name=>{
    if(name.includes('supabase-keys'))return keyModule;
    if(name.includes('mmm-auth'))return auth.exports;
    if(name.includes('supabase-js'))return {createClient:(url,key)=>{created.push({url,key});return client;}};
    if(name.includes('/http/'))return {serve:fn=>{handler=fn;}};
    if(name.includes('mmm-aimc-client'))return {callAimc:async()=>{throw new Error('Unexpected external request');}};
    throw new Error('Unexpected module in test');
  };
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,sandbox);
  return {created,send:authorization=>handler(new Request('https://fixture.invalid',{method:'POST',headers:authorization?{Authorization:authorization}:{},body:'{}'}))};
}
test('the actual chat handler uses the modern server key and still denies unauthenticated callers',async()=>{
  const app=chatApplication();
  for(const authorization of [undefined,'Bearer invalid-user-fixture']) {
    const response=await app.send(authorization);
    assert.equal(response.status,401);
  }
  assert.equal(app.created.length,2);
  for(const call of app.created)assert.equal(call.key,secret);
});

test('modern server keys preserve the real membership and ADMIN role checks',async()=>{
  for(const profile of [null,{organisation_id:'tenant-fixture',role:'VIEWER'}]) {
    const app=chatApplication({user:{id:'user-fixture'},profile});
    assert.equal((await app.send('Bearer invalid-but-locally-accepted-user-fixture')).status,403);
  }
  const admin=chatApplication({user:{id:'user-fixture'},profile:{organisation_id:'tenant-fixture',role:'ADMIN'}});
  // An authorised caller reaches request validation; no AI or database mutation is made.
  assert.equal((await admin.send('Bearer invalid-but-locally-accepted-user-fixture')).status,400);
});
