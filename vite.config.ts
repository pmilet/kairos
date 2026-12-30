import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// GitHub Pages sirve el sitio en /<repo>/ y Azure SWA en la raíz.
// El despliegue fija BASE_PATH; en local y en SWA es «/».
const base = (process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Kairos',
        short_name: 'Kairos',
        description: 'Atlas personal de fechas históricas',
        lang: 'es',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        background_color: '#11141A',
        theme_color: '#11141A',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Las fronteras no se precargan: cada foto se guarda la primera vez
        // que se consulta y desde entonces está disponible sin conexión.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/fronteras/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fronteras' },
          },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
