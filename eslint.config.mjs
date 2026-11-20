// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: [
      'backend/**',
      'design/**',
      'promo/**',
      // nuxt-link-checker разбирает *.md, а правила ниже рассчитаны на код и в Markdown роняют ESLint
      '**/*.md',
      'shared/types/api.d.ts',
      'server/mocks/leads.log.json',
    ],
  },
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: true }],
    },
  },
)
