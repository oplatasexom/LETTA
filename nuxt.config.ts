import tailwindcss from '@tailwindcss/vite'

const DAY = 60 * 60 * 24
const cacheFor = (seconds: number, immutable = false) => ({
  headers: { 'cache-control': `public, max-age=${seconds}${immutable ? ', immutable' : ''}` },
})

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
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/myriadpro-600.woff2', crossorigin: 'anonymous' },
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
    // Сервис схем сборки (backend/). В сборке пусто: адрес задаётся через NUXT_ASSEMBLY_API_URL
    assemblyApiUrl: process.env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:8000',
    // Заявки с форм: NUXT_LEADS_*, описание — в .env.example
    leads: {
      dir: '',
      retentionDays: 30,
      journalOnly: false,
      smtp: { host: '', port: 465, tls: '', user: '', password: '', from: '', to: '' },
      telegram: { botToken: '', chatId: '', apiBase: 'https://api.telegram.org', polling: true, remindAfterMinutes: 30, remindHours: '9-21' },
    },
    public: {
      apiBase: '/api/v1',
    },
  },

  routeRules: {
    '/privacy': { robots: false },
    '/api/**': { headers: { 'x-robots-tag': 'noindex' } },
    '/fonts/**': cacheFor(365 * DAY, true),
    '/images/**': cacheFor(30 * DAY),
    '/og/**': cacheFor(30 * DAY),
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
      weights: [400, 600],
      styles: ['normal'],
    },
    families: [
      { name: 'Myriad Pro', provider: 'local' },
    ],
  },

  image: {
    quality: 80,
    screens: {
      'xs': 360,
      'sm': 640,
      'md': 768,
      'lg': 1024,
      'xl': 1280,
      '2xl': 1440,
      '3xl': 1920,
    },
    ipx: {
      maxAge: 365 * DAY,
      modifiers: { format: 'webp' },
    },
  },

  ogImage: { enabled: false },

  robots: {
    groups: [
      { userAgent: '*', allow: ['/'] },
      {
        userAgent: 'Yandex',
        allow: ['/'],
        cleanParam: [
          'utm_source&utm_medium&utm_campaign&utm_content&utm_term&yclid&gclid&fbclid',
          'sort&perPage /catalog',
        ],
      },
    ],
  },

  seo: {
    fallbackTitle: false,
    // sort и perPage в canonical не попадают: это тот же список в другом порядке
    canonicalQueryWhitelist: ['page', 'category', 'collection', 'color', 'material', 'priceMin', 'priceMax'],
  },

  sitemap: {
    sources: ['/api/__sitemap__/urls'],
  },
})
