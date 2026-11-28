import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { cs } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db, DEFAULT_SETTINGS, TYPE_LABELS } from '../db/db'
import { entriesOfDay } from '../db/entries'
import { FormBar } from '../components/FormBar'
import { dayFondMs, dayStats, isFullDay } from '../lib/day'
import { holidayName } from '../lib/holidays'
import { formatClock, formatDuration } from '../lib/time'
import { go } from '../router'

/** Flow 7: seznam záznamů dne, klik na záznam → úprava. */
export function Den({ day }: { day: Date }) {
  const settings = useLiveQuery(() => db.settings.get('settings')) ?? DEFAULT_SETTINGS
  const projects = useLiveQuery(() => db.projects.toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())
  const entries = useLiveQuery(() => entriesOfDay(day), [day.getTime()])

  const projectMap = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects])
  const workplaceMap = useMemo(() => new Map((workplaces ?? []).map((w) => [w.id, w])), [workplaces])

  if (!entries || !projects || !workplaces) return <main className="screen screen--full" />

  const now = new Date()
  const stats = dayStats(entries, day, settings, now)
  const fond = dayFondMs(day, settings)
  const holiday = holidayName(day)
  const sorted = [...entries].sort((a, b) => a.start.getTime() - b.start.getTime())
  const title = format(day, 'EEEE d. M.', { locale: cs })

  return (
    <main className="screen screen--full">
      <FormBar
        left={<button className="text-btn" onClick={() => go('/analyzuj')}><ChevronLeft size={20} strokeWidth={1.5} />Zpět</button>}
        title={title.charAt(0).toUpperCase() + title.slice(1)}
      />

      <div className="section">
        <div className="saved__day">
          <span className="label">{holiday ?? (fond === 0 ? 'Víkend' : 'Pracovní den')}</span>
          <span className="entries__total">{formatDuration(stats.filledMs)}{fond > 0 ? ` z ${formatDuration(fond)}` : ''}</span>
        </div>
        {fond > 0 && <div className="progress"><div style={{ width: `${Math.min(100, (stats.filledMs / fond) * 100)}%` }} /></div>}
      </div>

      <div className="list">
        {sorted.length === 0 && <div className="row muted">Žádné záznamy</div>}
        {sorted.map((e) => {
          const p = e.projectId ? projectMap.get(e.projectId) : undefined
          const w = e.workplaceId ? workplaceMap.get(e.workplaceId) : undefined
          const running = e.end === null
          const time = isFullDay(e, settings) ? 'celý den' : `${formatClock(e.start)}–${e.end ? formatClock(e.end) : 'teď'}`
          const content = (
            <>
              <span className="row__main">
                <span className="entry__name">
                  {e.type === 'work' && <span className="dot" style={{ background: p?.color }} />}
                  {e.type === 'work' ? p?.name ?? 'Smazaný projekt' : TYPE_LABELS[e.type]}
                </span>
                {(w || e.note) && (
                  <span className="row__meta">
                    {w && <span className="tag">{w.name}</span>}
                    {e.note && <span className="entry__note">{e.note}</span>}
                  </span>
                )}
              </span>
              <span className={`entry__time ${running ? 'entry__time--running' : ''}`}>{time}</span>
              {!running && <ChevronRight size={20} strokeWidth={1.5} color="var(--ink-muted)" />}
            </>
          )
          return running ? (
            <div key={e.id} className="row row--entry" title="Běžící záznam upravíš po jeho ukončení">{content}</div>
          ) : (
            <button key={e.id} className="row row--entry" onClick={() => go(`/zaznam/${e.id}`)}>{content}</button>
          )
        })}
      </div>
      {sorted.some((e) => e.end === null) && <span className="hint">Běžící záznam jde upravit až po jeho ukončení.</span>}
    </main>
  )
}
