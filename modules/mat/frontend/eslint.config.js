// Preserve the existing module rules while moving off ESLint 8's vulnerable
// file-entry-cache -> flat-cache -> rimraf -> glob 7 dependency chain.
import {FlatCompat} from '@eslint/eslintrc';
import js from '@eslint/js';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import legacy from './.eslintrc.cjs';

const compat = new FlatCompat({
  baseDirectory: path.dirname(fileURLToPath(import.meta.url)),
  recommendedConfig: js.configs.recommended,
});

export default compat.config(legacy);
