'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../../node_modules/typescript');
const root = path.resolve(__dirname, '../..');
const payload = '<img src=x onerror="window.pwned=true"><svg onload="window.pwned=true">';

async function sanitizer() {
  const { JSDOM } = await import('../../node_modules/jsdom/lib/api.js');
  const { createRequire } = require('node:module');
  const requireLegacy = createRequire(path.join(root, 'apps/maturion-maturity-legacy/package.json'));
  const dom = new JSDOM('<!doctype html><body></body>');
  return { dom, purify: requireLegacy('dompurify')(dom.window) };
}

test('application HTML sanitizer preserves formatting and removes active content', async () => {
  const { dom, purify } = await sanitizer();
  try {
    const source = fs.readFileSync(path.join(root, 'apps/maturion-maturity-legacy/src/lib/security.ts'), 'utf8');
    const exports = {};
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
      exports,
      require: name => { assert.equal(name, 'dompurify'); return { default: purify }; },
    });
    const clean = exports.sanitizeHtml('<p onclick="bad()">Useful <strong>formatting</strong></p>' + payload + '<script>bad()</script><a href="javascript:bad()">link</a>');
    dom.window.document.body.innerHTML = clean;
    assert.equal(dom.window.document.querySelector('script,img,svg,a,[onclick],[onerror],[onload]'), null);
    assert.equal(dom.window.document.querySelector('strong').textContent, 'formatting');
    assert.ok(dom.window.document.body.textContent.includes('Useful'));
  } finally { dom.window.close(); }
});

test('DOMPurify template boundaries remain safe after HTML reparsing', async () => {
  // Inert variants of the upstream GHSA-hrxw-jjj6-2g2j and GHSA-qm7q-q8h9-jg8q cases.
  // The application does not enable SAFE_FOR_TEMPLATES; this tests the dependency repair.
  const { dom, purify } = await sanitizer();
  try {
    for (const html of [
      '<form><div>{</form><form>{APGI_TEMPLATE_BOUNDARY}</form>}',
      '<b><i>}<x></x>}{</i>{APGI_TEMPLATE_BOUNDARY}</b>}',
      '<p>{{APGI_TEMPLATE_BOUNDARY}}</p>',
    ]) {
      let output = purify.sanitize(html, { SAFE_FOR_TEMPLATES: true });
      for (let reparse = 0; reparse < 3; reparse++) {
        dom.window.document.body.innerHTML = output;
        assert.doesNotMatch(dom.window.document.body.textContent, /\{\{|\}\}/);
        output = dom.window.document.body.innerHTML;
      }
    }
  } finally { dom.window.close(); }
});

function typescriptExports(file) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, URL });
  return exports;
}

test('checkout only accepts HTTPS Stripe Checkout destinations', () => {
  const { checkoutRedirectUrl } = typescriptExports('apps/maturion-maturity-legacy/src/lib/checkoutRedirect.ts');
  assert.equal(checkoutRedirectUrl('https://checkout.stripe.com/c/pay/example'), 'https://checkout.stripe.com/c/pay/example');
  for (const url of ['javascript:alert(1)', '//evil.invalid', 'https://checkout.stripe.com.evil.invalid/', 'https://checkout.stripe.com@evil.invalid/', 'http://checkout.stripe.com/', 'https://checkout.stripe.com:444/', 42]) {
    assert.throws(() => checkoutRedirectUrl(url));
  }
});

test('upload metadata cannot mutate a prototype or carry constructor gadgets', () => {
  const { mergeUploadMetadata } = typescriptExports('supabase/functions/_shared/upload-metadata.ts');
  const target = { upload_context: 'framework_source' };
  const originalPrototype = Object.getPrototypeOf(target);
  mergeUploadMetadata(target, JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"prototype":{},"framework_id":"framework-1"}'));
  assert.equal(Object.getPrototypeOf(target), originalPrototype);
  assert.equal(target.polluted, undefined);
  assert.equal(Object.hasOwn(target, '__proto__'), false);
  assert.equal(Object.hasOwn(target, 'constructor'), false);
  assert.equal(target.framework_id, 'framework-1');
});

async function ui(file, functions, html) {
  const { JSDOM } = await import('../../node_modules/jsdom/lib/api.js');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.invalid' });
  const context = dom.getInternalVMContext();
  const source = fs.readFileSync(path.join(root, 'apps/pit/Legacy/src/frontend', file), 'utf8');
  // Expose closure functions only in this isolated test, leaving production API unchanged.
  const end = source.lastIndexOf('})();');
  assert.ok(end >= 0);
  vm.runInContext(source.slice(0, end) + `window.testApi={${functions.join(',')}};\n` + source.slice(end), context);
  return dom;
}

