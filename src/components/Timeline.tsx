import { addMinutes } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { entryEnd, formatClock } from '../lib/time'
import { timelineRange } from '../lib/timeline'

const LUNCH_OFFSET_MIN = 4 * 60 // plánovaný oběd 4 h po začátku práce (jako v mockupu: 8:00 → 12:00)

/**
 * Časová osa dne (CLAUDE.md 6.5): práce černě, nepřítomnosti šedě, přepnutí = tenká mezera,
 * oběd šrafovaně, budoucnost --line, „teď“ červená čára + štítek TEĎ.
 * Pod osou jen začátek (první záznam dne) a plánovaný konec (splněný úvazek).
 */
export function Timeline({ entries, settings, now }: { entries: Entry[]; settings: Settings; now: Date }) {
  const sorted = [...entries].sort((a, b) => a.start.getTime() - b.start.getTime())
  const firstWork = sorted.find((e) => e.type === 'work')
  const { from, to, plannedEnd, labels, lunch } = timelineRange(entries, settings, now)

  const span = to.getTime() - from.getTime()
  const pct = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - from.getTime()) / span) * 100))

  const lunchStart = firstWork ? addMinutes(firstWork.start, LUNCH_OFFSET_MIN) : null
  const nowPct = pct(now)

  return (
    <div className="timeline">
      <div className="timeline__bar">
        {sorted.map((e, i) => {
          const s = e.start < from ? from : e.start
          const left = pct(s)
          const width = pct(entryEnd(e, now)) - left
          const contiguous = i > 0 && sorted[i - 1].end?.getTime() === e.start.getTime()
          return (
            <div
              key={e.id}
              className={`timeline__work ${e.type !== 'work' ? 'timeline__work--absence' : ''} ${contiguous ? 'timeline__work--switch' : ''}`}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          )
        })}
        {lunch && lunchStart && (
          <div
            className="timeline__lunch"
            style={{ left: `${pct(lunchStart)}%`, width: `${pct(addMinutes(lunchStart, settings.lunchMinutes)) - pct(lunchStart)}%` }}
          />
        )}
        {plannedEnd < to && <div className="timeline__end" style={{ left: `${pct(plannedEnd)}%` }} />}
        <div className="timeline__now" style={{ left: `${nowPct}%` }} />
      </div>
      <div className="timeline__labels">
        {labels.map((d, i) => (
          <span
            key={i}
            className={i === 1 ? 'timeline__label--end' : undefined}
            title={i === 1 ? 'Splněný úvazek' : 'Začátek dne'}
            style={{ left: `${pct(d)}%`, transform: i === 0 ? 'none' : 'translateX(-100%)' }}
          >
            {formatClock(d)}
          </span>
        ))}
      </div>
      <div className="timeline__tagrow">
        <span className="now-tag" style={{ left: `clamp(0px, calc(${nowPct}% - 20px), calc(100% - 44px))` }}>TEĎ</span>
      </div>
    </div>
  )
}
