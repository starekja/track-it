// České státní svátky, počítané v kódu (bez externího API).

/** Velikonoční neděle (gregoriánský kalendář, anonymní algoritmus). */
export function easterSunday(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31) // 3 = březen, 4 = duben
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const FIXED: [number, number, string][] = [
  [1, 1, 'Den obnovy samostatného českého státu, Nový rok'],
  [5, 1, 'Svátek práce'],
  [5, 8, 'Den vítězství'],
  [7, 5, 'Den slovanských věrozvěstů Cyrila a Metoděje'],
  [7, 6, 'Den upálení mistra Jana Husa'],
  [9, 28, 'Den české státnosti'],
  [10, 28, 'Den vzniku samostatného československého státu'],
  [11, 17, 'Den boje za svobodu a demokracii'],
  [12, 24, 'Štědrý den'],
  [12, 25, '1. svátek vánoční'],
  [12, 26, '2. svátek vánoční'],
]

const key = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
const cache = new Map<number, Map<string, string>>()

/** Svátky roku: klíč „rrrr-m-d“ → název. */
export function holidaysOfYear(year: number): Map<string, string> {
  let map = cache.get(year)
  if (map) return map
  map = new Map()
  for (const [m, d, name] of FIXED) map.set(key(new Date(year, m - 1, d)), name)
  const easter = easterSunday(year)
  const goodFriday = new Date(easter); goodFriday.setDate(easter.getDate() - 2)
  const easterMonday = new Date(easter); easterMonday.setDate(easter.getDate() + 1)
  map.set(key(goodFriday), 'Velký pátek')
  map.set(key(easterMonday), 'Velikonoční pondělí')
  cache.set(year, map)
  return map
}

/** Název svátku, nebo undefined. */
export const holidayName = (d: Date) => holidaysOfYear(d.getFullYear()).get(key(d))

export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6

/** Pracovní den = Po–Pá a není svátek. */
export const isWorkingDay = (d: Date) => !isWeekend(d) && !holidayName(d)
