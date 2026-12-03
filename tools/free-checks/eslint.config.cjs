const path = require('node:path');
const { createRequire } = require('node:module');
if (!process.env.APGI_FREE_CHECKS_TOOLS) throw new Error('APGI_FREE_CHECKS_TOOLS must name the external tool cache');
const requireTool = createRequire(path.join(process.env.APGI_FREE_CHECKS_TOOLS, 'tools-node', 'package.json'));
const js = requireTool('@eslint/js');
const ts = requireTool('typescript-eslint');
const globals = requireTool('globals');
module.exports = [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**'] },
  {
    files: ['**/*.{js,jsx,cjs,mjs}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...globals.node }, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { ...js.configs.recommended.rules },
  },
  ...ts.configs.recommended.map(config => ({ ...config, files: ['**/*.{ts,tsx,mts,cts}'] })),
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node }, parserOptions: { ecmaFeatures: { jsx: true } } },
  },
];