test('health report fields remain text, including attribute-breaking input', async () => {
  const dom = await ui('app-main.js', ['displayHealthReport'], '<div id="health-report-display"></div>');
  dom.window.testApi.displayHealthReport({ timestamp: payload, summary: { total: payload, passed: 0, failed: 1 }, checks: { [payload]: [{ id: payload, name: payload, message: payload, severity: 'low', passed: false }] } });
  const target = dom.window.document.getElementById('health-report-display');
  assert.equal(target.querySelector('img,svg,[onerror],[onload]'), null);
  assert.ok(target.textContent.includes(payload));
  dom.window.close();
});

test('QA test and corrective action rendering cannot create attacker elements', async () => {
  const dom = await ui('qa-dashboard.js', ['renderTestList', 'renderCorrectiveActions'], '<div data-testid="TID-QA-TEST-LIST"></div><div data-testid="TID-QA-ACTIONS-LIST"></div>');
  const rows = [{ id: payload, name: payload, description: payload, category: '"><img src=x onerror=alert(1)>', passed: false }, { id: '2', name: payload, description: '', category: '__proto__', passed: false }];
  dom.window.testApi.renderTestList(rows);
  dom.window.testApi.renderCorrectiveActions(rows);
  assert.equal(dom.window.document.querySelector('img,svg,[onerror],[onload]'), null);
  assert.ok(dom.window.document.body.textContent.includes(payload));
  dom.window.close();
});

test('timeline tooltip handles every mode and prototype property names as plain text', async () => {
  const dom = await ui('timelines-unified.js', ['updateDragTooltip'], '<div id="timeline-drag-tooltip"></div>');
  for (const mode of ['move', 'resize-left', 'resize-right', 'other', 'constructor']) {
    dom.window.testApi.updateDragTooltip(10, 20, payload, mode);
    assert.equal(dom.window.document.querySelector('img,svg,[onerror],[onload]'), null);
    assert.ok(dom.window.document.body.textContent.includes(payload));
  }
  dom.window.close();
});

function onboarding({ profile = { organisation_id: 'org-1', role: 'ADMIN' }, profileError = null, authenticated = true } = {}) {
  let handler;
  const calls = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: authenticated ? { id: 'user-1' } : null }, error: null }) },
    from(table) {
      const query = {
        select() { return query; }, eq() { return query; },
        maybeSingle: async () => ({ data: profile, error: profileError }),
        update(value) { calls.push({ operation: 'update', table, value }); return query; },
        insert(value) { calls.push({ operation: 'insert', table, value }); return query; },
        upsert: async value => { calls.push({ operation: 'upsert', table, value }); return { error: null }; },
        single: async () => ({ data: { id: 'org-1' }, error: null }),
      };
      return query;
    },
  };
  const source = fs.readFileSync(path.join(root, 'supabase/functions/mmm-org-create/index.ts'), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(compiled, {
    exports: {}, Request, Response, console: { log() {}, error() {} },
    Deno: { env: { get: () => 'test-only-config' }, serve: callback => { handler = callback; } },
    require: name => {
      if (name.startsWith('https://')) return { createClient: () => db };
      if (name.includes('supabase-keys')) return {
        getSupabaseServerKey: () => typescriptExports('supabase/functions/_shared/supabase-keys.ts')
          .getSupabaseServerKey(key => key === 'SUPABASE_SERVICE_ROLE_KEY' ? 'test-only-config' : undefined),
      };
      return { corsHeaders: () => ({}), jsonResponse: (data, status) => Response.json(data, { status }) };
    },
  });
  return { calls, send: (body, auth = true) => handler(new Request('https://example.invalid', { method: 'POST', headers: auth ? { Authorization: 'Bearer synthetic-token' } : {}, body: JSON.stringify(body) })) };
}

test('onboarding denies non-admin members without privileged writes', async () => {
  for (const role of ['VIEWER', 'AUDITOR', null, 'admin']) {
    const app = onboarding({ profile: { organisation_id: 'org-1', role } });
    assert.equal((await app.send({ name: 'Company', tier: 'STARTER' })).status, 403);
    assert.deepEqual(app.calls, []);
  }
});

test('onboarding membership errors fail closed and missing JWT cannot write', async () => {
  const error = onboarding({ profile: null, profileError: { message: 'unavailable' } });
  assert.equal((await error.send({ name: 'Company', tier: 'STARTER' })).status, 500);
  assert.deepEqual(error.calls, []);
  const app = onboarding();
  assert.equal((await app.send({ name: 'Company', tier: 'STARTER' }, false)).status, 401);
  assert.deepEqual(app.calls, []);
});

