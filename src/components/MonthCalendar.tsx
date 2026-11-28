import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, addMonths, endOfMonth, format, isSameDay, startOfMonth } from 'date-fns'
import { cs } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db, type Project, type Settings } from '../db/db'
import { dayStats, formatHours } from '../lib/day'
import { holidayName, isWeekend } from '../lib/holidays'

const WEEKDAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']

/**
 * Kalendář měsíce: u každého dne hodiny (čistá práce + nepřítomnosti) a tečky projektů.
 * Víkendy a svátky šedě. Stejná komponenta poslouží i na Analyzuj.
 */
export function MonthCalendar({ month, onMonthChange, selected, onSelect, projects, settings, now, variant = 'compact' }: {
  month: Date
  /** Bez onMonthChange se hlavička s měsícem neukazuje (Analyzuj má vlastní). */
  onMonthChange?: (m: Date) => void
  /** compact = formulář „+“, lines = Analyzuj (řádky oddělené linkou) */
  variant?: 'compact' | 'lines'
  selected: Date | null
  onSelect: (d: Date) => void
  projects: Map<number, Project>
  settings: Settings
  now: Date
}) {
  const first = startOfMonth(month)
  const last = endOfMonth(month)
  const entries = useLiveQuery(
    () => db.entries.where('start').between(addDays(first, -1), addDays(last, 1), true, false).toArray(),
    [first.getTime()],
  )

  const cells = useMemo(() => {
    const lead = (first.getDay() + 6) % 7 // pondělí = 0
    const days: (Date | null)[] = Array(lead).fill(null)
    for (let d = first; d <= last; d = addDays(d, 1)) days.push(d)
    while (days.length % 7) days.push(null) // dorovnat poslední týden (linky přes celou šířku)
    return days
  }, [first.getTime()])

  const title = format(month, 'LLLL yyyy', { locale: cs })

  return (
    <div className={`cal cal--${variant}`}>
      {onMonthChange && (
        <div className="cal__head">
          <span className="cal__title">{title.charAt(0).toUpperCase() + title.slice(1)}</span>
          <div className="cal__nav">
            <button className="cal__arrow" aria-label="Předchozí měsíc" onClick={() => onMonthChange(addMonths(month, -1))}>
              <ChevronLeft size={20} strokeWidth={1.5} />
            </button>
            <button className="cal__arrow" aria-label="Další měsíc" onClick={() => onMonthChange(addMonths(month, 1))}>
              <ChevronRight size={20} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
      <div className="cal__grid cal__weekdays">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>
      <div className="cal__grid cal__days">
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />
          const stats = entries ? dayStats(entries, d, settings, now) : null
          const holiday = holidayName(d)
          const off = isWeekend(d) || !!holiday
          const isSel = selected && isSameDay(d, selected)
          const sub = stats?.label ?? (stats && stats.filledMs > 0 ? formatHours(stats.filledMs) : holiday ? 'svátek' : '')
          return (
            <button
              key={d.getDate()}
              className={`cal__day ${off ? 'cal__day--off' : ''} ${isSel ? 'cal__day--sel' : ''} ${isSameDay(d, now) ? 'cal__day--today' : ''}`}
              onClick={() => onSelect(d)}
              aria-label={format(d, 'EEEE d. MMMM', { locale: cs }) + (holiday ? `, ${holiday}` : '')}
              aria-pressed={!!isSel}
            >
              <span className="cal__num">{d.getDate()}</span>
              <span className="cal__sub">{sub}</span>
              <span className="cal__dots">
                {stats?.projectIds.slice(0, 3).map((pid) => (
                  <span key={pid} className="cal__dot" style={{ background: projects.get(pid)?.color }} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
