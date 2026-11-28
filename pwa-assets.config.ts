import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Ikony aplikace z public/icon.svg (pozadí = --bg, bez bílého rámečku)
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#EFEFED' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#EFEFED' } },
  },
  images: ['public/icon.svg'],
})
