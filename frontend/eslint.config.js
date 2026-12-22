import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

// Names and codes that are the same in every language.
const WORD = String.raw`/^(?!\s*[→—·*]?\s*(STATION DEMO|English|Indonesia|Frontend|Backend|Infra|CSV|PDF|VS|LAT|LNG|ESC|admin@example\.com|your@email\.com|MRT-0600-NS)\s*[·—]?\s*$)[^]*[A-Za-z]{2,}/`
const TEXT_ATTRIBUTE = 'JSXAttribute[name.name=/^(title|subtitle|label|placeholder|description|alt|aria-label)$/]'
const hardCodedText = [
  `JSXText[value=${WORD}]`,
  `${TEXT_ATTRIBUTE} > Literal[value=${WORD}]`,
  `${TEXT_ATTRIBUTE} > JSXExpressionContainer > :matches(TemplateLiteral > TemplateElement[value.raw=${WORD}], ConditionalExpression > Literal[value=${WORD}])`,
  `JSXElement > JSXExpressionContainer > ConditionalExpression > Literal[value=${WORD}]`,
  `JSXElement[openingElement.name.name!="style"] > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=${WORD}]`,
  `CallExpression[callee.object.name="toast"] > :matches(Literal[value=${WORD}], TemplateLiteral)`,
].map((selector) => ({ selector, message: 'Use t() and add the text to src/i18n/locales/en.json and id.json.' }))

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/components/ui/**'],
    rules: { 'no-restricted-syntax': ['error', ...hardCodedText] },
  },
])
