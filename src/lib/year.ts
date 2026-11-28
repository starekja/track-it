import type { Entry, EntryType, Settings } from '../db/db'
import { monthFondMs, monthStats, type AbsenceSummary } from './month'

export interface YearStats {
  totalMs: number
  fondMs: number
  months: { month: Date; totalMs: number; fondMs: number }[]
  absences: Partial<Record<EntryType, AbsenceSummary>>
  projects: Map<number, number>
  workplaces: Map<number, number>
}

const add = (m: Map<number, number>, k: number, v: number) => m.set(k, (m.get(k) ?? 0) + v)

/** Souhrn roku = součet 12 měsíců (stejná pravidla jako měsíc). */
export function yearStats(entries: Entry[], year: number, settings: Settings, now: Date): YearStats {
  const res: YearStats = { totalMs: 0, fondMs: 0, months: [], absences: {}, projects: new Map(), workplaces: new Map() }
  for (let m = 0; m < 12; m++) {
    const month = new Date(year, m, 1)
    const s = monthStats(entries, month, settings, now)
    const fond = monthFondMs(month, settings)
    res.totalMs += s.totalMs
    res.fondMs += fond
    res.months.push({ month, totalMs: s.totalMs, fondMs: fond })
    s.projects.forEach((v, k) => add(res.projects, k, v))
    s.workplaces.forEach((v, k) => add(res.workplaces, k, v))
    for (const [type, a] of Object.entries(s.absences) as [EntryType, AbsenceSummary][]) {
      const t = (res.absences[type] ??= { ms: 0, fullDays: 0, partialMs: 0 })
      t.ms += a.ms
      t.fullDays += a.fullDays
      t.partialMs += a.partialMs
    }
  }
  return res
}
