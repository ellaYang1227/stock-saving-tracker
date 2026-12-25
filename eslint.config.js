import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import { reactRefresh } from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  // database.types.ts 由 Supabase CLI 產生；supabase/functions 是 Deno 程式，由 Supabase CLI 檢查與部署
  globalIgnores(['dist', 'coverage', 'test-results', 'playwright-report', 'src/lib/database.types.ts', 'supabase/functions']),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-alert': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-warning-comments': ['warn', { terms: ['todo', 'fixme', 'hack', 'xxx'] }],
      // 刻意不用的參數以 _ 開頭
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite()],
    languageOptions: { globals: globals.browser },
  },
  {
    // 頁面與功能不自己寫原生的按鈕、欄位、視窗，用 src/components 的共用元件；
    // 真的不能用時加 eslint-disable-next-line，並在 -- 後面寫原因
    files: ['src/{app,pages,features}/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXOpeningElement[name.name=/^(button|input|select|textarea|dialog)$/]',
          message: '用 src/components 的共用元件（ui/Button、form/、sheet/）；沒有適合的就先做成共用元件',
        },
      ],
    },
  },
  {
    // 設定檔與腳本不在 tsconfig 裡，不做需要型別的檢查
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
])
