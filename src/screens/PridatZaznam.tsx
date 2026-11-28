import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, isSameDay, startOfDay, startOfMonth } from 'date-fns'
import { cs } from 'date-fns/locale'
import { db, DEFAULT_SETTINGS, TYPE_LABELS, type Entry, type Project, type Settings, type Workplace } from '../db/db'
import { entriesOfDay } from '../db/entries'
import { FormBar } from '../components/FormBar'
import { MonthCalendar } from '../components/MonthCalendar'
import { EntryForm } from '../components/EntryForm'
import { PlusIcon } from '../components/TabBar'
import { dayFondMs, dayStats, isFullDay } from '../lib/day'
import { ceilToMinute, formatClock, formatDuration } from '../lib/time'
import { go } from '../router'

const timeRange = (e: Entry, settings: Settings) =>
  isFullDay(e, settings) ? 'celý den' : `${formatClock(e.start)}–${e.end ? formatClock(e.end) : 'teď'}`

const entryName = (e: Entry, projects: Map<number, Project>) =>
  e.type === 'work' ? (e.projectId ? projects.get(e.projectId)?.name : undefined) ?? 'Práce' : TYPE_LABELS[e.type]

/** Obrazovka „Záznam uložen“ (flow 4): souhrn dne a volba Další záznam / Hotovo. */
function Saved({ entryId, day, settings, projects, workplaces, onNext }: {
  entryId: number
  day: Date
  settings: Settings
  projects: Map<number, Project>
  workplaces: Map<number, Workplace>
  onNext: () => void
}) {
  const entry = useLiveQuery(() => db.entries.get(entryId), [entryId])
  const dayEntries = useLiveQuery(() => entriesOfDay(day), [day.getTime()])
  if (!entry || !dayEntries) return <main className="screen screen--full" />

  const now = new Date()
  const stats = dayStats(dayEntries, day, settings, now)
  const fond = dayFondMs(day, settings)
  const remaining = fond - stats.filledMs
  const complete = remaining <= 0
  const sorted = [...dayEntries].sort((a, b) => a.start.getTime() - b.start.getTime())
  const lastEnd = sorted.reduce<Date | null>((m, e) => (e.end && (!m || e.end > m) ? e.end : m), null)
  const w = entry.workplaceId ? workplaces.get(entry.workplaceId) : undefined
  const summary = [entryName(entry, projects), timeRange(entry, settings), w?.name].filter(Boolean).join(' · ')
  const dayTitle = format(day, 'EEEE d. M.', { locale: cs })
  const dayShort = format(day, 'd. M.')

  const nextBtn = (
    <button className={complete ? 'btn-outline' : 'btn-main'} onClick={onNext}>
      <span className="btn-icon"><PlusIcon size={20} />Další záznam na {dayShort}</span>
    </button>
  )
  const doneBtn = <button className={complete ? 'btn-main' : 'btn-outline'} onClick={() => go('/analyzuj')}>Hotovo</button>

  return (
    <main className="screen screen--full saved">
      <div className="saved__head">
        <div className="saved__check">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h1 className="h1">Záznam uložen</h1>
        <p className="saved__summary">{summary}</p>
      </div>

      <div className="section">
        <div className="saved__day">
          <span className="date saved__daytitle">{dayTitle.charAt(0).toUpperCase() + dayTitle.slice(1)}</span>
          <span className="entries__total">
            {formatDuration(stats.filledMs)}{fond > 0 ? ` z ${formatDuration(fond)}` : ''}
          </span>
        </div>
        {fond > 0 && (
          <div className="progress"><div style={{ width: `${Math.min(100, (stats.filledMs / fond) * 100)}%` }} /></div>
        )}
        <div className="saved__list">
          {sorted.map((e) => (
            <div key={e.id} className="saved__row">
              <span className="entry__name">
                {e.type === 'work' && <span className="dot" style={{ background: e.projectId ? projects.get(e.projectId)?.color : undefined }} />}
                {entryName(e, projects)}
              </span>
              <span className="entry__time">{timeRange(e, settings)}</span>
            </div>
          ))}
        </div>
        <span className="hint saved__hint">
          {fond === 0
            ? 'Víkend nebo svátek, fond dne je 0 h.'
            : complete
              ? 'Den je kompletní.'
              : `Ve dni zbývají ${formatDuration(remaining)}.${lastEnd ? ` Další záznam naváže od ${formatClock(ceilToMinute(lastEnd))}.` : ''}`}
        </span>
      </div>

      <div className="actions saved__actions">
        {complete ? <>{doneBtn}{nextBtn}</> : <>{nextBtn}{doneBtn}</>}
      </div>
    </main>
  )
}

export function PridatZaznam() {
  const now = useMemo(() => new Date(), [])
  const settings = useLiveQuery(() => db.settings.get('settings')) ?? DEFAULT_SETTINGS
  const projects = useLiveQuery(() => db.projects.toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())

  const [month, setMonth] = useState(() => startOfMonth(now))
  const [day, setDay] = useState(() => startOfDay(now))
  const [savedId, setSavedId] = useState<number | null>(null)
  const [formKey, setFormKey] = useState(0)

  const projectMap = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects])
  const workplaceMap = useMemo(() => new Map((workplaces ?? []).map((w) => [w.id, w])), [workplaces])
  const sortedProjects = useMemo(() => [...(projects ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'cs')), [projects])

  if (!projects || !workplaces) return <main className="screen screen--full" />

  if (savedId !== null) {
    return (
      <Saved
        entryId={savedId}
        day={day}
        settings={settings}
        projects={projectMap}
        workplaces={workplaceMap}
        onNext={() => { setSavedId(null); setFormKey((k) => k + 1); window.scrollTo(0, 0) }}
      />
    )
  }

  return (
    <main className="screen screen--full">
      <FormBar left={<button className="text-btn" onClick={() => go('/')}>Zrušit</button>} title="Nový záznam" />

      <MonthCalendar
        month={month}
        onMonthChange={setMonth}
        selected={day}
        onSelect={(d) => { if (!isSameDay(d, day)) { setDay(d); setFormKey((k) => k + 1) } }}
        projects={projectMap}
        settings={settings}
        now={now}
      />

      <EntryForm
        key={`${day.getTime()}:${formKey}`}
        day={day}
        settings={settings}
        projects={sortedProjects}
        workplaces={workplaces}
        onSaved={(id) => { setSavedId(id); window.scrollTo(0, 0) }}
      />
    </main>
  )
}
