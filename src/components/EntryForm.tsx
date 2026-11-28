import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addHours, format, isSameDay } from 'date-fns'
import { cs } from 'date-fns/locale'
import { TYPE_LABELS, type Entry, type EntryType, type Project, type Settings, type Workplace } from '../db/db'
import { entriesOfDay, saveEntry, validateEntry } from '../db/entries'
import { isFullDay } from '../lib/day'
import { ceilToMinute, formatDuration, workDaySummary } from '../lib/time'

const TYPES: EntryType[] = ['work', 'vacation', 'doctor', 'sick', 'comp_leave']
const DEFAULT_START = '08:00'

const hhmm = (d: Date) => format(d, 'HH:mm')
const at = (day: Date, value: string) => {
  const [h, m] = value.split(':').map(Number)
  const d = new Date(day)
  d.setHours(h, m, 0, 0)
  return d
}
/** Od + délka, nejvýš 23:59 téhož dne. */
const plus = (day: Date, from: string, hours: number) => {
  const end = addHours(at(day, from), hours)
  return isSameDay(end, day) ? hhmm(end) : '23:59'
}

/**
 * Formulář záznamu (6.2): typ, u práce projekt + pracoviště + čas Od–Do,
 * u nepřítomností celý den, nebo čas Od–Do. Poslouží i pro úpravu záznamu (flow 7).
 */