test('onboarding rejects malformed input and preserves authorised create/update flows', async () => {
  for (const body of [null, [], { name: 'Company', tier: 'INVALID' }, { name: 'Company', tier: 'STARTER', context: [] }]) {
    const app = onboarding();
    assert.equal((await app.send(body)).status, 400);
    assert.deepEqual(app.calls, []);
  }
  const admin = onboarding();
  assert.equal((await admin.send({ name: 'Company', tier: 'STARTER', context: { fullName: 'Owner', title: 'Director' } })).status, 200);
  assert.deepEqual(admin.calls.map(row => row.operation), ['update']);
  const fresh = onboarding({ profile: null });
  assert.equal((await fresh.send({ name: 'Company', tier: 'STARTER' })).status, 201);
  assert.deepEqual(fresh.calls.map(row => row.operation), ['insert', 'upsert']);
});

function requeue({ owned = true, membershipError = false } = {}) {
  let handler;
  const writes = [];
  const doc = { id: 'doc-1', organization_id: 'org-1', file_name: 'course.pdf', file_path: 'org/org-1/uploads/course.pdf' };
  const makeClient = authed => ({
    auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
    rpc: async () => ({ data: [{ organization_id: 'org-1' }], error: membershipError ? {} : null }),
    functions: { invoke: async () => ({ error: null }) },
    from(table) {
      const filters = {};
      const query = {
        select() { return query; },
        eq(key, value) { filters[key] = value; return query; },
        maybeSingle: async () => ({ data: owned ? doc : null, error: null }),
        update() { assert.equal(authed, false); writes.push(['update', table]); return query; },
        delete() { assert.equal(authed, false); writes.push(['delete', table]); return query; },
        single: async () => { assert.equal(filters.organization_id, 'org-1'); return { data: doc, error: null }; },
        then(resolve) { return Promise.resolve({ error: null }).then(resolve); },
      };
      return query;
    },
  });
  const source = fs.readFileSync(path.join(root, 'apps/maturion-maturity-legacy/supabase/functions/requeue-pending-document/index.ts'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports: {}, URL, Request, Response, crypto: require('node:crypto').webcrypto,
    console: { log() {}, warn() {}, error() {} },
    Deno: { env: { get: () => 'test-only-config' } },
    require: name => name.includes('supabase-js') ? { createClient: (url, key, options) => makeClient(Boolean(options)) } : name.includes('http/server') ? { serve: callback => { handler = callback; } } : {},
  });
  return { writes, send: (origin = 'https://lovableproject.com') => handler(new Request('https://example.invalid', { method: 'POST', headers: { Authorization: 'Bearer synthetic-token', Origin: origin }, body: JSON.stringify({ documentId: 'doc-1' }) })) };
}

test('requeue denies cross-tenant IDs and failed membership before privileged writes', async () => {
  for (const options of [{ owned: false }, { membershipError: true }]) {
    const app = requeue(options);
    assert.ok([400, 404].includes((await app.send()).status));
    assert.deepEqual(app.writes, []);
  }
  const authorised = requeue();
  assert.equal((await authorised.send()).status, 200);
  assert.deepEqual(authorised.writes, [['delete', 'ai_document_chunks'], ['update', 'ai_documents']]);
});

test('requeue rejects origin lookalikes, malformed URLs and untrusted origins', async () => {
  for (const origin of ['https://lovableproject.com.evil.invalid', 'https://attacklovableproject.com', 'http://preview.lovableproject.com', 'https://preview.lovableproject.com:444', 'https://preview.lovableproject.com/path', 'null']) {
    const app = requeue();
    assert.equal((await app.send(origin)).status, 403, origin);
    assert.deepEqual(app.writes, []);
  }
  assert.equal((await requeue().send('https://preview.lovableproject.com')).status, 200);
});

test('upgraded MCP serves valid contracts and rejects inherited/path-traversal agent IDs', { timeout: 30_000 }, async () => {
  const { createRequire } = require('node:module');
  const requireMcp = createRequire(path.join(root, 'mcp-servers/agent-bootstrap/package.json'));
  const { Client } = requireMcp('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = requireMcp('@modelcontextprotocol/sdk/client/stdio.js');
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => ['PATH', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'APPDATA', 'LOCALAPPDATA'].includes(key.toUpperCase())));
  const transport = new StdioClientTransport({ command: process.execPath, args: [path.join(root, 'mcp-servers/agent-bootstrap/index.js')], cwd: root, env });
  const client = new Client({ name: 'security-regression', version: '1.0.0' });
  try {
    await client.connect(transport);
    for (const id of ['list', 'qa-builder']) {
      const result = await client.callTool({ name: 'agent_bootstrap', arguments: { agent_id: id } });
      assert.notEqual(result.isError, true);
      assert.ok(result.content.some(item => item.type === 'text' && item.text.length > 100));
    }
    for (const id of ['constructor', '__proto__', 'toString', '../../outside']) {
      const result = await client.callTool({ name: 'agent_bootstrap', arguments: { agent_id: id } });
      assert.equal(result.isError, true);
      assert.ok(result.content.some(item => item.type === 'text' && item.text.includes('Unrecognized agent_id')));
    }
  } finally { await client.close(); }
});
