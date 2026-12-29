// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const bannedMath = [
  'random',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'pow',
  'exp',
  'expm1',
  'log',
  'log2',
  'log10',
  'log1p',
  'sqrt',
  'cbrt',
  'hypot',
  'sinh',
  'cosh',
  'tanh',
].map((property) => ({
  object: 'Math',
  property,
  message:
    'Determinism rule: no Math.random or transcendental functions in sim/ai. Use rng.ts or baked integer tables.',
}));

const timeGlobals = [
  'Date',
  'performance',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'window',
  'document',
  'navigator',
  'localStorage',
  'indexedDB',
  'fetch',
  'crypto',
  'self',
].map((name) => ({
  name,
  message: 'Determinism/headless rule: sim and ai must not touch time or browser APIs.',
}));

export default tseslint.config(
  {
    ignores: [
      'node_modules',
      '.claude',
      'dist',
      'coverage',
      'spike',
      'tools/.cache',
      'test-results',
      'playwright-report',
      // A plain service worker template; the build fills in its placeholders (Phase 16a).
      'packages/app/sw',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  // ---- Determinism bans (CLAUDE.md rule 3). Never disable these. ----
  {
    files: ['packages/sim/**/*.ts', 'packages/ai/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-properties': ['error', ...bannedMath],
      'no-restricted-globals': ['error', ...timeGlobals],
      'no-restricted-syntax': [
        'error',
        { selector: 'ForInStatement', message: 'Iterate records with sortedIds(), never for…in.' },
        {
          selector:
            "CallExpression[callee.object.name='Object'][callee.property.name=/^(keys|values|entries)$/]",
          message: 'Object.keys/values/entries order is not a sorted order. Use sortedIds().',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-*',
                'pixi.js',
                'comlink',
                'idb',
                '@anno/render',
                '@anno/ui',
                '@anno/app',
              ],
              message:
                'sim/ai are headless and must not import UI, rendering or browser libraries.',
            },
          ],
        },
      ],
    },
  },
  // The one place allowed to read raw key order: they sort it immediately.
  {
    files: ['packages/sim/src/util/sortedIds.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['packages/render/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*', '@anno/sim', '@anno/ui'],
              message: 'render reads view models only.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['pixi.js', '@anno/sim', '@anno/render'],
              message: 'ui reads view models only.',
            },
          ],
        },
      ],
    },
  },
  // Playwright takes the promise of an async condition itself for "true" and does not wait at all
  // (found on 29 December 2026: a test ran on too early and failed now and then).
  {
    files: ['tests/**/*.ts', 'tools/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name='waitForFunction'] > ArrowFunctionExpression[async=true]",
          message:
            'waitForFunction does not wait for a promise. Use expect.poll with page.evaluate.',
        },
      ],
    },
  },
);
