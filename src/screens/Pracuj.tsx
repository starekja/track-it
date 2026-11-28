import { format } from 'date-fns'
import { cs } from 'date-fns/locale'
import { Settings as Gear } from 'lucide-react'
import { go } from '../router'

// Fáze 1: jen hlavička. Stavy A/B/C přijdou ve fázi 2.
export function Pracuj() {
  const now = new Date()
  const day = format(now, 'EEEE', { locale: cs })
  return (
    <main className="screen">
      <div className="top">
        <div className="top__titles">
          <span className="h1">{day.charAt(0).toUpperCase() + day.slice(1)}</span>
          <span className="date">{format(now, 'd. MMMM', { locale: cs })}</span>
        </div>
        <button className="icon-btn" aria-label="Nastavení" onClick={() => go('/nastav')}>
          <Gear size={24} strokeWidth={1.5} />
        </button>
      </div>
      <p className="placeholder">Timer a výběr projektu přijdou ve fázi 2.</p>
    </main>
  )
}
