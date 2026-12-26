import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  { ignores: ['dist', '.cloudflare', 'node_modules', 'coverage', 'supabase/functions', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      // One confirmation path: useConfirm(). Native dialogs are never allowed.
      'no-restricted-globals': ['error', 'confirm', 'alert', 'prompt'],
      'no-restricted-properties': [
        'error',
        ...['confirm', 'alert', 'prompt'].map((property) => ({ object: 'window', property, message: 'Use useConfirm() / ConfirmDialog.' })),
      ],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
)