export function EntryForm({ day, settings, projects, workplaces, initial, onSaved, submitLabel = 'Uložit záznam' }: {
  day: Date
  settings: Settings
  projects: Project[]
  workplaces: Workplace[]
  initial?: Entry
  onSaved: (id: number) => void
  submitLabel?: string
}) {
  const dayEntries = useLiveQuery(() => entriesOfDay(day), [day.getTime()])
  const others = useMemo(() => (dayEntries ?? []).filter((e) => e.id !== initial?.id), [dayEntries, initial?.id])

  const [type, setType] = useState<EntryType>(initial?.type ?? 'work')
  const [projectId, setProjectId] = useState<number | undefined>(initial?.projectId)
  const [workplaceId, setWorkplaceId] = useState<number | undefined>(initial?.workplaceId)
  const [fullDay, setFullDay] = useState(initial ? isFullDay(initial, settings) : true)
  const [from, setFrom] = useState(initial ? hhmm(initial.start) : '')
  const [to, setTo] = useState(initial?.end ? hhmm(initial.end) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const activeProjects = projects.filter((p) => !p.archived || p.id === initial?.projectId)
  const activeWorkplaces = workplaces.filter((w) => !w.archived || w.id === initial?.workplaceId)

  // Výchozí hodnoty nového záznamu: Od navazuje na konec posledního záznamu dne (flow 4)
  const [initialized, setInitialized] = useState(!!initial)
  useEffect(() => {
    if (initialized || !dayEntries) return
    // běžící záznam končí „teď“
    const nowDate = new Date()
    const ends = dayEntries.map((e) => e.end ?? nowDate).filter((d) => isSameDay(d, day)).map((d) => d.getTime())
    // Od navazuje na konec posledního záznamu, zaokrouhleno nahoru na celou minutu
    const lastEnd = ends.length ? ceilToMinute(new Date(Math.max(...ends))) : null
    const start = lastEnd && isSameDay(lastEnd, day) ? hhmm(lastEnd) : DEFAULT_START
    setFrom(start)
    setTo(plus(day, start, 4))
    setFullDay(dayEntries.length === 0)
    if (!workplaceId) {
      const last = workplaces.find((w) => w.id === settings.lastWorkplaceId && !w.archived)
      setWorkplaceId((last ?? workplaces.find((w) => !w.archived))?.id)
    }
    setInitialized(true)
  }, [initialized, dayEntries, day, workplaces, settings.lastWorkplaceId, workplaceId])

  const isWork = type === 'work'
  const useFullDay = !isWork && fullDay

  // Při úpravě: nezměněný čas si ponechá původní vteřiny (jinak by se překrýval se sousedním záznamem z timeru)
  const keep = (value: string, original?: Date | null) => (original && value === hhmm(original) ? original : at(day, value))
  const start = useFullDay ? at(day, DEFAULT_START) : from ? keep(from, initial?.start) : null
  const end = useFullDay ? addHours(at(day, DEFAULT_START), settings.dailyNetHours) : to ? keep(to, initial?.end) : null

  // Nápověda pod časem: kolik záznam přidá do dne
  let hint: string | null = null
  if (start && end && end > start && dayEntries) {
    if (isWork) {
      const now = new Date()
      const draft = { id: -1, type, start, end } as Entry
      const before = workDaySummary(others, day, settings, now)
      const after = workDaySummary([...others, draft], day, settings, now)
      const added = after.netMs - before.netMs
      hint = after.lunchMs > 0
        ? `= ${formatDuration(added)} čisté práce (den má přes ${settings.lunchThresholdHours} h, odečítá se oběd ${settings.lunchMinutes} min)`
        : `= ${formatDuration(added)} čisté práce (oběd se neodečítá, den má nejvýš ${settings.lunchThresholdHours} h)`
    } else {
      hint = type === 'comp_leave'
        ? `= ${formatDuration(end.getTime() - start.getTime())} (čerpá se z přesčasů, sníží saldo)`
        : `= ${formatDuration(end.getTime() - start.getTime())} (${TYPE_LABELS[type].toLowerCase()} se započítává jako odpracované)`
    }
  }

  const submit = async () => {
    if (!start || !end) return setError('Vyplň čas Od a Do.')
    const draft = { type, projectId, workplaceId, start, end, note }
    const err = await validateEntry(draft, { fullDay: useFullDay, excludeId: initial?.id, settings })
    if (err) return setError(err)
    setSaving(true)
    try {
      onSaved(await saveEntry(draft, initial?.id))
    } finally {
      setSaving(false)
    }
  }

  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setError(null) }

  return (
    <>
      <div className="section">
        <span className="label">Typ</span>
        <div className="pills">
          {TYPES.map((t) => (
            <button key={t} className={`pill ${type === t ? 'pill--on' : ''}`} aria-pressed={type === t} onClick={() => change(setType)(t)}>
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {isWork && (
        <>
          <div className="section">
            <span className="label">Projekt</span>
            {activeProjects.length === 0 ? (
              <span className="hint">Nejdřív založ projekt v Nastavení.</span>
            ) : (
              <div className="pills">
                {activeProjects.map((p) => {
                  const on = p.id === projectId
                  return (
                    <button key={p.id} className={`pill ${on ? 'pill--on' : ''}`} aria-pressed={on} onClick={() => change(setProjectId)(p.id)}>
                      <span className="dot" style={{ background: on ? 'var(--on-ink)' : p.color }} />{p.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="section">
            <span className="label">Pracoviště</span>
            <div className="pills">
              {activeWorkplaces.map((w) => (
                <button key={w.id} className={`pill ${w.id === workplaceId ? 'pill--on' : ''}`} aria-pressed={w.id === workplaceId} onClick={() => change(setWorkplaceId)(w.id)}>
                  {w.name}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {!isWork && (
        <div className="section">
          <span className="label">Rozsah</span>
          <div className="pills">
            <button className={`pill ${fullDay ? 'pill--on' : ''}`} aria-pressed={fullDay} onClick={() => change(setFullDay)(true)}>
              Celý den ({settings.dailyNetHours} h)
            </button>
            <button className={`pill ${!fullDay ? 'pill--on' : ''}`} aria-pressed={!fullDay} onClick={() => change(setFullDay)(false)}>
              Čas Od–Do
            </button>
          </div>
        </div>
      )}

      {!useFullDay && (
        <div className="section">
          <span className="label">Čas · {format(day, 'EEEE d. M.', { locale: cs })}</span>
          <div className="time-range">
            <label className="time-field">
              <span className="time-box__label">Od</span>
              <input type="time" className="time-field__input" value={from} onChange={(e) => change(setFrom)(e.target.value)} />
            </label>
            <span className="muted">–</span>
            <label className="time-field">
              <span className="time-box__label">Do</span>
              <input type="time" className="time-field__input" value={to} onChange={(e) => change(setTo)(e.target.value)} />
            </label>
          </div>
          {hint && <span className="hint">{hint}</span>}
        </div>
      )}
      {useFullDay && hint && <span className="hint">{hint}</span>}

      <label className="field">
        <span className="label">Poznámka</span>
        <input className="input" value={note} placeholder="Volitelné" onChange={(e) => setNote(e.target.value)} />
      </label>

      {error && <span className="error" role="alert">{error}</span>}
      <button className="btn-main" disabled={saving} onClick={submit}>{submitLabel}</button>
    </>
  )
}
