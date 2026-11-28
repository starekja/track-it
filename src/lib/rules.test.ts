import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Entry, type EntryType } from '../db/db'
import { easterSunday, holidayName, holidaysOfYear, isWorkingDay } from './holidays'
import { HOUR, MIN, workDaySummary } from './time'
import { dayStats, formatHours } from './day'
import { monthFondMs, monthStats } from './month'

const S = DEFAULT_SETTINGS
let nextId = 1
const entry = (type: EntryType, start: Date, end: Date | null, extra: Partial<Entry> = {}): Entry => ({
  id: nextId++, type, start, end, createdAt: start, updatedAt: start, ...extra,
})
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)
const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]

describe('Velikonoce a české svátky', () => {
  it('počítá Velikonoční neděli', () => {
    expect(ymd(easterSunday(2024))).toEqual([2024, 3, 31])
    expect(ymd(easterSunday(2025))).toEqual([2025, 4, 20])
    expect(ymd(easterSunday(2026))).toEqual([2026, 4, 5])
    expect(ymd(easterSunday(2027))).toEqual([2027, 3, 28])
    expect(ymd(easterSunday(2038))).toEqual([2038, 4, 25]) // nejpozdější možné datum
  })

  it('Velký pátek a Velikonoční pondělí', () => {
    expect(holidayName(at(2026, 4, 3))).toBe('Velký pátek')
    expect(holidayName(at(2026, 4, 6))).toBe('Velikonoční pondělí')
    expect(holidayName(at(2025, 4, 18))).toBe('Velký pátek')
    expect(holidayName(at(2025, 4, 21))).toBe('Velikonoční pondělí')
  })

  it('má 13 svátků ročně', () => {
    expect(holidaysOfYear(2026).size).toBe(13)
  })

  it('pevné svátky', () => {
    for (const [m, d] of [[1, 1], [5, 1], [5, 8], [7, 5], [7, 6], [9, 28], [10, 28], [11, 17], [12, 24], [12, 25], [12, 26]]) {
      expect(holidayName(at(2026, m, d)), `${d}. ${m}.`).toBeTruthy()
    }
    expect(holidayName(at(2026, 11, 18))).toBeUndefined()
  })

  it('pracovní den = Po–Pá bez svátků', () => {
    expect(isWorkingDay(at(2026, 11, 16))).toBe(true) // pondělí
    expect(isWorkingDay(at(2026, 11, 17))).toBe(false) // úterý, svátek
    expect(isWorkingDay(at(2026, 11, 21))).toBe(false) // sobota
  })
})

describe('Měsíční fond', () => {
  it('listopad 2026: 20 pracovních dnů (21 Po–Pá − 17. 11.) × 8 h = 160 h', () => {
    expect(monthFondMs(at(2026, 11, 1), S)).toBe(160 * HOUR)
  })
  it('prosinec 2026: 23 Po–Pá − 24., 25. 12. = 21 dnů = 168 h (26. 12. je sobota)', () => {
    expect(monthFondMs(at(2026, 12, 1), S)).toBe(168 * HOUR)
  })
  it('duben 2026: 22 Po–Pá − Velký pátek − Velikonoční pondělí = 20 dnů = 160 h', () => {
    expect(monthFondMs(at(2026, 4, 1), S)).toBe(160 * HOUR)
  })
  it('respektuje denní úvazek z nastavení', () => {
    expect(monthFondMs(at(2026, 11, 1), { ...S, dailyNetHours: 6 })).toBe(120 * HOUR)
  })
})

describe('Oběd', () => {
  const day = at(2026, 11, 27)
  const now = at(2026, 11, 30)

  it('neodečítá se do 6 h včetně', () => {
    const r = workDaySummary([entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 14))], day, S, now)
    expect(r).toEqual({ presenceMs: 6 * HOUR, lunchMs: 0, netMs: 6 * HOUR })
  })

  it('odečte 30 min nad 6 h', () => {
    const r = workDaySummary([entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 14, 1))], day, S, now)
    expect(r.lunchMs).toBe(30 * MIN)
    expect(r.netMs).toBe(6 * HOUR - 29 * MIN)
  })

  it('8,5 h přítomnosti = 8 h čisté práce', () => {
    const r = workDaySummary([entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 16, 30))], day, S, now)
    expect(r.netMs).toBe(8 * HOUR)
  })

  it('jen jednou denně, i když je záznamů víc', () => {
    const r = workDaySummary([
      entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 12)),
      entry('work', at(2026, 11, 27, 12), at(2026, 11, 27, 16, 30)),
    ], day, S, now)
    expect(r.lunchMs).toBe(30 * MIN)
    expect(r.netMs).toBe(8 * HOUR)
  })

  it('nepřítomnosti se do hranice nepočítají a oběd se z nich neodečítá', () => {
    const list = [
      entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 12)),
      entry('doctor', at(2026, 11, 27, 12), at(2026, 11, 27, 16)),
    ]
    const s = dayStats(list, day, S, now)
    expect(s.workNetMs).toBe(4 * HOUR)
    expect(s.absenceMs).toBe(4 * HOUR)
    expect(s.totalMs).toBe(8 * HOUR)
  })

  it('respektuje hranici a délku oběda z nastavení', () => {
    const r = workDaySummary([entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 13))], day,
      { ...S, lunchThresholdHours: 4.5, lunchMinutes: 45 }, now)
    expect(r.netMs).toBe(5 * HOUR - 45 * MIN)
  })
})

describe('Souhrn měsíce', () => {
  it('celkem = čistá práce + nepřítomnosti, projekty a pracoviště v přítomnosti', () => {
    const list = [
      entry('work', at(2026, 11, 26, 8), at(2026, 11, 26, 16, 30), { projectId: 1, workplaceId: 1 }),
      entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 10), { projectId: 2, workplaceId: 2 }),
      entry('vacation', at(2026, 11, 25, 8), at(2026, 11, 25, 16)),
      entry('work', at(2026, 10, 30, 8), at(2026, 10, 30, 16)), // jiný měsíc
    ]
    const m = monthStats(list, at(2026, 11, 1), S, at(2026, 12, 1))
    expect(m.workNetMs).toBe(10 * HOUR)
    expect(m.absenceMs).toBe(8 * HOUR)
    expect(m.totalMs).toBe(18 * HOUR)
    expect(m.projects.get(1)).toBe(8.5 * HOUR)
    expect(m.workplaces.get(2)).toBe(2 * HOUR)
    expect(m.absences.vacation).toEqual({ ms: 8 * HOUR, fullDays: 1, partialMs: 0 })
  })
})

describe('Formát hodin', () => {
  it('desetinně s čárkou', () => {
    expect(formatHours(8 * HOUR)).toBe('8')
    expect(formatHours(8.5 * HOUR)).toBe('8,5')
    expect(formatHours(2 * HOUR + 31 * MIN)).toBe('2,5')
  })
})
