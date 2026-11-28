import { addDays, addMinutes, setHours, startOfDay } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { ceilToMinute, entryEnd, MIN } from './time'

export const DEFAULT_START_HOUR = 8 // začátek osy, dokud dnes není žádný záznam
const LABEL_GAP = 60 * MIN // popisky blíž než hodinu k začátku/konci se vynechají (překrývaly by se)

/** Kolik minut přítomnosti je potřeba na splnění úvazku (včetně oběda, když se odečítá). */
export const presenceTargetMinutes = (s: Settings) =>
  s.dailyNetHours * 60 + (s.dailyNetHours > s.lunchThresholdHours ? s.lunchMinutes : 0)

/** Nahoru na celou půlhodinu (16:41 → 17:00, 17:00 zůstane). Česká časová pásma jsou celé hodiny. */
const ceilTo30 = (d: Date) => new Date(Math.ceil(d.getTime() / (30 * MIN)) * (30 * MIN))

export interface TimelineRange {
  from: Date // začátek osy = první záznam dne (bez záznamu 8:00)
  plannedEnd: Date // kdy je splněný úvazek („kdy mám končit“)
  to: Date // konec osy = plannedEnd, nebo později, když se pracuje déle
  labels: Date[] // popisky pod osou (začátek, sudé hodiny, plánovaný konec, případně konec osy)
}

/**
 * Rozsah časové osy dne (rozhodnuto po fázi 8): osa začíná prvním záznamem dne
 * a končí ve chvíli, kdy je splněný denní úvazek (čistá práce + oběd).
 */
export function timelineRange(entries: Entry[], settings: Settings, now: Date): TimelineRange {
  const day = startOfDay(now)
  const next = addDays(day, 1)
  const today = entries.filter((e) => e.start < next && entryEnd(e, now) > day)
  const firstStart = today.reduce<Date | null>((m, e) => (!m || e.start < m ? e.start : m), null)

  const from = firstStart ? new Date(Math.max(firstStart.getTime(), day.getTime())) : setHours(day, DEFAULT_START_HOUR)
  from.setSeconds(0, 0)
  const plannedEnd = ceilToMinute(addMinutes(from, presenceTargetMinutes(settings)))

  const lastEnd = today.reduce<Date | null>((m, e) => {
    const end = entryEnd(e, now)
    return !m || end > m ? end : m
  }, null)
  const to = lastEnd && lastEnd > plannedEnd ? ceilTo30(lastEnd) : plannedEnd

  const labels: Date[] = [from]
  for (let h = from.getHours() + 1; h < 24; h++) {
    const d = setHours(day, h)
    if (h % 2 !== 0) continue
    if (d.getTime() - from.getTime() < LABEL_GAP) continue
    if (Math.abs(plannedEnd.getTime() - d.getTime()) < LABEL_GAP) continue
    if (to.getTime() - d.getTime() < LABEL_GAP) continue
    labels.push(d)
  }
  labels.push(plannedEnd)
  if (to.getTime() - plannedEnd.getTime() >= LABEL_GAP) labels.push(to)
  return { from, plannedEnd, to, labels: labels.sort((a, b) => a.getTime() - b.getTime()) }
}
