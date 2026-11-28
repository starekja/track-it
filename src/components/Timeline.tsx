import { addMinutes } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { entryEnd, formatClock } from '../lib/time'
import { timelineRange } from '../lib/timeline'

const LUNCH_OFFSET_MIN = 4 * 60 // plánovaný oběd 4 h po začátku osy (jako v mockupu: 12:00)

/**
 * Časová osa dne (CLAUDE.md 6.5): práce černě, přepnutí projektu = tenká mezera,
 * oběd šrafovaně, budoucnost --line, „teď“ červená čára + štítek TEĎ.
 * Osa začíná prvním záznamem dne a plánovaný konec (splněný úvazek) je zvýrazněný.
 */
export function Timeline({ entries, settings, now }: { entries: Entry[]; settings: Settings; now: Date }) {
  const work = entries.filter((e) => e.type === 'work').sort((a, b) => a.start.getTime() - b.start.getTime())
  const { from, to, plannedEnd, labels } = timelineRange(entries, settings, now)

  const span = to.getTime() - from.getTime()
  const pct = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - from.getTime()) / span) * 100))

  const lunchStart = addMinutes(from, LUNCH_OFFSET_MIN)
  const nowPct = pct(now)

  return (
    <div className="timeline">
      <div className="timeline__bar">
        {work.map((e, i) => {
          const s = e.start < from ? from : e.start
          const left = pct(s)
          const width = pct(entryEnd(e, now)) - left
          const contiguous = i > 0 && work[i - 1].end?.getTime() === e.start.getTime()
          return (
            <div
              key={e.id}
              className={`timeline__work ${contiguous ? 'timeline__work--switch' : ''}`}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          )
        })}
        {work.length > 0 && (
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
            key={d.getTime()}
            className={d.getTime() === plannedEnd.getTime() ? 'timeline__label--end' : undefined}
            title={d.getTime() === plannedEnd.getTime() ? 'Splněný úvazek' : undefined}
            style={{
              left: `${pct(d)}%`,
              transform: i === 0 ? 'none' : i === labels.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
            }}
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
