import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, format, isSameDay, startOfDay } from 'date-fns'
import { cs } from 'date-fns/locale'
import { db, type Entry, type Project, type Settings } from '../db/db'
import { HOUR, MIN, formatDuration, overlapMs, workDaySummary } from '../lib/time'

export const FORGOTTEN_AFTER_HOURS = 10

/** Flow 6: běží timer přes půlnoc nebo déle než 10 h? */
export function forgottenReason(running: Entry, now: Date): 'midnight' | 'long' | null {
  if (!isSameDay(running.start, now)) return 'midnight'
  if (now.getTime() - running.start.getTime() > FORGOTTEN_AFTER_HOURS * HOUR) return 'long'
  return null
}

// „Pořád pracuji“ platí pro daný záznam a důvod (po půlnoci se dialog ukáže znovu).
const dismissKey = (id: number, reason: string) => `forgotten-dismissed:${id}:${reason}`
export const isDismissed = (id: number, reason: string) => localStorage.getItem(dismissKey(id, reason)) === '1'

const toTimeValue = (d: Date) => format(d, 'HH:mm')
const withTime = (day: Date, value: string) => {
  const [h, m] = value.split(':').map(Number)
  const d = new Date(day)
  d.setHours(h, m, 0, 0)
  return d
}

/**
 * Konec fondu: kdy by čistá práce dne dosáhla denního úvazku
 * (např. start 8:12 + 8 h + 30 min oběd = 16:42).
 */
function fondEnd(entry: Entry, otherPresenceMs: number, settings: Settings): Date | null {
  const netTarget = settings.dailyNetHours * HOUR
  const presenceTarget = netTarget + (netTarget > settings.lunchThresholdHours * HOUR ? settings.lunchMinutes * MIN : 0)
  const remaining = presenceTarget - otherPresenceMs
  if (remaining <= 0) return null
  const end = new Date(entry.start.getTime() + remaining)
  return isSameDay(end, entry.start) ? end : null
}

export function ForgottenTimer({ running, project, settings, now, reason, onDone }: {
  running: Entry
  project?: Project
  settings: Settings
  now: Date
  reason: 'midnight' | 'long'
  onDone: () => void
}) {
  const day = startOfDay(running.start)
  const dayEntries = useLiveQuery(
    () => db.entries.where('start').between(day, addDays(day, 1), true, false).toArray(),
    [day.getTime()],
  )
  const otherPresence = useMemo(() => {
    if (!dayEntries) return 0
    return dayEntries
      .filter((e) => e.id !== running.id && e.type === 'work' && e.end)
      .reduce((s, e) => s + overlapMs(e, day, addDays(day, 1), now), 0)
  }, [dayEntries, running.id, day, now])

  const suggestion = fondEnd(running, otherPresence, settings)
  const suggestionOk = suggestion && suggestion <= now
  const [value, setValue] = useState<string | null>(null)
  const timeValue = value ?? (suggestionOk ? toTimeValue(suggestion) : '')
  const isSuggestion = suggestionOk && timeValue === toTimeValue(suggestion)
  const [customFocus, setCustomFocus] = useState(false)

  const end = timeValue ? withTime(day, timeValue) : null
  let error: string | null = null
  if (!end) error = null
  else if (end <= running.start) error = 'Konec musí být po začátku.'
  else if (end > now) error = 'Konec nemůže být v budoucnosti.'

  const net = end && !error && dayEntries
    ? workDaySummary(dayEntries.map((e) => (e.id === running.id ? { ...e, end } : e)), day, settings, now).netMs
    : null

  const hours = Math.floor((now.getTime() - running.start.getTime()) / HOUR)
  const hoursText = hours < 1 ? 'přes půlnoc'
    : `přes ${hours} ${hours === 1 ? 'hodinu' : hours <= 4 ? 'hodiny' : 'hodin'}`
  // „v pátek 27. 11.“, „ve středu 25. 11.“ (4. pád)
  const DAY_ACC = ['v neděli', 'v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu']
  const dayLabel = `${DAY_ACC[running.start.getDay()]} ${format(running.start, 'd. M.')}`

  const save = async () => {
    if (!end || error) return
    await db.entries.update(running.id, { end, updatedAt: new Date() })
    onDone()
  }
  const keepRunning = () => {
    localStorage.setItem(dismissKey(running.id, reason), '1')
    onDone()
  }

  return (
    <>
      <div className="overlay" />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ft-title">
        <div className="sheet__handle" />
        <div className="sheet__head">
          <span className="running-label"><span className="dot" /><span>Timer běží {hoursText}</span></span>
          <h1 id="ft-title" className="h1 sheet__title">Zapomněl jsi ukončit práci?</h1>
          <p className="sheet__text">
            {project?.name ?? 'Práce'}, spuštěno {isSameDay(running.start, now) ? 'dnes' : dayLabel} v {format(running.start, 'H:mm')}. Kdy jsi skončil?
          </p>
        </div>

        <div className="pills">
          {suggestionOk && (
            <button className={`pill ${isSuggestion && !customFocus ? 'pill--on' : ''}`} onClick={() => { setValue(toTimeValue(suggestion)); setCustomFocus(false) }}>
              {format(suggestion, 'H:mm')} (konec fondu)
            </button>
          )}
          <button
            className={`pill ${!isSuggestion || customFocus ? 'pill--on' : ''}`}
            onClick={() => { setCustomFocus(true); document.getElementById('ft-time')?.focus() }}
          >
            Zadat jiný čas
          </button>
        </div>

        <label className="time-box">
          <span className="time-box__main">
            <span className="time-box__label">Konec · {format(running.start, 'EEEE d. M.', { locale: cs })}</span>
            <input
              id="ft-time"
              type="time"
              className="time-box__input"
              value={timeValue}
              onChange={(e) => { setValue(e.target.value); setCustomFocus(true) }}
            />
          </span>
          {net !== null && <span className="time-box__side">= {formatDuration(net)}<br />čisté práce</span>}
        </label>
        {error && <span className="error">{error}</span>}

        <button className="btn-main" disabled={!end || !!error} onClick={save}>Uložit konec</button>
        <button className="sheet__secondary" onClick={keepRunning}>Pořád pracuji, nech timer běžet</button>
      </div>
    </>
  )
}
