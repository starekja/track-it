import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Inter, self-host (offline). Jen latinka + rozšířená latinka (čeština).
import '@fontsource/inter/latin-300.css'
import '@fontsource/inter/latin-ext-300.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-ext-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-ext-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-ext-600.css'
import './tokens.css'
import './styles.css'
import App from './App'

// Požádat prohlížeč, ať data v IndexedDB nemaže při nedostatku místa
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
