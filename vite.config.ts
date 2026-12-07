import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { brand } from './src/config/brand.ts'

// https://vite.dev/config/
export default defineConfig({
  build: {
    // Le SDK Firebase pèse ~850 Ko à lui seul ; il est précaché par le service worker.
    chunkSizeWarningLimit: 1000,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'logo.jpg'],
      manifest: {
        // Valeurs par défaut de brand.ts (le manifeste est figé au build ; le nom saisi dans
        // Paramètres s'affiche dans l'app mais pas sous l'icône installée).
        name: brand.associationName,
        short_name: brand.associationName.split(/[:—–-]/)[0].trim().slice(0, 12),
        description: "Gestion d'association — membres, cotisations, événements",
        theme_color: brand.colors.primary,
        lang: 'fr',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,webmanifest}'],
        navigateFallback: '/index.html',
        // Photos Cloudinary : mises en cache pour rester visibles hors ligne.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/res\.cloudinary\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'cloudinary-images',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
