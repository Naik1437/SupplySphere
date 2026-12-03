import parser from '@typescript-eslint/parser';
export default [{
  files: ['api/**/*.ts','app/**/*.ts','app/**/*.tsx','prisma/**/*.ts','test/**/*.ts','test/**/*.tsx'],
  languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true }, sourceType: 'module' } },
  rules: { 'no-debugger':'error', 'no-unreachable':'error', 'no-unsafe-finally':'error', 'no-dupe-keys':'error', 'no-constant-binary-expression':'error' }
}];