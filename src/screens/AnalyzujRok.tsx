import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, isSameMonth } from 'date-fns'
import { cs } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db, TYPE_LABELS, type EntryType, type Project, type Settings, type Workplace } from '../db/db'
import { quarterBalance, quarterOf } from '../lib/overtime'
import { yearStats } from '../lib/year'
import { go } from '../router'
import { absenceText, balanceText, ExportButton, h, ProjectsSection, signed } from './AnalyzujParts'

const YEAR_ABSENCES: EntryType[] = ['vacation', 'doctor', 'sick', 'comp_leave']

/** Roční pohled Analyzuj: rok vs. fond, měsíce, přesčasy po čtvrtletích, nepřítomnosti, projekty. */
export function AnalyzujRok({ year, month, onYearChange, onOpenMonth, settings, projectMap, workplaceMap, now }: {
  year: number
  month: Date // zobrazený měsíc v rámci roku (pro export)
  onYearChange: (y: number) => void
  onOpenMonth: (m: Date) => void
  settings: Settings
  projectMap: Map<number, Project>
  workplaceMap: Map<number, Workplace>
  now: Date
}) {
  const entries = useLiveQuery(
    () => db.entries.where('start').between(new Date(year - 1, 11, 31), new Date(year + 1, 0, 1), true, false).toArray(),
    [year],
  )
  const first = useLiveQuery(() => db.entries.orderBy('start').first().then((e) => e?.start ?? null))

  const stats = useMemo(() => (entries ? yearStats(entries, year, settings, now) : null), [entries, year, settings, now])
  if (!entries || !stats || first === undefined) return null

  const quarters = [0, 3, 6, 9].map((m) => {
    const q = quarterOf(new Date(year, m, 1))
    return { q, b: quarterBalance(entries, q, settings, now, first) }
  })
  const maxMonth = Math.max(...stats.months.map((m) => Math.max(m.totalMs, m.fondMs)), 1)
  const absenceRows = YEAR_ABSENCES.filter((t) => stats.absences[t])

  return (
    <>
      <div className="month-head">
        <button className="icon-btn month-head__prev" aria-label="Předchozí rok" onClick={() => onYearChange(year - 1)}>
          <ChevronLeft size={22} strokeWidth={1.5} />
        </button>
        <div className="month-head__title">
          <span className="h1">{year}</span>
          <span className="label">celý rok</span>
        </div>
        <button className="icon-btn month-head__next" aria-label="Další rok" onClick={() => onYearChange(year + 1)}>
          <ChevronRight size={22} strokeWidth={1.5} />
        </button>
      </div>

      <div className="month-total">
        <div className="month-total__row">
          <span className="month-total__big">{h(stats.totalMs)}</span>
          <span className="label">z fondu {h(stats.fondMs)}</span>
        </div>
        <div className="progress"><div style={{ width: `${stats.fondMs ? Math.min(100, (stats.totalMs / stats.fondMs) * 100) : 0}%` }} /></div>
      </div>

      <section className="section">
        <h2 className="h2">Měsíce</h2>
        <div className="list">
          {stats.months.map(({ month, totalMs, fondMs }) => {
            const name = format(month, 'LLLL', { locale: cs })
            const future = month > now && !isSameMonth(month, now)
            return (
              <button key={month.getMonth()} className={`row year-month ${future ? 'year-month--future' : ''} ${isSameMonth(month, now) ? 'year-month--now' : ''}`} onClick={() => onOpenMonth(month)}>
                <span className="year-month__name">{name.charAt(0).toUpperCase() + name.slice(1)}</span>
                <span className="year-month__bar" aria-hidden="true">
                  <span className="year-month__fond" style={{ width: `${(fondMs / maxMonth) * 100}%` }} />
                  <span className="year-month__done" style={{ width: `${(totalMs / maxMonth) * 100}%` }} />
                </span>
                <span className="row__value year-month__value">{totalMs > 0 ? h(totalMs) : '–'}<span className="muted"> / {h(fondMs)}</span></span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2 className="h2">Přesčasy</h2>
        <div className="quarters">
          {quarters.map(({ q, b }) => (
            <div key={q.index} className={`card ${b.state === 'current' ? '' : 'card--quiet'}`}>
              <span className="card__label">Q{q.index}</span>
              <span className="card__value">{b.state === 'future' ? '–' : signed(b.balanceMs)}</span>
              <span className="card__sub">{balanceText(b, q)}{b.compLeaveMs > 0 ? ` · vybráno NV ${h(b.compLeaveMs)}` : ''}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="h2">Nepřítomnosti</h2>
        <div className="list">
          {absenceRows.length === 0 && <div className="row muted">Žádné</div>}
          {absenceRows.map((t) => (
            <div key={t} className="row">
              <span className="row__main">{TYPE_LABELS[t]}</span>
              <span className="row__value">{absenceText(stats.absences[t]!)}</span>
            </div>
          ))}
        </div>
      </section>

      <ProjectsSection
        projects={stats.projects}
        workplaces={stats.workplaces}
        projectMap={projectMap}
        workplaceMap={workplaceMap}
        empty="V tomto roce žádná práce"
      />

      <ExportButton label={`Exportovat rok ${year}`} onClick={() => go(`/export/${format(month, 'yyyy-MM')}/rok`)} />
    </>
  )
}
