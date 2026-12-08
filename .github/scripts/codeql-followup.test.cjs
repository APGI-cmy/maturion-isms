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
