'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../../node_modules/typescript');
const root = path.resolve(__dirname, '../..');

function declaration(file, name, source) {
  const text = source ?? fs.readFileSync(path.join(root, file), 'utf8');
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  let found;
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node;
    ts.forEachChild(node, visit);
  }
  visit(ast);
  assert.ok(found, `Missing production declaration ${name}`);
  return found.getText(ast);
}
function pureFunction(file, name) {
  const compiled = ts.transpileModule(declaration(file, name), {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
  const sandbox = {exports: {}};
  vm.runInNewContext(compiled, sandbox);
  return sandbox.exports[name] ?? vm.runInNewContext(name, sandbox);
}

test('response redaction allows documentation mail only at exact approved domains', () => {
  const sanitize = pureFunction('apps/maturion-maturity-legacy/src/agents/maturion/guardrails/guardrails.ts', 'sanitizeResponse');
  assert.equal(sanitize('person@example.com'), 'person@example.com');
  assert.equal(sanitize('person@organization.example'), 'person@organization.example');
  for (const email of ['person@example.com.evil.invalid', 'example.com@evil.invalid', 'person@organization.evil.invalid']) {
    assert.equal(sanitize(email), '[EMAIL_REDACTED]');
  }
});

test('XML extraction decodes entities exactly once and preserves literal encoded text', () => {
  const decode = pureFunction('supabase/functions/_shared/mmm-subject-knowledge.ts', 'decodeXmlEntities');
  assert.equal(decode('&lt;a&gt; &amp; &quot;x&quot; &apos;y&apos;'), '<a> & "x" \'y\'');
  assert.equal(decode('&amp;lt; &amp;quot; &amp;apos;'), '&lt; &quot; &apos;');
});

test('PIT project names create option text and cannot become markup', async () => {
  const {JSDOM} = await import('../../node_modules/jsdom/lib/api.js');
  const dom = new JSDOM('<input data-testid="TID-PSETUP-NAME"><select data-testid="TID-FILTER-PROJECTS"></select>', {runScripts:'outside-only'});
  try {
    const injected = '</option></select><img src=x onerror=alert(1)>';
    dom.window.document.querySelector('input').value = injected;
    Object.assign(dom.window, {projectsUpsert(){},projectsPopulateSelectors(){},renderProjectHierarchy(){},closeProjectSetup(){},navigateTo(){}});
    const html = fs.readFileSync(path.join(root,'apps/pit/Legacy/src/frontend/index.html'),'utf8');
    const sourceDocument = new JSDOM(html);
    const script = [...sourceDocument.window.document.scripts].map(node=>node.textContent).join('\n');
    sourceDocument.window.close();
    vm.runInContext(declaration('inline.js','saveProject',script)+'\nsaveProject();',dom.getInternalVMContext());
    assert.equal(dom.window.document.querySelector('img,[onerror]'), null);
    const option = dom.window.document.querySelector('select option');
    assert.equal(option.textContent, injected);
    assert.equal(option.selected, true);
  } finally {dom.window.close();}
});

for (const endpoint of ['connect-data-source','query-data-source','sync-data-source','test-data-sources-api']) {
  test(`AIMC ${endpoint} returns no exception content after a request failure`, async () => {
    const file = `packages/ai-centre/supabase/functions/${endpoint}/index.ts`;
    const compiled = ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
    let handler;
    const sandbox = {exports:{},Response,Request,console:{error(){},log(){}},Deno:{env:{get:()=> 'synthetic-configuration'}}};
    sandbox.require = name => name.includes('supabase') ? {createClient:()=> {throw new Error('synthetic-private-diagnostic');}} : {serve:callback=>{handler=callback;}};
    vm.runInNewContext(compiled,sandbox);
    assert.equal(typeof handler,'function');
    const response = await handler(new Request('https://fixture.invalid',{method:'POST',body:'{}'}));
    assert.equal(response.status,500);
    const body = await response.json();
    assert.equal(body.error,'Internal server error');
    assert.equal(JSON.stringify(body).includes('synthetic-private-diagnostic'),false);
  });
}

for (const endpoint of ['mmm-approval-decision-submit','mmm-approval-invite-accept','mmm-approval-lock-transition','mmm-approval-level1-response-submit','mmm-approval-proposed-changes-submit','mmm-approval-round-create','mmm-approval-workspace-read']) {
  test(`${endpoint} catch response retains no internal exception`, async () => {
    const file = `supabase/functions/${endpoint}/index.ts`;
    const source = fs.readFileSync(path.join(root,file),'utf8');
    const ast = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
    let catchBlock;
    function visit(node) {
      if(ts.isCatchClause(node) && node.block.getText(ast).includes("error: 'Internal server error'")) catchBlock = node;
      ts.forEachChild(node,visit);
    }
    visit(ast);
    assert.ok(catchBlock);
    const fn = `function caught(${catchBlock.variableDeclaration.getText(ast)}) ${catchBlock.block.getText(ast)}`;
    const compiled = ts.transpileModule(fn,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
    const sandbox = {Response,console:{error(){}},jsonResponse:(body,status)=>Response.json(body,{status})};
    vm.runInNewContext(compiled,sandbox);
    const response = vm.runInNewContext("caught(new Error('synthetic-private-diagnostic'))",sandbox);
    assert.equal(response.status,500);
    assert.equal(JSON.stringify(await response.json()),'{"error":"Internal server error"}');
    for (const status of [401,403]) {
      const explicit = Response.json({error:status===401?'Invalid or expired JWT':'Insufficient role'},{status});
      sandbox.explicit = explicit;
      assert.equal(vm.runInNewContext('caught(explicit)',sandbox),explicit);
    }
  });
}


// Remaining CodeQL batch, 9 December: exercise production behavior without network access.
test('secure input rejects script start tags independently of end-tag spelling', async () => {
  const {JSDOM}=await import('../../node_modules/jsdom/lib/api.js');
  const {createRequire}=require('node:module');
  const legacy=createRequire(path.join(root,'apps/maturion-maturity-legacy/package.json'));
  const dom=new JSDOM('');
  try {
    const exports={};
    const source=fs.readFileSync(path.join(root,'apps/maturion-maturity-legacy/src/lib/security.ts'),'utf8');
    vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:()=>({default:legacy('dompurify')(dom.window)}),navigator:{userAgent:'fixture'},window:{location:{href:'https://fixture.invalid'}},console:{warn(){}}});
    for(const text of ['<script>alert(1)</script >','<ScRiPt>\nalert(1)\n</ScRiPt\t>','<script src=x>','<scr<script>ipt>alert(1)']) {
      assert.equal(exports.validateSecureInput(text).isValid,false,text);
    }
    assert.equal(exports.validateSecureInput('Review the Monday plan.').isValid,true);
  } finally {dom.window.close();}
});

test('chat normalization preserves the actual plain prompt and retrieval text',()=>{
  const normalize=pureFunction('apps/maturion-maturity-legacy/supabase/functions/maturion-ai-chat/lib/utils.ts','normalizePromptText');
  for(const input of ['https://example.invalid/?a=1&b=2', 'Explain "A&B"', "Monday's plan", '<scr<script>ipt>alert(1)</script>', 'data:text/html,<svg onload=alert(1)>', 'javascript:fixture', 'Monday oncall=Alice']) {
    assert.equal(normalize(input),input);
  }
});

test('chat utility imports resolve to actual module exports after API changes',()=>{
  const directory=path.join(root,'apps/maturion-maturity-legacy/supabase/functions/maturion-ai-chat');
  const files=[path.join(directory,'index.ts'),...fs.readdirSync(path.join(directory,'lib')).filter(name=>name.endsWith('.ts')).map(name=>path.join(directory,'lib',name))];
  const program=ts.createProgram(files,{noEmit:true,allowImportingTsExtensions:true,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler});
  const checker=program.getTypeChecker();
  for(const file of files) {
    const source=program.getSourceFile(file);
    for(const statement of source.statements) {
      if(!ts.isImportDeclaration(statement)||!statement.moduleSpecifier.text.endsWith('/utils.ts'))continue;
      const symbol=checker.getSymbolAtLocation(statement.moduleSpecifier);
      assert.ok(symbol,`Unresolved utilities module in ${file}`);
      const exports=new Set(checker.getExportsOfModule(symbol).map(item=>item.name));
      for(const binding of statement.importClause?.namedBindings?.elements??[]) {
        const name=(binding.propertyName??binding.name).text;
        assert.ok(exports.has(name),`Missing utility export ${name} imported by ${path.relative(directory,file)}`);
      }
    }
  }
});

function drawingExtraction(variable,xml) {
  const file='apps/maturion-maturity-legacy/supabase/functions/process-ai-document/index.ts';
  const ast=ts.createSourceFile(file,fs.readFileSync(path.join(root,file),'utf8'),ts.ScriptTarget.Latest,true);
  let target;
  function visit(node){if(ts.isVariableDeclaration(node)&&node.name.getText(ast)===variable)target=node;ts.forEachChild(node,visit);}
  visit(ast);assert.ok(target);
  const statements=target.parent.parent.parent.statements;
  const source=statements.filter(node=>ts.isVariableStatement(node)&&node.declarationList.declarations.some(d=>['textMatches',variable].includes(d.name.getText(ast)))).map(node=>node.getText(ast)).join('\n');
  const compiled=ts.transpileModule(`function extract(slideXml,notesXml){${source}\nreturn ${variable};}`,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const sandbox={};vm.runInNewContext(compiled,sandbox);return sandbox.extract(xml,xml);
}
for(const variable of ['slideText','notesText'])test(`${variable} captures XML text without deleting/recombining tags`,()=>{
  assert.equal(drawingExtraction(variable,'<a:t>First &amp; second</a:t ><a:t xml:space="preserve">Third</a:t>'),'First &amp; second Third');
  assert.equal(drawingExtraction(variable,'<a:text>not a DrawingML text element</a:t>'),'');
  assert.equal(drawingExtraction(variable,'<a:t><scr<script>ipt>invalid child markup</a:t>'),'');
  assert.equal(drawingExtraction(variable,'<a:t>&lt;script&gt; is literal slide text</a:t>'),'&lt;script&gt; is literal slide text');
});

function legacyHandler(endpoint,failure,factory) {
  let handler;
  const file=`apps/maturion-maturity-legacy/supabase/functions/${endpoint}/index.ts`;
  const compiled=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const sandbox={exports:{},Response,Request,URL,Error,crypto:require('node:crypto').webcrypto,console:{error(){},warn(){},log(){}},Deno:{env:{get:()=> 'invalid-fixture-configuration'},serve:fn=>{handler=fn;}}};
  sandbox.require=name=>{
    if(name.includes('supabase-js'))return {createClient:factory??(()=>{throw failure;})};
    if(name.includes('/http/'))return {serve:fn=>{handler=fn;}};
    if(name.includes('/xhr@'))return {};
    throw new Error('Unexpected test import');
  };
  vm.runInNewContext(compiled,sandbox);assert.equal(typeof handler,'function');return handler;
}
for(const endpoint of ['test-data-sources-api','sync-data-source','relink-legacy-storage','requeue-pending-document'])test(`legacy ${endpoint} never returns thrown message/name/stack`,async()=>{
  const failure=new Error('synthetic-private-database-path');failure.name='PrivateDriverFailure';failure.stack='PrivateDriverFailure at /private/server/file.ts:99';
  const handler=legacyHandler(endpoint,failure);
  const response=await handler(new Request(`https://fixture.invalid/${endpoint}`,{method:'POST',headers:{Authorization:'Bearer invalid-fixture'},body:'{}'}));
  assert.equal(response.status,500);
  const text=await response.text();
  for(const diagnostic of [failure.message,failure.name,failure.stack])assert.equal(text.includes(diagnostic),false,text);
});

function photoHarness(decode=async()=>({width:4,height:2,close(){}})) {
  const state=[],refs=[];let stateIndex=0,refIndex=0,cleanup;
  const captured=[];
  const canvas={width:0,height:0,getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/png;base64,Zml4dHVyZQ=='};
  const sandbox={exports:{},Blob,File,URL:{createObjectURL:()=> 'blob:https://fixture.invalid/untrusted-file'},document:{createElement:()=>canvas},createImageBitmap:decode,navigator:{userAgent:'fixture'}};
  const hooks={useState:initial=>{const i=stateIndex++;if(!(i in state))state[i]=initial;return [state[i],v=>{state[i]=v;}];},useRef:initial=>{const i=refIndex++;return refs[i]??(refs[i]={current:initial});},useMemo:fn=>fn(),useEffect:fn=>{cleanup=fn();}};
  function compile(file){const context={...sandbox,exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,context);return context.exports;}
  sandbox.require=name=>{
    if(name==='react')return hooks;
    if(name==='react/jsx-runtime')return {jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
    if(name==='lucide-react')return {Image:()=>null,Camera:()=>null,X:()=>null};
    if(name==='./photoPreview')return compile('modules/mat/frontend/src/components/evidence/photoPreview.ts');
    throw new Error('Unexpected photo test import');
  };
  const component=compile('modules/mat/frontend/src/components/evidence/PhotoCapture.tsx');
  function render(){stateIndex=refIndex=0;return component.PhotoCapture({onCapture:file=>captured.push(file)});}
  function find(tree,type){if(!tree||typeof tree!=='object')return undefined;if(tree.type===type)return tree;for(const child of [tree.props?.children].flat(Infinity)){const found=find(child,type);if(found)return found;}}
  return {captured,render,find,cleanup:()=>cleanup?.()};
}
test('photo selection rejects active formats instead of accepting the input accept hint',async()=>{
  for(const type of ['image/svg+xml','text/html']){
    const app=photoHarness();const tree=app.render();
    await app.find(tree,'input').props.onChange({target:{files:[new File(['<svg onload="bad()"/>'],'photo.svg',{type})]}});
    assert.equal(app.captured.length,0,type);
    assert.equal(app.find(app.render(),'img'),undefined,type);
    app.cleanup();
  }
});
test('photo selection previews re-encoded pixels and preserves the original upload file',async()=>{
  const app=photoHarness();const file=new File(['invalid-synthetic-png-bytes'],'photo.png',{type:'image/png'});
  await app.find(app.render(),'input').props.onChange({target:{files:[file]}});
  const preview=app.find(app.render(),'img');assert.ok(preview);
  assert.match(preview.props.src,/^data:image\/png;base64,/);
  assert.equal(app.captured[0],file);app.cleanup();
});


test('legacy sync errors retain controlled HTTP/error-code semantics without private text',async()=>{
  for(const [message,status,code] of [['private permission exception',403,'SYNC_ACCESS_DENIED_403'],['private not found exception',404,'SYNC_RESOURCE_NOT_FOUND_404'],['private conflict exception',409,'SYNC_CONFLICT_409']]) {
    const response=await legacyHandler('sync-data-source',new Error(message))(new Request('https://fixture.invalid',{method:'POST',body:'{}'}));
    assert.equal(response.status,status);const body=await response.json();assert.equal(body.error_code,code);assert.equal(JSON.stringify(body).includes('private'),false);
  }
});
test('legacy QA list preserves success and redacts SDK error objects',async()=>{
  for(const error of [null,{message:'private driver path',stack:'private stack'}]) {
    const client={from:()=>({select:async()=>({data:error?null:[],error})})};
    const response=await legacyHandler('test-data-sources-api',null,()=>client)(new Request('https://fixture.invalid/test-data-sources-api'));
    assert.equal(response.status,error?500:200);const body=await response.json();assert.equal(JSON.stringify(body).includes('private'),false);if(!error)assert.equal(body.count,0);
  }
});
test('per-document relink failures retain an error code but never the caught exception',()=>{
  const file='apps/maturion-maturity-legacy/supabase/functions/relink-legacy-storage/index.ts';
  const ast=ts.createSourceFile(file,fs.readFileSync(path.join(root,file),'utf8'),ts.ScriptTarget.Latest,true);let caught;
  function visit(node){if(ts.isCatchClause(node)&&node.block.getText(ast).includes("base.error_code = 'unknown'"))caught=node;ts.forEachChild(node,visit);}visit(ast);assert.ok(caught);
  const sandbox={base:{},results:[],console:{error(){}}};
  const source=`function fail(${caught.variableDeclaration.getText(ast)}) ${caught.block.getText(ast)}`;
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,sandbox);
  sandbox.fail(new Error('private document stack'));assert.equal(sandbox.results[0].error_code,'unknown');assert.equal(JSON.stringify(sandbox.results).includes('private'),false);
});
test('oversized photo files cannot reach preview or upload callbacks',async()=>{
  const app=photoHarness();const file=new File(['fixture'],'photo.png',{type:'image/png'});Object.defineProperty(file,'size',{value:50*1024*1024+1});
  await app.find(app.render(),'input').props.onChange({target:{files:[file]}});assert.equal(app.captured.length,0);assert.equal(app.find(app.render(),'img'),undefined);app.cleanup();
});


test('slower photo decoding cannot replace a newer selection or upload stale data',async()=>{
  let finish;
  const app=photoHarness(file=>file.name==='first.png'?new Promise(resolve=>{finish=resolve;}):Promise.resolve({width:2,height:2,close(){}}));
  const first=new File(['fixture'],'first.png',{type:'image/png'}),second=new File(['fixture'],'second.png',{type:'image/png'});
  const pending=app.find(app.render(),'input').props.onChange({target:{files:[first]}});
  await app.find(app.render(),'input').props.onChange({target:{files:[second]}});
  finish({width:2,height:2,close(){}});await pending;assert.deepEqual(app.captured,[second]);app.cleanup();
});
test('unmounting or failed decoding cannot publish a pending or invalid photo',async()=>{
  let finish;
  const app=photoHarness(()=>new Promise(resolve=>{finish=resolve;}));
  const pending=app.find(app.render(),'input').props.onChange({target:{files:[new File(['fixture'],'photo.png',{type:'image/png'})]}});
  app.cleanup();finish({width:2,height:2,close(){}});await pending;assert.equal(app.captured.length,0);
  const failed=photoHarness(async()=>{throw new Error('private local decoder diagnostic');});
  await failed.find(failed.render(),'input').props.onChange({target:{files:[new File(['bad'],'photo.png',{type:'image/png'})]}});
  assert.equal(failed.captured.length,0);assert.equal(failed.find(failed.render(),'img'),undefined);failed.cleanup();
});


test('legacy image decoding preserves byte encoding across base64 chunk boundaries',async()=>{
  const file='modules/mat/frontend/src/components/evidence/photoPreview.ts';
  const source=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const seen=[];
  class Reader { readAsArrayBuffer(file){file.arrayBuffer().then(result=>{this.result=result;this.onload();});} }
  class Image {constructor(){this.width=4;this.height=2;}set src(value){seen.push(value);this.onload();}removeAttribute(){}}
  const canvas={width:0,height:0,getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/png;base64,Zml4dHVyZQ=='};
  const sandbox={exports:{},FileReader:Reader,Image,btoa,document:{createElement:()=>canvas}};vm.runInNewContext(source,sandbox);
  for(const size of [1,2,3,24575,24576,24577,50000]) {
    const bytes=Buffer.alloc(size);for(let i=0;i<size;i++)bytes[i]=i%256;
    await sandbox.exports.createPhotoPreview(new Blob([bytes],{type:'image/png'}));
    assert.equal(seen.at(-1),'data:image/png;base64,'+bytes.toString('base64'));
  }
});
