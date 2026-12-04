import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run dev` starts the API (tsx, server/index.ts) next to Vite. The browser only ever talks
// to Vite's origin; /api is proxied to the Express server (default port 3001, override with API_PORT).
// For front-end work without a local database, set VITE_API_PROXY to a running deployment
// (e.g. `VITE_API_PROXY=https://example.com npx vite`); the session cookie then lives on localhost.
const remoteApi = process.env.VITE_API_PROXY
const apiTarget = remoteApi ?? `http://localhost:${process.env.API_PORT ?? 3001}`
const proxyOptions = { target: apiTarget, changeOrigin: Boolean(remoteApi), secure: true }

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': proxyOptions,
      '/.well-known': proxyOptions,
    },
  },
  optimizeDeps: {
    include: ['@zxing/browser', '@zxing/library'],
  },
  build: {
    commonjsOptions: {
      include: [/node_modules/],
      transformMixedEsModules: true,
    },
  },
})
