import { format } from 'date-fns'
import type { EntryType, Project, Workplace } from '../db/db'
import type { Balance, Quarter } from '../lib/overtime'
import { formatHours } from '../lib/day'
import type { AbsenceSummary } from '../lib/month'

// Sdílené kousky měsíčního a ročního pohledu Analyzuj

// Náhradní volno do Nepřítomností nepatří – čerpá se z přesčasů
export const ABSENCE_ORDER: EntryType[] = ['vacation', 'doctor', 'sick']
export const days = (n: number) => `${n} ${n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní'}`
export const h = (ms: number) => `${formatHours(ms)} h`
export const signed = (ms: number) => {
  const v = formatHours(Math.abs(ms))
  return v === '0' ? '0 h' : `${ms > 0 ? '+' : '−'}${v} h`
}

export function absenceText(a: AbsenceSummary) {
  const parts: string[] = []
  if (a.fullDays) parts.push(days(a.fullDays))
  if (a.partialMs) parts.push(h(a.partialMs))
  return parts.join(' + ')
}

/** Popisek pod saldem čtvrtletí. */
export function balanceText(b: Balance, q: Quarter) {
  const end = format(q.end, 'd. M.')
  if (b.state === 'future') return 'Čtvrtletí ještě nezačalo'
  if (b.state === 'past') return b.balanceMs > 0 ? `Proplaceno k ${end}` : b.balanceMs < 0 ? `Chybělo k ${end}` : `Uzavřeno ${end}`
  return b.balanceMs > 0 ? `Nevybrané se proplatí ${end}` : b.balanceMs < 0 ? `Chybí do fondu, čtvrtletí končí ${end}` : `Čtvrtletí končí ${end}`
}

export function ProjectsSection({ projects, workplaces, projectMap, workplaceMap, empty }: {
  projects: Map<number, number>
  workplaces: Map<number, number>
  projectMap: Map<number, Project>
  workplaceMap: Map<number, Workplace>
  empty: string
}) {
  const projectRows = [...projects].sort((a, b) => b[1] - a[1])
  const workplaceRows = [...workplaces].sort((a, b) => b[1] - a[1])
  return (
    <section className="section">
      <h2 className="h2">Projekty</h2>
      <div className="list">
        {projectRows.length === 0 && <div className="row muted">{empty}</div>}
        {projectRows.map(([id, ms]) => {
          const p = projectMap.get(id)
          return (
            <div key={id} className="row">
              {p && <span className="dot" style={{ background: p.color }} />}
              <span className="row__main"><span className="row__name">{p?.name ?? 'Smazaný projekt'}</span></span>
              <span className="row__value">{h(ms)}</span>
            </div>
          )
        })}
      </div>
      {workplaceRows.length > 0 && (
        <div className="tags">
          {workplaceRows.map(([id, ms]) => (
            <span key={id} className="tag tag--lg">{workplaceMap.get(id)?.name ?? 'Pracoviště'} {h(ms)}</span>
          ))}
        </div>
      )}
      {projectRows.length > 0 && <span className="hint">Projekty a pracoviště v čase přítomnosti, bez odečtu oběda.</span>}
    </section>
  )
}

export function ExportButton({ onClick, label = 'Exportovat a sdílet CSV' }: { onClick: () => void; label?: string }) {
  return (
    <button className="btn-main btn-export" onClick={onClick}>
      <span className="btn-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
        {label}
      </span>
    </button>
  )
}

/** Přepínač Měsíc / Rok nahoře na Analyzuj. */
export function ViewToggle({ view, onChange }: { view: 'month' | 'year'; onChange: (v: 'month' | 'year') => void }) {
  return (
    <div className="segmented" role="tablist" aria-label="Pohled">
      {(['month', 'year'] as const).map((v) => (
        <button key={v} role="tab" aria-selected={view === v} className={`segmented__item ${view === v ? 'segmented__item--on' : ''}`} onClick={() => onChange(v)}>
          {v === 'month' ? 'Měsíc' : 'Rok'}
        </button>
      ))}
    </div>
  )
}
