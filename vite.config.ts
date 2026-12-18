import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: { rollupOptions: { input: ['index.html', 'keyboard.html'] } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',

      manifest: {
        name: 'CVA Cupping Form',
        short_name: 'CVA Forms',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#1f2937',
        start_url: '/',
        icons: [],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/keyboard\.html/],
        globPatterns: ['**/*.{js,css,html}'],
      },
    }),
  ],
})
