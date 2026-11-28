import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, addMonths, endOfMonth, format, startOfMonth } from 'date-fns'
import { cs } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db, DEFAULT_SETTINGS, TYPE_LABELS, type EntryType, type Settings } from '../db/db'
import { quarterBalance, quarterOf } from '../lib/overtime'
import { MonthCalendar } from '../components/MonthCalendar'
import { formatHours } from '../lib/day'
import { monthFondMs, monthStats, type AbsenceSummary } from '../lib/month'
import { useNow } from '../lib/useNow'
import { go } from '../router'

// Naposledy zobrazený měsíc – po návratu ze seznamu dne zůstane stejný
let rememberedMonth: Date | null = null

// Náhradní volno sem nepatří – čerpá se z přesčasů, ukazuje se v kartě Přesčasy
const ABSENCE_ORDER: EntryType[] = ['vacation', 'doctor', 'sick']
const days = (n: number) => `${n} ${n === 1 ? 'den' : n <= 4 ? 'dny' : 'dní'}`
const h = (ms: number) => `${formatHours(ms)} h`
const signed = (ms: number) => {
  const v = formatHours(Math.abs(ms))
  return v === '0' ? '0 h' : `${ms > 0 ? '+' : '−'}${v} h`
}

function OvertimeCard({ month, settings, now }: { month: Date; settings: Settings; now: Date }) {
  const q = quarterOf(month)
  const entries = useLiveQuery(
    () => db.entries.where('start').between(addDays(q.start, -1), addDays(q.end, 1), true, false).toArray(),
    [q.start.getTime()],
  )
  const first = useLiveQuery(() => db.entries.orderBy('start').first().then((e) => e?.start ?? null))
  if (!entries || first === undefined) return <div className="card" />
  const b = quarterBalance(entries, q, settings, now, first)
  const end = format(q.end, 'd. M.')
  let sub: string
  if (b.state === 'future') sub = 'Čtvrtletí ještě nezačalo'
  else if (b.state === 'past') sub = b.balanceMs > 0 ? `Proplaceno k ${end}` : b.balanceMs < 0 ? `Chybělo k ${end}` : `Uzavřeno ${end}`
  else sub = b.balanceMs > 0 ? `Nevybrané se proplatí ${end}` : b.balanceMs < 0 ? `Chybí do fondu, čtvrtletí končí ${end}` : `Čtvrtletí končí ${end}`
  return (
    <div className="card">
      <span className="card__label">Přesčasy Q{q.index}{q.start.getFullYear() !== now.getFullYear() ? ` ${q.start.getFullYear()}` : ''}</span>
      <span className="card__value">{signed(b.balanceMs)}</span>
      <span className="card__sub">{sub}{b.compLeaveMs > 0 ? ` · vybráno NV ${h(b.compLeaveMs)}` : ''}</span>
    </div>
  )
}

function absenceText(a: AbsenceSummary) {
  const parts: string[] = []
  if (a.fullDays) parts.push(days(a.fullDays))
  if (a.partialMs) parts.push(h(a.partialMs))
  return parts.join(' + ')
}

export function Analyzuj() {
  const now = useNow(60_000)
  const [month, setMonthState] = useState(() => rememberedMonth ?? startOfMonth(now))
  const setMonth = (m: Date) => { rememberedMonth = m; setMonthState(m) }

  const settings = useLiveQuery(() => db.settings.get('settings')) ?? DEFAULT_SETTINGS
  const projects = useLiveQuery(() => db.projects.toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())
  const first = startOfMonth(month)
  const entries = useLiveQuery(
    () => db.entries.where('start').between(addDays(first, -1), addDays(endOfMonth(first), 1), true, false).toArray(),
    [first.getTime()],
  )

  const projectMap = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects])
  const workplaceMap = useMemo(() => new Map((workplaces ?? []).map((w) => [w.id, w])), [workplaces])

  if (!projects || !workplaces || !entries) return <main className="screen" />

  const stats = monthStats(entries, month, settings, now)
  const fond = monthFondMs(month, settings)
  const projectRows = [...stats.projects].sort((a, b) => b[1] - a[1])
  const workplaceRows = [...stats.workplaces].sort((a, b) => b[1] - a[1])
  const absenceRows = ABSENCE_ORDER.filter((t) => stats.absences[t])
  const monthName = format(month, 'LLLL', { locale: cs })

  return (
    <main className="screen analyzuj">
      <div className="month-head">
        <button className="icon-btn month-head__prev" aria-label="Předchozí měsíc" onClick={() => setMonth(addMonths(month, -1))}>
          <ChevronLeft size={22} strokeWidth={1.5} />
        </button>
        <div className="month-head__title">
          <span className="h1">{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</span>
          <span className="label">{format(month, 'yyyy')}</span>
        </div>
        <button className="icon-btn month-head__next" aria-label="Další měsíc" onClick={() => setMonth(addMonths(month, 1))}>
          <ChevronRight size={22} strokeWidth={1.5} />
        </button>
      </div>

      <div className="month-total">
        <div className="month-total__row">
          <span className="month-total__big">{h(stats.totalMs)}</span>
          <span className="label">z fondu {h(fond)}</span>
        </div>
        <div className="progress"><div style={{ width: `${fond ? Math.min(100, (stats.totalMs / fond) * 100) : 0}%` }} /></div>
      </div>

      <MonthCalendar
        variant="lines"
        month={month}
        selected={now}
        onSelect={(d) => go(`/den/${format(d, 'yyyy-MM-dd')}`)}
        projects={projectMap}
        settings={settings}
        now={now}
      />

      <div className="cards">
        <OvertimeCard month={month} settings={settings} now={now} />
        <div className="card">
          <span className="card__label">Nepřítomnosti</span>
          <span className="card__value">{h(stats.absenceMs)}</span>
          <span className="card__sub">
            {absenceRows.length === 0
              ? 'Žádné'
              : absenceRows.map((t) => `${TYPE_LABELS[t]} ${absenceText(stats.absences[t]!)}`).join(', ')}
          </span>
        </div>
      </div>

      <section className="section">
        <h2 className="h2">Projekty</h2>
        <div className="list">
          {projectRows.length === 0 && <div className="row muted">V tomto měsíci žádná práce</div>}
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
        {projectRows.length > 0 && (
          <span className="hint">Projekty a pracoviště v čase přítomnosti, bez odečtu oběda.</span>
        )}
      </section>

      <button className="btn-main btn-export" onClick={() => go(`/export/${format(month, 'yyyy-MM')}`)}>
        <span className="btn-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
          Exportovat a sdílet CSV
        </span>
      </button>
    </main>
  )
}
