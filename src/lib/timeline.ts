import { addDays, addMinutes, setHours, startOfDay } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { ceilToMinute, entryEnd, MIN, overlapMs } from './time'

export const DEFAULT_START_HOUR = 8 // začátek osy, dokud dnes není žádný záznam

/**
 * Kolik minut je potřeba „být v práci“ (včetně nepřítomností) na splnění úvazku.
 * Nepřítomnosti se počítají jako odpracované a oběd se z nich neodečítá; oběd se
 * přidá jen tehdy, když zbývající práce přesáhne hranici pro oběd.
 * Bez nepřítomností: 8 h + 30 min = 510 min. S dovolenou 4 h: 4 h + 4 h = 480 min.
 */
export function presenceTargetMinutes(s: Settings, absenceMinutes = 0) {
  const workNeeded = Math.max(0, s.dailyNetHours * 60 - absenceMinutes)
  const lunch = workNeeded > s.lunchThresholdHours * 60 ? s.lunchMinutes : 0
  return absenceMinutes + workNeeded + lunch
}

/** Nahoru na celou půlhodinu (16:41 → 17:00, 17:00 zůstane). Česká časová pásma jsou celé hodiny. */
const ceilTo30 = (d: Date) => new Date(Math.ceil(d.getTime() / (30 * MIN)) * (30 * MIN))

export interface TimelineRange {
  from: Date // začátek osy = první záznam dne (bez záznamu 8:00)
  plannedEnd: Date // kdy je splněný úvazek („kdy mám končit“)
  to: Date // konec osy = plannedEnd, nebo později, když se pracuje déle
  labels: Date[] // popisky pod osou: jen začátek a plánovaný konec (rozhodnuto po fázi 8)
  lunch: boolean // odečítá se dnes oběd (zbývající práce přesahuje hranici)?
}

/**
 * Rozsah časové osy dne (rozhodnuto po fázi 8): osa začíná prvním záznamem dne
 * a končí ve chvíli, kdy je splněný denní úvazek (práce + nepřítomnosti, + oběd).
 */
export function timelineRange(entries: Entry[], settings: Settings, now: Date): TimelineRange {
  const day = startOfDay(now)
  const next = addDays(day, 1)
  const today = entries.filter((e) => e.start < next && entryEnd(e, now) > day)
  const firstStart = today.reduce<Date | null>((m, e) => (!m || e.start < m ? e.start : m), null)

  const from = firstStart ? new Date(Math.max(firstStart.getTime(), day.getTime())) : setHours(day, DEFAULT_START_HOUR)
  from.setSeconds(0, 0)
  const absenceMin = today
    .filter((e) => e.type !== 'work')
    .reduce((s, e) => s + overlapMs(e, day, next, now), 0) / MIN
  const plannedEnd = ceilToMinute(addMinutes(from, presenceTargetMinutes(settings, absenceMin)))

  const lastEnd = today.reduce<Date | null>((m, e) => {
    const end = entryEnd(e, now)
    return !m || end > m ? end : m
  }, null)
  const to = lastEnd && lastEnd > plannedEnd ? ceilTo30(lastEnd) : plannedEnd

  const lunch = Math.max(0, settings.dailyNetHours * 60 - absenceMin) > settings.lunchThresholdHours * 60
  return { from, plannedEnd, to, labels: [from, plannedEnd], lunch }
}
