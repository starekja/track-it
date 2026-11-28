import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { db, DEFAULT_SETTINGS, type Settings } from '../db/db'
import { backupFileName, createBackup, parseBackup, restoreBackup } from '../db/backup'
import { shareFile } from '../lib/share'
import { showToast } from '../lib/toast'

// ---------- Pracovní doba (6.4) ----------

const FIELDS: { key: 'dailyNetHours' | 'lunchMinutes' | 'lunchThresholdHours'; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: 'dailyNetHours', label: 'Denní úvazek (čistá práce)', unit: 'h', min: 1, max: 12, step: 0.5 },
  { key: 'lunchMinutes', label: 'Délka oběda', unit: 'min', min: 0, max: 120, step: 5 },
  { key: 'lunchThresholdHours', label: 'Oběd se odečte nad', unit: 'h', min: 0, max: 12, step: 0.5 },
]

function NumberField({ settings, field }: { settings: Settings; field: typeof FIELDS[number] }) {
  const [value, setValue] = useState(String(settings[field.key]).replace('.', ','))
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    const n = Number(value.replace(',', '.'))
    if (!Number.isFinite(n) || n < field.min || n > field.max) {
      setError(`Zadej číslo ${field.min}–${field.max} ${field.unit}.`)
      return
    }
    setError(null)
    if (n !== settings[field.key]) {
      await db.settings.update('settings', { [field.key]: n })
      showToast('Uloženo')
    }
  }

  return (
    <label className="row setting">
      <span className="row__main">{field.label}</span>
      <span className="setting__value">
        <input
          className="setting__input"
          inputMode="decimal"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(null) }}
          onBlur={save}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        />
        <span className="muted">{field.unit}</span>
      </span>
      {error && <span className="error setting__error">{error}</span>}
    </label>
  )
}

export function WorkHoursSection() {
  const settings = useLiveQuery(() => db.settings.get('settings'))
  if (!settings) return null
  const s = settings ?? DEFAULT_SETTINGS
  const presence = s.dailyNetHours + (s.dailyNetHours > s.lunchThresholdHours ? s.lunchMinutes / 60 : 0)
  return (
    <section className="section">
      <h2 className="h2">Pracovní doba</h2>
      <div className="list">
        {/* klíč s hodnotou: po obnově ze zálohy se pole překreslí */}
        {FIELDS.map((f) => <NumberField key={`${f.key}:${s[f.key]}`} settings={s} field={f} />)}
      </div>
      <span className="hint">
        Přítomnost za den: {String(presence).replace('.', ',')} h. Změna se propíše do celé aplikace, i zpětně do souhrnů a přesčasů.
      </span>
    </section>
  )
}

// ---------- Záloha dat (6.4) ----------

const LAST_BACKUP_KEY = 'track-it:last-backup'
const plural = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`
const countText = (entries: number, projects: number) =>
  `${plural(entries, 'záznam', 'záznamy', 'záznamů')}, ${plural(projects, 'projekt', 'projekty', 'projektů')}`

export function BackupSection() {
  const fileInput = useRef<HTMLInputElement>(null)
  const [lastBackup, setLastBackup] = useState(() => localStorage.getItem(LAST_BACKUP_KEY))
  const [error, setError] = useState<string | null>(null)
  const counts = useLiveQuery(async () => ({ entries: await db.entries.count(), projects: await db.projects.count() }))

  const backup = async () => {
    setError(null)
    const data = await createBackup()
    const file = new File([JSON.stringify(data, null, 1)], backupFileName(), { type: 'application/json' })
    const result = await shareFile(file)
    if (result === 'cancelled') return
    const now = new Date().toISOString()
    localStorage.setItem(LAST_BACKUP_KEY, now)
    setLastBackup(now)
    if (result === 'downloaded') showToast('Záloha stažena')
  }

  const restore = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      const b = parseBackup(await file.text())
      const when = b.exportedAt ? format(new Date(b.exportedAt), 'd. M. yyyy H:mm') : 'neznámé datum'
      const ok = window.confirm(
        `Obnovit zálohu z ${when}?\n\n${countText(b.entries.length, b.projects.length)}.\n\n` +
        'Všechna současná data v telefonu se nahradí obsahem zálohy. Tohle nejde vrátit.',
      )
      if (!ok) return
      await restoreBackup(b)
      showToast('Data obnovena ze zálohy')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <section className="section">
      <h2 className="h2">Záloha dat</h2>
      <span className="hint">
        Data jsou jen v tomhle telefonu. Záloha je jediná ochrana před jejich ztrátou. Ulož ji do Souborů (iCloud) nebo si ji pošli e-mailem.
      </span>
      <div className="list">
        <button className="row" onClick={backup}>
          <span className="row__main">
            <span>Zálohovat data</span>
            <span className="hint">
              {counts ? `${countText(counts.entries, counts.projects)} · ` : ''}
              {lastBackup ? `poslední záloha ${format(new Date(lastBackup), 'd. M. yyyy')}` : 'zatím bez zálohy'}
            </span>
          </span>
        </button>
        <button className="row" onClick={() => fileInput.current?.click()}>
          <span className="row__main">
            <span>Obnovit ze zálohy</span>
            <span className="hint">Nahradí všechna současná data</span>
          </span>
        </button>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
      {error && <span className="error" role="alert">{error}</span>}
    </section>
  )
}
