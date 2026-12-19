import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2025-02-01',
  devtools: { enabled: false },
  srcDir: 'app/',
  serverDir: 'server/',
  dir: {
    public: fileURLToPath(new URL('./public', import.meta.url))
  },
  alias: {
    '#shared': fileURLToPath(new URL('./shared', import.meta.url))
  },
  css: [
    '~/assets/css/tokens.css',
    '~/assets/css/base.css',
    '~/assets/css/layout.css',
    '~/assets/css/components.css'
  ],
  nitro: {
    preset: 'node-server'
  },
  app: {
    head: {
      title: 'FindIt',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'FindIt — نظام إدارة المفقودات والموجودات (Lost & Found MVP)'
        }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ]
    }
  }
})
