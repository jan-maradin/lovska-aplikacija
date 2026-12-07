module.exports = {
  root: true,
  env: { browser: true, es2021: true },
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  plugins: ['@typescript-eslint', 'react-hooks', 'react-refresh'],
  extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended', 'plugin:react-hooks/recommended'],
  ignorePatterns: ['dist', 'dev-dist', 'node_modules', 'src/lib/database.types.ts', '*.config.js', '.eslintrc.cjs'],
  rules: {
    // ponudniki kontekstov izvažajo tudi svoje hooke (useSeja, useKarta); HMR to prenese
    'react-refresh/only-export-components': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    // Prettier brez podpičij začne vrstico z ;[ ali ;( (namerno)
    'no-extra-semi': 'off',
  },
  overrides: [{ files: ['scripts/**', 'tests/**', '*.ts'], rules: { 'no-console': 'off' } }],
}
