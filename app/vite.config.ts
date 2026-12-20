import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    preact(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Học từ vựng',
        short_name: 'Học từ',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#1f5140',
        background_color: '#1f5140',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.hostname === 'api.dictionaryapi.dev' || url.hostname === 'ssl.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'dict-audio',
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 2000 },
            },
          },
        ],
      },
    }),
  ],
  test: { environment: 'happy-dom', setupFiles: ['./src/test/setup.ts'] },
});
