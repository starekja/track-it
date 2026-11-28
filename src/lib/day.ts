import { addDays, startOfDay } from 'date-fns'
import type { Entry, EntryType, Settings } from '../db/db'
import { HOUR, overlapMs, workDaySummary } from './time'
import { isWorkingDay } from './holidays'

export const ABSENCE_TYPES: EntryType[] = ['vacation', 'doctor', 'sick', 'comp_leave']
export const isAbsence = (t: EntryType) => t !== 'work'

export const ABSENCE_SHORT: Record<EntryType, string> = {
  work: '', vacation: 'dov.', doctor: 'lék.', sick: 'nem.', comp_leave: 'NV',
}

/** Celodenní nepřítomnost = nepřítomnost, která trvá celý denní úvazek. */
export const isFullDay = (e: Entry, settings: Settings) =>
  isAbsence(e.type) && e.end !== null && e.end.getTime() - e.start.getTime() >= settings.dailyNetHours * HOUR

/** Fond dne v ms: pracovní den = denní úvazek, víkend a svátek = 0. */
export const dayFondMs = (day: Date, settings: Settings) => (isWorkingDay(day) ? settings.dailyNetHours * HOUR : 0)

export interface DayStats {
  workNetMs: number // čistá práce (po odečtení oběda)
  absenceMs: number // dovolená, lékař, nemoc (započítávají se jako odpracované, bez oběda)
  compLeaveMs: number // náhradní volno (čerpá se z přesčasů, do odpracovaného se nepočítá)
  totalMs: number // započteno do fondu = práce + nepřítomnosti
  filledMs: number // vyplněno ve dni = totalMs + náhradní volno (kalendář, „X h z 8 h“)
  projectIds: number[] // projekty dne v pořadí prvního záznamu
  label: string | null // krátký popisek místo hodin (např. „dov.“)
}

/** Souhrn dne pro kalendář a obrazovku „Záznam uložen“. */
export function dayStats(entries: Entry[], day: Date, settings: Settings, now: Date): DayStats {
  const from = startOfDay(day)
  const to = addDays(from, 1)
  const inDay = entries.filter((e) => overlapMs(e, from, to, now) > 0)
  const work = workDaySummary(inDay, from, settings, now)
  const absences = inDay.filter((e) => isAbsence(e.type))
  const sum = (list: Entry[]) => list.reduce((s, e) => s + overlapMs(e, from, to, now), 0)
  const absenceMs = sum(absences.filter((e) => e.type !== 'comp_leave'))
  const compLeaveMs = sum(absences.filter((e) => e.type === 'comp_leave'))

  const projectIds: number[] = []
  for (const e of [...inDay].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    if (e.type === 'work' && e.projectId && !projectIds.includes(e.projectId)) projectIds.push(e.projectId)
  }

  // Jen jedna celodenní nepřítomnost a žádná práce → zkratka místo hodin
  let label: string | null = null
  if (work.presenceMs === 0 && absences.length === 1 && isFullDay(absences[0], settings)) {
    label = ABSENCE_SHORT[absences[0].type]
  }

  const totalMs = work.netMs + absenceMs
  return { workNetMs: work.netMs, absenceMs, compLeaveMs, totalMs, filledMs: totalMs + compLeaveMs, projectIds, label }
}

/** Hodiny desetinně s čárkou: 8 · 8,5 · 2,5 */
export function formatHours(ms: number) {
  const h = Math.round((ms / HOUR) * 10) / 10
  return h.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })
}
