// Parse source syntax separately: a scanner's tolerant parser is not proof of valid syntax.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const requireTool = createRequire(path.join(process.env.APGI_FREE_CHECKS_TOOLS, 'tools-node', 'package.json'));
const ts = requireTool('typescript');
const names = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const errors = [];
for (const name of names) {
  const extension = path.extname(name).toLowerCase();
  const kind = extension === '.tsx' ? ts.ScriptKind.TSX : extension === '.jsx' ? ts.ScriptKind.JSX : ['.ts', '.mts', '.cts'].includes(extension) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const source = ts.createSourceFile(name, fs.readFileSync(name, 'utf8'), ts.ScriptTarget.Latest, true, kind);
  for (const diagnostic of source.parseDiagnostics) {
    const location = source.getLineAndCharacterOfPosition(diagnostic.start || 0);
    errors.push({ path: name, line: location.line + 1, code: `TS${diagnostic.code}` });
  }
}
console.log(JSON.stringify({ files: names.length, errors }));
process.exitCode = errors.length ? 1 : 0;
