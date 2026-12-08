// Integracijski testi proti pravemu projektu Supabase (RLS prek API z dejanskimi prijavami).
// Zagon: npm run test:integracija (rabi .env.local s ključem in TEST_GESLO).
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => ({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['tests/**/*.integracija.test.ts'],
    testTimeout: 30000,
    hookTimeout: 60000,
    sequence: { concurrent: false },
    env: loadEnv(mode, process.cwd(), ''),
  },
}))
