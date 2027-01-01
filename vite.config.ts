import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// '/' when served from a domain root or the dev server; '/LifeAssistant/'
// when the GitHub Pages workflow sets BASE_PATH, because the site lives under
// a subpath there
const base = process.env.BASE_PATH ?? '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { importScripts: ['refresh-old-pages.js'] },
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Life Assistant',
        short_name: 'Life',
        description:
          'Haftanı, marketini, paranı ve büyük alımlarını bilen kişisel asistan',
        lang: 'tr',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#f1f4f3',
        theme_color: '#f1f4f3',
        // long-press on the installed icon
        shortcuts: [
          { name: 'Harcama gir', url: `${base}?add=harcama` },
          { name: 'Söyle', url: `${base}say` },
          { name: 'Market listesi', url: `${base}lists` },
        ],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
})
