import { addDays, addMonths, isSameDay, startOfDay, startOfQuarter } from 'date-fns'
import type { Entry, Settings } from '../db/db'
import { dayFondMs, dayStats } from './day'

export interface Quarter {
  index: 1 | 2 | 3 | 4
  start: Date // první den
  end: Date // poslední den (půlnoc)
}

export function quarterOf(d: Date): Quarter {
  const start = startOfQuarter(d)
  return {
    index: (Math.floor(start.getMonth() / 3) + 1) as Quarter['index'],
    start,
    end: addDays(addMonths(start, 3), -1),
  }
}

export interface Balance {
  balanceMs: number // saldo = (práce + nepřítomnosti) − fond
  countedMs: number // započtené odpracované hodiny
  fondMs: number // započtený fond
  compLeaveMs: number // vybrané náhradní volno (už je promítnuté v saldu)
  state: 'past' | 'current' | 'future'
}

/**
 * Saldo přesčasů za kalendářní čtvrtletí (CLAUDE.md, sekce 4).
 * - Dny po dnešku se nepočítají.
 * - Dnešek se počítá, jen když je navrch (odpracováno > fond dne). Rozhodnuto ve fázi 6.
 * - Náhradní volno se do odpracovaného nepočítá, takže saldo snižuje.
 * - since = den prvního záznamu v aplikaci; dny před ním se nepočítají
 *   (jinak by první čtvrtletí po instalaci ukázalo falešný schodek).
 */
export function quarterBalance(entries: Entry[], quarter: Quarter, settings: Settings, now: Date, since?: Date | null): Balance {
  const today = startOfDay(now)
  const state = today > quarter.end ? 'past' : today < quarter.start ? 'future' : 'current'
  const res: Balance = { balanceMs: 0, countedMs: 0, fondMs: 0, compLeaveMs: 0, state }
  if (since === null) return res // žádné záznamy
  const from = since && startOfDay(since) > quarter.start ? startOfDay(since) : quarter.start

  for (let d = from; d <= quarter.end && d <= today; d = addDays(d, 1)) {
    const s = dayStats(entries, d, settings, now)
    const fond = dayFondMs(d, settings)
    res.compLeaveMs += s.compLeaveMs
    if (isSameDay(d, today)) {
      if (s.totalMs > fond) {
        res.countedMs += s.totalMs
        res.fondMs += fond
      }
      continue
    }
    res.countedMs += s.totalMs
    res.fondMs += fond
  }
  res.balanceMs = res.countedMs - res.fondMs
  return res
}
