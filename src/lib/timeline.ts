import { addDays, addMinutes, setHours, startOfDay } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { ceilToMinute, entryEnd, MIN, overlapMs } from './time'

export const DEFAULT_START_HOUR = 8 // začátek osy, dokud dnes není žádný záznam

/**
 * Délka pracovního dne na ose v minutách (rozhodnuto po fázi 8):
 * vždy celá pracovní doba = úvazek + oběd (8 h + 30 min = 8,5 h), i když je část dne
 * lékař nebo dovolená. Jen celodenní nepřítomnost (≥ úvazek) má den bez oběda (8 h).
 */
export function presenceTargetMinutes(s: Settings, absenceMinutes = 0) {
  const fullDayAbsence = absenceMinutes >= s.dailyNetHours * 60
  const lunch = !fullDayAbsence && s.dailyNetHours > s.lunchThresholdHours ? s.lunchMinutes : 0
  return s.dailyNetHours * 60 + lunch
}

/** Nahoru na celou půlhodinu (16:41 → 17:00, 17:00 zůstane). Česká časová pásma jsou celé hodiny. */
const ceilTo30 = (d: Date) => new Date(Math.ceil(d.getTime() / (30 * MIN)) * (30 * MIN))

export interface TimelineRange {
  from: Date // začátek osy = první záznam dne (bez záznamu 8:00)
  plannedEnd: Date // kdy je splněný úvazek („kdy mám končit“)
  to: Date // konec osy = plannedEnd, nebo později, když se pracuje déle
  labels: Date[] // popisky pod osou: jen začátek a plánovaný konec (rozhodnuto po fázi 8)
  lunch: boolean // je v délce dne zahrnutý oběd (šrafování na ose)?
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

  const lunch = presenceTargetMinutes(settings, absenceMin) > settings.dailyNetHours * 60
  return { from, plannedEnd, to, labels: [from, plannedEnd], lunch }
}
