/**
 * @file Lint rules: recommended checks plus documentation on every function and no inline comments.
 */
import js from '@eslint/js';
import jsdoc from 'eslint-plugin-jsdoc';
import globals from 'globals';

export default [
  { ignores: ['assets/vendor/'] },
  js.configs.recommended,
  jsdoc.configs['flat/recommended-error'],
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      curly: 'error',
      eqeqeq: 'error',
      'no-nested-ternary': 'error',
      'no-inline-comments': 'error',
      'no-var': 'error',
      'one-var': ['error', 'never'],
      'prefer-const': 'error',
      'jsdoc/require-jsdoc': [
        'error',
        { require: { ClassDeclaration: true, FunctionDeclaration: true, MethodDefinition: true } },
      ],
      'jsdoc/check-param-names': ['error', { checkDestructured: false }],
      'jsdoc/require-param': ['error', { checkDestructured: false }],
      'jsdoc/require-returns-description': 'off',
      'jsdoc/tag-lines': 'off',
      'jsdoc/no-undefined-types': 'off',
    },
  },
];
