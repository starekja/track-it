import { addDays, endOfMonth, startOfMonth } from 'date-fns'
import type { Entry, EntryType, Settings } from '../db/db'
import { dayFondMs, dayStats, isAbsence, isFullDay } from './day'
import { overlapMs } from './time'

/** Dny měsíce (půlnoci). */
export function daysOfMonth(month: Date): Date[] {
  const days: Date[] = []
  for (let d = startOfMonth(month); d <= endOfMonth(month); d = addDays(d, 1)) days.push(d)
  return days
}

/** Měsíční fond = pracovní dny (Po–Pá bez svátků) × denní úvazek. */
export const monthFondMs = (month: Date, settings: Settings) =>
  daysOfMonth(month).reduce((s, d) => s + dayFondMs(d, settings), 0)

export interface AbsenceSummary { ms: number; fullDays: number; partialMs: number }

export interface MonthStats {
  totalMs: number // čistá práce + nepřítomnosti (započteno do fondu)
  workNetMs: number
  absenceMs: number
  absences: Partial<Record<EntryType, AbsenceSummary>> // jen dovolená, lékař, nemoc, náhradní volno
  projects: Map<number, number> // přítomnost (bez odečtu oběda) po projektech
  workplaces: Map<number, number> // přítomnost po pracovištích
}

/**
 * Souhrn měsíce. Projekty a pracoviště ukazují přítomnost (oběd se z nich neodečítá,
 * rozhodnuto ve fázi 5). Celkem a fond počítají s čistým časem.
 */
export function monthStats(entries: Entry[], month: Date, settings: Settings, now: Date): MonthStats {
  const res: MonthStats = { totalMs: 0, workNetMs: 0, absenceMs: 0, absences: {}, projects: new Map(), workplaces: new Map() }
  for (const day of daysOfMonth(month)) {
    const to = addDays(day, 1)
    const s = dayStats(entries, day, settings, now)
    res.totalMs += s.totalMs
    res.workNetMs += s.workNetMs
    res.absenceMs += s.absenceMs
    for (const e of entries) {
      const ms = overlapMs(e, day, to, now)
      if (ms <= 0) continue
      if (e.type === 'work') {
        if (e.projectId) res.projects.set(e.projectId, (res.projects.get(e.projectId) ?? 0) + ms)
        if (e.workplaceId) res.workplaces.set(e.workplaceId, (res.workplaces.get(e.workplaceId) ?? 0) + ms)
      } else if (isAbsence(e.type)) {
        const a = (res.absences[e.type] ??= { ms: 0, fullDays: 0, partialMs: 0 })
        a.ms += ms
        if (isFullDay(e, settings)) a.fullDays += 1
        else a.partialMs += ms
      }
    }
  }
  return res
}
