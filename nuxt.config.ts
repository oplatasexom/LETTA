import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({

  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',
    '@nuxt/image',
    '@vueuse/nuxt',
    '@nuxtjs/seo',
  ],

  components: [
    { path: '~/components', pathPrefix: false },
  ],

  devtools: { enabled: true },

  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      titleTemplate: '%s — LETTA',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'format-detection', content: 'telephone=no' },
        { name: 'theme-color', content: '#ffffff' },
      ],
      link: [
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/myriadpro-400.woff2', crossorigin: 'anonymous' },
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/myriadpro-700.woff2', crossorigin: 'anonymous' },
      ],
    },
  },

  css: ['~/assets/css/main.css'],

  site: {
    name: 'LETTA',
    description: 'Мебель LETTA — недорогая, качественная и практичная мебель российского производства. Каталог, партнёрская программа, прайс-лист для дилеров.',
    defaultLocale: 'ru',
  },

  runtimeConfig: {
    public: {
      apiBase: '/api/v1',
      features: {
        /** разделы каталога: /catalog и /catalog/{категория} */
        catalog: true,
        /** карточка товара: /product/{slug} */
        product: true,
      },
    },
  },

  routeRules: {
    '/privacy': { robots: false },
  },
  compatibilityDate: '2026-08-13',

  nitro: {
    preset: 'node-server',
    compressPublicAssets: { gzip: true, brotli: true },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },

  eslint: {
    config: {
      stylistic: true,
    },
  },

  fonts: {
    defaults: {
      weights: [400, 600, 700],
      styles: ['normal'],
    },
    families: [
      { name: 'Myriad Pro', provider: 'local' },
    ],
  },

  image: {
    quality: 82,
    format: ['avif', 'webp', 'jpeg'],
    screens: {
      'xs': 360,
      'sm': 640,
      'md': 768,
      'lg': 1024,
      'xl': 1280,
      '2xl': 1440,
      '3xl': 1920,
    },
  },

  ogImage: { enabled: false },

  seo: { fallbackTitle: false },

  sitemap: {
    sources: ['/api/__sitemap__/urls'],
  },
})
