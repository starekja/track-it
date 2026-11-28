import { addMinutes, setHours, startOfDay } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { entryEnd, formatClock, MIN } from '../lib/time'

const DEFAULT_START_HOUR = 8 // začátek osy, když první záznam není dřív
const LUNCH_OFFSET_MIN = 4 * 60 // plánovaný oběd 4 h po začátku osy (jako v mockupu: 12:00)

const floorTo30 = (d: Date) => { const r = new Date(d); r.setMinutes(d.getMinutes() < 30 ? 0 : 30, 0, 0); return r }
const ceilTo30 = (d: Date) => { const f = floorTo30(d); return f.getTime() === d.getTime() ? f : addMinutes(f, 30) }

/**
 * Časová osa dne (CLAUDE.md 6.5): práce černě, přepnutí projektu = tenká mezera,
 * oběd šrafovaně, budoucnost --line, „teď“ červená čára + štítek TEĎ.
 */
export function Timeline({ entries, settings, now }: { entries: Entry[]; settings: Settings; now: Date }) {
  const day = startOfDay(now)
  const work = entries.filter((e) => e.type === 'work').sort((a, b) => a.start.getTime() - b.start.getTime())

  // Rozsah osy: od 8:00 (nebo dřívějšího startu) na délku pracovního dne včetně oběda
  let from = setHours(day, DEFAULT_START_HOUR)
  if (work[0] && work[0].start < from) from = floorTo30(work[0].start < day ? day : work[0].start)
  let to = addMinutes(from, settings.dailyNetHours * 60 + settings.lunchMinutes)
  const lastEnd = work.length ? entryEnd(work[work.length - 1], now) : null
  if (lastEnd && lastEnd > to) to = ceilTo30(lastEnd)

  const span = to.getTime() - from.getTime()
  const pct = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - from.getTime()) / span) * 100))

  // Popisky: začátek, celé sudé hodiny mezi, konec
  const labels: Date[] = [from]
  for (let h = from.getHours() + 1; h < 24; h++) {
    const d = setHours(day, h)
    if (h % 2 === 0 && d > from && to.getTime() - d.getTime() >= 60 * MIN) labels.push(d)
  }
  labels.push(to)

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
        <div className="timeline__now" style={{ left: `${nowPct}%` }} />
      </div>
      <div className="timeline__labels">
        {labels.map((d, i) => (
          <span
            key={d.getTime()}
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
