import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Entry, type EntryType } from '../db/db'
import { easterSunday, holidayName, holidaysOfYear, isWorkingDay } from './holidays'
import { HOUR, MIN, ceilToMinute, formatClock, workDaySummary } from './time'
import { timelineRange } from './timeline'
import { yearStats } from './year'
import { dayStats, formatHours } from './day'
import { monthFondMs, monthStats } from './month'
import { quarterBalance, quarterOf } from './overtime'
import { addDays, isSameDay } from 'date-fns'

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

  // Rozhodnuto po fázi 8: do hranice se počítá i nepřítomnost v části dne, oběd se odečte z práce
  it('dovolená 8–12 + práce 12–16:30 = 8 h (oběd se odečte z práce)', () => {
    const list = [
      entry('vacation', at(2026, 11, 27, 8), at(2026, 11, 27, 12)),
      entry('work', at(2026, 11, 27, 12), at(2026, 11, 27, 16, 30)),
    ]
    const s = dayStats(list, day, S, now)
    expect(s.workNetMs).toBe(4 * HOUR)
    expect(s.absenceMs).toBe(4 * HOUR)
    expect(s.totalMs).toBe(8 * HOUR)
  })

  it('lékař 8–9 + práce 9–16:30 = 8 h', () => {
    const list = [
      entry('doctor', at(2026, 11, 27, 8), at(2026, 11, 27, 9)),
      entry('work', at(2026, 11, 27, 9), at(2026, 11, 27, 16, 30)),
    ]
    expect(dayStats(list, day, S, now).totalMs).toBe(8 * HOUR)
  })

  it('práce 4 h + lékař 4 h = 7,5 h (pracovní doba je 8,5 h včetně oběda)', () => {
    const list = [
      entry('work', at(2026, 11, 27, 8), at(2026, 11, 27, 12)),
      entry('doctor', at(2026, 11, 27, 12), at(2026, 11, 27, 16)),
    ]
    expect(dayStats(list, day, S, now).totalMs).toBe(7.5 * HOUR)
  })

  it('pod hranicí nic: lékař 2 h + práce 3 h = 5 h', () => {
    const list = [
      entry('doctor', at(2026, 11, 27, 8), at(2026, 11, 27, 10)),
      entry('work', at(2026, 11, 27, 10), at(2026, 11, 27, 13)),
    ]
    expect(dayStats(list, day, S, now).totalMs).toBe(5 * HOUR)
  })

  it('celodenní dovolená bez práce: oběd se neodečítá (8 h)', () => {
    const s = dayStats([entry('vacation', at(2026, 11, 27, 8), at(2026, 11, 27, 16))], day, S, now)
    expect(s.totalMs).toBe(8 * HOUR)
  })

  it('oběd nikdy víc než práce: dovolená 6,5 h + práce 15 min', () => {
    const list = [
      entry('vacation', at(2026, 11, 27, 8), at(2026, 11, 27, 14, 30)),
      entry('work', at(2026, 11, 27, 14, 30), at(2026, 11, 27, 14, 45)),
    ]
    const s = dayStats(list, day, S, now)
    expect(s.workNetMs).toBe(0)
    expect(s.totalMs).toBe(6.5 * HOUR)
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

describe('Přesčasy po čtvrtletích', () => {
  // Q4 2026: říjen 168 h, listopad 160 h, prosinec 168 h
  const q4 = quarterOf(at(2026, 11, 28))
  const work = (d: Date, h1: number, m1: number, h2: number, m2: number) =>
    entry('work', at(d.getFullYear(), d.getMonth() + 1, d.getDate(), h1, m1), at(d.getFullYear(), d.getMonth() + 1, d.getDate(), h2, m2), { projectId: 1, workplaceId: 1 })
  // Celé čtvrtletí 8:00–16:30 v každý pracovní den (= přesně fond)
  const fullQuarter = (until: Date) => {
    const list: Entry[] = []
    for (let d = q4.start; d <= until; d = addDays(d, 1)) if (isWorkingDay(d)) list.push(work(d, 8, 0, 16, 30))
    return list
  }

  it('čtvrtletí podle data', () => {
    expect(q4.index).toBe(4)
    expect(ymd(q4.start)).toEqual([2026, 10, 1])
    expect(ymd(q4.end)).toEqual([2026, 12, 31])
    expect(quarterOf(at(2026, 3, 31)).index).toBe(1)
    expect(quarterOf(at(2026, 4, 1)).index).toBe(2)
  })

  it('celé uplynulé čtvrtletí přesně podle fondu = saldo 0, fond 496 h', () => {
    const b = quarterBalance(fullQuarter(q4.end), q4, S, at(2027, 1, 5))
    expect(b.state).toBe('past')
    expect(b.fondMs).toBe((168 + 160 + 168) * HOUR)
    expect(b.balanceMs).toBe(0)
  })

  it('hodina navíc = +1 h, chybějící den = −8 h', () => {
    const list = fullQuarter(q4.end)
    list.push(work(at(2026, 10, 3), 9, 0, 10, 0)) // sobota, fond 0
    const b1 = quarterBalance(list, q4, S, at(2027, 1, 5))
    expect(b1.balanceMs).toBe(1 * HOUR)
    const b2 = quarterBalance(list.filter((e) => !isSameDay(e.start, at(2026, 10, 5))), q4, S, at(2027, 1, 5))
    expect(b2.balanceMs).toBe(-7 * HOUR)
  })

  it('dovolená, lékař a nemoc se počítají jako odpracované', () => {
    const list = fullQuarter(q4.end).filter((e) => !isSameDay(e.start, at(2026, 10, 5)) && !isSameDay(e.start, at(2026, 10, 6)))
    list.push(entry('vacation', at(2026, 10, 5, 8), at(2026, 10, 5, 16)))
    list.push(entry('sick', at(2026, 10, 6, 8), at(2026, 10, 6, 12)))
    list.push(entry('work', at(2026, 10, 6, 12), at(2026, 10, 6, 16, 30), { projectId: 1 })) // 8,5 h vč. oběda
    expect(quarterBalance(list, q4, S, at(2027, 1, 5)).balanceMs).toBe(0)
  })

  it('náhradní volno snižuje saldo', () => {
    const list = fullQuarter(q4.end).filter((e) => !isSameDay(e.start, at(2026, 10, 5)))
    list.push(entry('comp_leave', at(2026, 10, 5, 8), at(2026, 10, 5, 16)))
    const b = quarterBalance(list, q4, S, at(2027, 1, 5))
    expect(b.balanceMs).toBe(-8 * HOUR)
    expect(b.compLeaveMs).toBe(8 * HOUR)
  })

  it('budoucí dny se nepočítají', () => {
    const list = fullQuarter(at(2026, 11, 27))
    list.push(entry('vacation', at(2026, 12, 14, 8), at(2026, 12, 14, 16))) // plánovaná dovolená
    const b = quarterBalance(list, q4, S, at(2026, 11, 28, 10))
    expect(b.state).toBe('current')
    expect(b.balanceMs).toBe(0)
    expect(b.fondMs).toBe((168 + 152) * HOUR) // říjen + listopad bez pondělí 30. 11. (budoucí)
  })

  it('dnešek se počítá, jen když je navrch', () => {
    const base = fullQuarter(at(2026, 11, 27))
    const now = at(2026, 11, 30, 18) // pondělí 30. 11.
    // ráno nic: saldo neklesne
    expect(quarterBalance(base, q4, S, now).balanceMs).toBe(0)
    // 4 h: pořád pod fondem, nepočítá se
    expect(quarterBalance([...base, work(at(2026, 11, 30), 8, 0, 12, 0)], q4, S, now).balanceMs).toBe(0)
    // 9,5 h přítomnosti = 9 h čisté práce → +1 h
    expect(quarterBalance([...base, work(at(2026, 11, 30), 8, 0, 17, 30)], q4, S, now).balanceMs).toBe(1 * HOUR)
  })

  it('budoucí čtvrtletí má saldo 0', () => {
    const b = quarterBalance([], quarterOf(at(2027, 2, 1)), S, at(2026, 11, 28))
    expect(b.state).toBe('future')
    expect(b.balanceMs).toBe(0)
  })
})

describe('Přesčasy od prvního záznamu', () => {
  const q4 = quarterOf(at(2026, 11, 1))
  it('dny před prvním záznamem se nepočítají', () => {
    const list = [entry('work', at(2026, 11, 26, 8), at(2026, 11, 26, 17, 30), { projectId: 1 })]
    const b = quarterBalance(list, q4, S, at(2026, 11, 26, 20), at(2026, 11, 26))
    expect(b.fondMs).toBe(8 * HOUR)
    expect(b.balanceMs).toBe(1 * HOUR)
  })
  it('bez záznamů je saldo 0', () => {
    expect(quarterBalance([], q4, S, at(2026, 11, 26), null).balanceMs).toBe(0)
  })
  it('čtvrtletí před prvním záznamem má saldo 0', () => {
    expect(quarterBalance([], quarterOf(at(2026, 8, 1)), S, at(2026, 11, 26), at(2026, 11, 2)).balanceMs).toBe(0)
  })
})

describe('Navázání ručního záznamu', () => {
  it('konec z timeru s vteřinami → další celá minuta', () => {
    expect(ceilToMinute(new Date(2026, 10, 27, 13, 4, 37)).getTime()).toBe(at(2026, 11, 27, 13, 5).getTime())
    expect(ceilToMinute(new Date(2026, 10, 27, 13, 4, 0, 1)).getTime()).toBe(at(2026, 11, 27, 13, 5).getTime())
  })
  it('celá minuta zůstane', () => {
    expect(ceilToMinute(at(2026, 11, 27, 13, 4)).getTime()).toBe(at(2026, 11, 27, 13, 4).getTime())
  })
})

describe('Časová osa dne', () => {
  const now = at(2026, 11, 27, 10)
  it('bez záznamu začíná v 8:00 a končí 16:30', () => {
    const r = timelineRange([], S, now)
    expect(formatClock(r.from)).toBe('8:00')
    expect(formatClock(r.plannedEnd)).toBe('16:30')
    expect(r.to.getTime()).toBe(r.plannedEnd.getTime())
  })
  it('začíná prvním záznamem dne, konec = splněný úvazek (8 h + oběd)', () => {
    const r = timelineRange([entry('work', new Date(2026, 10, 27, 7, 12, 40), null)], S, now)
    expect(formatClock(r.from)).toBe('7:12')
    expect(formatClock(r.plannedEnd)).toBe('15:42')
    expect(r.labels.map(formatClock)).toEqual(['7:12', '15:42']) // jen začátek a konec
  })
  it('pozdní začátek posune i konec', () => {
    const r = timelineRange([entry('work', at(2026, 11, 27, 9, 30), at(2026, 11, 27, 10))], S, now)
    expect(formatClock(r.plannedEnd)).toBe('18:00')
  })
  it('první záznam může být i nepřítomnost', () => {
    const r = timelineRange([entry('doctor', at(2026, 11, 27, 7), at(2026, 11, 27, 8))], S, now)
    expect(formatClock(r.from)).toBe('7:00')
  })
  it('práce přes plánovaný konec osu prodlouží, plánovaný konec zůstane', () => {
    const late = at(2026, 11, 27, 18, 10)
    const r = timelineRange([entry('work', at(2026, 11, 27, 8), null)], S, late)
    expect(formatClock(r.plannedEnd)).toBe('16:30')
    expect(formatClock(r.to)).toBe('18:30')
    expect(r.labels.map(formatClock)).toEqual(['8:00', '16:30'])
  })
  it('úvazek pod hranicí oběda → bez oběda', () => {
    const r = timelineRange([], { ...S, dailyNetHours: 6 }, now)
    expect(formatClock(r.plannedEnd)).toBe('14:00')
  })
})

describe('Souhrn roku', () => {
  it('fond 2026 = 250 pracovních dnů × 8 h (261 Po–Pá − 11 svátků ve všední den), součet měsíců sedí', () => {
    const list = [
      entry('work', at(2026, 3, 2, 8), at(2026, 3, 2, 16, 30), { projectId: 1, workplaceId: 1 }),
      entry('vacation', at(2026, 7, 1, 8), at(2026, 7, 1, 16)),
      entry('vacation', at(2026, 7, 2, 8), at(2026, 7, 2, 16)),
    ]
    const y = yearStats(list, 2026, S, at(2027, 1, 10))
    expect(y.fondMs).toBe(250 * 8 * HOUR)
    expect(y.months).toHaveLength(12)
    expect(y.totalMs).toBe(24 * HOUR)
    expect(y.months[2].totalMs).toBe(8 * HOUR)
    expect(y.absences.vacation?.fullDays).toBe(2)
    expect(y.projects.get(1)).toBe(8.5 * HOUR)
  })
})

describe('Osa dne s nepřítomností', () => {
  const now = at(2026, 11, 27, 13)
  it('dovolená 8–12 → celá pracovní doba 8,5 h, konec 16:30', () => {
    const r = timelineRange([entry('vacation', at(2026, 11, 27, 8), at(2026, 11, 27, 12))], S, now)
    expect(formatClock(r.from)).toBe('8:00')
    expect(formatClock(r.plannedEnd)).toBe('16:30')
    expect(r.lunch).toBe(true)
  })
  it('lékař 1 h ráno → konec 16:30', () => {
    const r = timelineRange([entry('doctor', at(2026, 11, 27, 8), at(2026, 11, 27, 9))], S, now)
    expect(formatClock(r.plannedEnd)).toBe('16:30')
    expect(r.lunch).toBe(true)
  })
  it('celodenní dovolená → den bez oběda, konec po 8 h', () => {
    const r = timelineRange([entry('vacation', at(2026, 11, 27, 8), at(2026, 11, 27, 16))], S, now)
    expect(formatClock(r.plannedEnd)).toBe('16:00')
  })
})
