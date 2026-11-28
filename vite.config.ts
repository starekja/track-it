import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// base './' – funguje na GitHub Pages i v podadresáři repozitáře
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Track-it',
        short_name: 'Track-it',
        lang: 'cs',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#EFEFED',
        theme_color: '#EFEFED',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
    }),
  ],
})
