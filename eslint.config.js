import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const unsafeSql =
  'This can allow SQL injection. Use $queryRaw, $executeRaw or Prisma.sql as a template tag, which send values separately from the SQL.';

export default defineConfig([
  globalIgnores([
    '**/dist/',
    '**/.next/',
    '**/.expo/',
    '**/coverage/',
    '**/generated/',
    '**/next-env.d.ts',
    '**/playwright-report/',
    '**/test-results/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    rules: {
      'no-restricted-properties': [
        'error',
        { property: '$queryRawUnsafe', message: unsafeSql },
        { property: '$executeRawUnsafe', message: unsafeSql },
        { object: 'Prisma', property: 'raw', message: unsafeSql },
      ],
    },
  },
  {
    files: ['apps/web/src/**'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['illustrations/models/**'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/mobile/src/**'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // So that the library is easy to replace.
    files: ['apps/mobile/src/**'],
    ignores: ['apps/mobile/src/lib/google-sign-in*'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          name: 'react-native-nitro-google-signin',
          message: 'Use src/lib/google-sign-in.ts instead.',
        },
      ],
    },
  },
  prettier,
]);
