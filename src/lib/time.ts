import { addDays, startOfDay } from 'date-fns'
import type { Entry, Settings } from '../db/db'

export const MIN = 60_000
export const HOUR = 60 * MIN

/** Konec záznamu; běžící záznam končí „teď“. */
export const entryEnd = (e: Entry, now: Date) => e.end ?? now

/** Kolik ms záznamu spadá do intervalu [from, to). */
export function overlapMs(e: Entry, from: Date, to: Date, now: Date) {
  const s = Math.max(e.start.getTime(), from.getTime())
  const t = Math.min(entryEnd(e, now).getTime(), to.getTime())
  return Math.max(0, t - s)
}

export interface DaySummary {
  presenceMs: number // součet pracovních záznamů (přítomnost)
  lunchMs: number // odečtený oběd (0, nebo lunchMinutes; nikdy víc než práce)
  netMs: number // čistá práce = přítomnost − oběd
}

/**
 * Souhrn práce za den. Oběd se odečte jednou denně z práce, když práce
 * + nepřítomnosti v části dne (lékař, dovolená…) přesáhnou hranici (CLAUDE.md, sekce 4).
 * Bez práce se oběd neodečítá (celodenní dovolená = 8 h).
 */
export function workDaySummary(entries: Entry[], day: Date, settings: Settings, now: Date): DaySummary {
  const from = startOfDay(day)
  const to = addDays(from, 1)
  const sum = (list: Entry[]) => list.reduce((s, e) => s + overlapMs(e, from, to, now), 0)
  const presenceMs = sum(entries.filter((e) => e.type === 'work'))
  const absenceMs = sum(entries.filter((e) => e.type !== 'work'))
  const overThreshold = presenceMs + absenceMs > settings.lunchThresholdHours * HOUR
  const lunchMs = presenceMs > 0 && overThreshold ? Math.min(settings.lunchMinutes * MIN, presenceMs) : 0
  return { presenceMs, lunchMs, netMs: presenceMs - lunchMs }
}

/** „2 h 31 min“, „8 h“, „45 min“, „0 h“ */
export function formatDuration(ms: number) {
  const totalMin = Math.floor(Math.max(0, ms) / MIN)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0 && m > 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

/** „8:12“ */
export const formatClock = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`

/** Uplynulý čas běžícího timeru: { main: '0:43', seconds: '12' } */
export function formatElapsed(ms: number) {
  const totalSec = Math.floor(Math.max(0, ms) / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  return { main: `${h}:${String(m).padStart(2, '0')}`, seconds: String(s).padStart(2, '0') }
}

/**
 * Zaokrouhlí nahoru na celou minutu (13:04:37 → 13:05, 13:04:00 zůstane).
 * Timer ukládá čas na vteřiny; ruční záznam se zadává po minutách, takže by
 * navázání na „13:04“ překrývalo předchozí záznam o pár vteřin.
 */
export function ceilToMinute(d: Date) {
  const r = new Date(d)
  if (r.getSeconds() || r.getMilliseconds()) r.setMinutes(r.getMinutes() + 1, 0, 0)
  return r
}
