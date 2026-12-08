/// <reference types="vitest" />
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { IME_PREDPOMNILNIKA_KARTE } from './src/lib/predpomnilnikKarte'
import { kartaIzDema } from './vite-karta'

// workbox-build zahteva Node 18+; lokalni Node 16 zgradi aplikacijo brez service workerja (CI teče na Node 20).
const podpiraPwa = Number(process.versions.node.split('.')[0]) >= 18
if (!podpiraPwa)
  console.warn(
    '[pwa] Node < 18: gradnja brez service workerja (delo brez signala je na voljo v CI/produkciji).',
  )

export default defineConfig({
  plugins: [
    react(),
    kartaIzDema(
      fileURLToPath(new URL('../demo/karta', import.meta.url)),
      fileURLToPath(new URL('../demo/podatki', import.meta.url)),
    ),
    // Aplikacija deluje brez signala: lupina je v precache, karte v predpomnilniku »karta«
    // (napolni ga gumb »Prenesi za brez signala«), podatki lova v IndexedDB.
    podpiraPwa &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['ikona.svg'],
        manifest: {
          name: 'Skupni lov',
          short_name: 'Skupni lov',
          description: 'Organizacija skupnih lovov: lovišče, pogoni, vabila, žreb in delo brez signala.',
          lang: 'sl',
          start_url: '/',
          display: 'standalone',
          background_color: '#f4f1ea',
          theme_color: '#1d2320',
          icons: [{ src: '/ikona.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          globIgnores: ['karta/**'],
          navigateFallback: '/index.html',
          // /teren/<id> je zaslon aplikacije (mora dobiti index.html tudi brez signala),
          // /teren/teren_sirse.* pa višinski model za 3D. Zato so pravila za /teren ozka.
          navigateFallbackDenylist: [/^\/karta\//, /^\/teren\/teren_sirse\./],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              // Workbox funkcije prepiše v sw.js kot besedilo: brez sklicev na zunanje uvoze.
              urlPattern: ({ url, request }) =>
                request.destination !== 'document' &&
                (url.pathname.startsWith('/karta/') || url.pathname.startsWith('/teren/teren_sirse.')),
              handler: 'CacheFirst',
              options: {
                cacheName: IME_PREDPOMNILNIKA_KARTE,
                expiration: { maxEntries: 3000 },
                plugins: [
                  {
                    // index.html namesto manjkajoče ploščice ne sme v predpomnilnik
                    // (gumb »Prenesi« uporablja strožjo jeVeljavnaPloscica iz src/lib/predpomnilnikKarte.ts)
                    cacheWillUpdate: async ({ response }) => {
                      const vrsta = (response.headers.get('content-type') ?? '').toLowerCase()
                      return response.ok && !vrsta.startsWith('text/html') ? response : null
                    },
                  },
                ],
              },
            },
          ],
        },
      }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: true },
  build: { target: 'es2020', sourcemap: true, chunkSizeWarningLimit: 900 },
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/priprava.ts'],
  },
})
