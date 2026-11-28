import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, addMonths, endOfMonth, format, startOfMonth } from 'date-fns'
import { cs } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db, DEFAULT_SETTINGS, TYPE_LABELS, type Settings } from '../db/db'
import { quarterBalance, quarterOf } from '../lib/overtime'
import { MonthCalendar } from '../components/MonthCalendar'
import { monthFondMs, monthStats } from '../lib/month'
import { useNow } from '../lib/useNow'
import { go } from '../router'
import { AnalyzujRok } from './AnalyzujRok'
import { ABSENCE_ORDER, absenceText, balanceText, ExportButton, h, ProjectsSection, signed, ViewToggle } from './AnalyzujParts'

// Naposledy zobrazený měsíc a pohled – po návratu ze seznamu dne zůstanou stejné
let rememberedMonth: Date | null = null
let rememberedView: 'month' | 'year' = 'month'

function OvertimeCard({ month, settings, now }: { month: Date; settings: Settings; now: Date }) {
  const q = quarterOf(month)
  const entries = useLiveQuery(
    () => db.entries.where('start').between(addDays(q.start, -1), addDays(q.end, 1), true, false).toArray(),
    [q.start.getTime()],
  )
  const first = useLiveQuery(() => db.entries.orderBy('start').first().then((e) => e?.start ?? null))
  if (!entries || first === undefined) return <div className="card" />
  const b = quarterBalance(entries, q, settings, now, first)
  return (
    <div className="card">
      <span className="card__label">Přesčasy Q{q.index}{q.start.getFullYear() !== now.getFullYear() ? ` ${q.start.getFullYear()}` : ''}</span>
      <span className="card__value">{signed(b.balanceMs)}</span>
      <span className="card__sub">{balanceText(b, q)}{b.compLeaveMs > 0 ? ` · vybráno NV ${h(b.compLeaveMs)}` : ''}</span>
    </div>
  )
}

export function Analyzuj() {
  const now = useNow(60_000)
  const [month, setMonthState] = useState(() => rememberedMonth ?? startOfMonth(now))
  const setMonth = (m: Date) => { rememberedMonth = m; setMonthState(m) }
  const [view, setViewState] = useState(rememberedView)
  const setView = (v: 'month' | 'year') => { rememberedView = v; setViewState(v); window.scrollTo(0, 0) }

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

  if (view === 'year') {
    return (
      <main className="screen analyzuj">
        <ViewToggle view={view} onChange={setView} />
        <AnalyzujRok
          year={month.getFullYear()}
          month={month}
          onYearChange={(y) => setMonth(new Date(y, month.getMonth(), 1))}
          onOpenMonth={(m) => { setMonth(m); setView('month') }}
          settings={settings}
          projectMap={projectMap}
          workplaceMap={workplaceMap}
          now={now}
        />
      </main>
    )
  }

  const stats = monthStats(entries, month, settings, now)
  const fond = monthFondMs(month, settings)
  const absenceRows = ABSENCE_ORDER.filter((t) => stats.absences[t])
  const monthName = format(month, 'LLLL', { locale: cs })

  return (
    <main className="screen analyzuj">
      <ViewToggle view={view} onChange={setView} />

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

      <ProjectsSection
        projects={stats.projects}
        workplaces={stats.workplaces}
        projectMap={projectMap}
        workplaceMap={workplaceMap}
        empty="V tomto měsíci žádná práce"
      />

      <ExportButton onClick={() => go(`/export/${format(month, 'yyyy-MM')}`)} />
    </main>
  )
}
