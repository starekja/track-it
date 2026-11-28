import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, format, isSameDay, startOfDay } from 'date-fns'
import { cs } from 'date-fns/locale'
import { Settings as Gear } from 'lucide-react'
import { db, DEFAULT_SETTINGS, type Entry, type Project } from '../db/db'
import { startWork, stopWork, switchProject, undoStop, undoSwitch, updateNote } from '../db/timer'
import { formatClock, formatDuration, formatElapsed, overlapMs } from '../lib/time'
import { dayStats } from '../lib/day'
import { useNow } from '../lib/useNow'
import { Timeline } from '../components/Timeline'
import { EntryList } from '../components/EntryList'
import { Toast, type ToastData } from '../components/Toast'
import { PlusIcon } from '../components/TabBar'
import { ForgottenTimer, forgottenReason, isDismissed } from '../components/ForgottenTimer'
import { SwitchSheet } from '../components/SwitchSheet'
import { EntryEditSheet } from '../components/EntryEditSheet'
import { go } from '../router'

const byName = (a: Project, b: Project) => a.name.localeCompare(b.name, 'cs')

function Header({ now }: { now: Date }) {
  const day = format(now, 'EEEE', { locale: cs })
  return (
    <div className="top">
      <div className="top__titles">
        <span className="h1">{day.charAt(0).toUpperCase() + day.slice(1)}</span>
        <span className="date">{format(now, 'd. MMMM', { locale: cs })}</span>
      </div>
      <button className="icon-btn" aria-label="Nastavení" onClick={() => go('/nastav')}>
        <Gear size={24} strokeWidth={1.5} />
      </button>
    </div>
  )
}

/** Sbalená poznámka: řádek „+ Přidat poznámku“, po klepnutí textové pole. */
function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button className={`note-toggle ${value ? 'note-toggle--filled' : ''}`} onClick={() => setOpen(true)}>
        {!value && <PlusIcon size={18} />}
        <span>{value || 'Přidat poznámku'}</span>
      </button>
    )
  }
  return (
    <input
      className="input note-input"
      autoFocus
      value={value}
      placeholder="Poznámka"
      enterKeyHint="done"
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
    />
  )
}

export function Pracuj() {
  const now = useNow(1000)
  const dayKey = startOfDay(now).getTime()

  const settings = useLiveQuery(() => db.settings.get('settings')) ?? DEFAULT_SETTINGS
  const projects = useLiveQuery(() => db.projects.toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())
  const running = useLiveQuery(() => db.entries.filter((e) => e.end === null).first().then((e) => e ?? null))
  // Záznamy, které zasahují do dneška (včetně běžícího)
  const todayEntries = useLiveQuery(async () => {
    const from = new Date(dayKey)
    const to = addDays(from, 1)
    const list = await db.entries.where('start').between(addDays(from, -1), to, true, false).toArray()
    return list.filter((e: Entry) => e.end === null || e.end > from)
  }, [dayKey])

  const [projectId, setProjectId] = useState<number | null>(null)
  const [workplaceId, setWorkplaceId] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [runningNote, setRunningNote] = useState('')
  const [toast, setToast] = useState<ToastData | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const [, setSheetClosed] = useState(0) // překreslení po zavření dialogu zapomenutého timeru
  const [switchTo, setSwitchTo] = useState<Project | null>(null) // dialog přepnutí projektu
  const [editing, setEditing] = useState<Entry | null>(null) // rychlá úprava podrženého záznamu

  const projectMap = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects])
  const workplaceMap = useMemo(() => new Map((workplaces ?? []).map((w) => [w.id, w])), [workplaces])
  const activeProjects = useMemo(() => (projects ?? []).filter((p) => !p.archived).sort(byName), [projects])
  const activeWorkplaces = useMemo(() => (workplaces ?? []).filter((w) => !w.archived), [workplaces])

  // Předvybrat naposledy použité pracoviště
  useEffect(() => {
    if (workplaceId !== null && activeWorkplaces.some((w) => w.id === workplaceId)) return
    const last = activeWorkplaces.find((w) => w.id === settings.lastWorkplaceId)
    setWorkplaceId((last ?? activeWorkplaces[0])?.id ?? null)
  }, [activeWorkplaces, settings.lastWorkplaceId, workplaceId])

  // Zrušit výběr projektu, který mezitím zmizel (archivace)
  useEffect(() => {
    if (projectId !== null && !activeProjects.some((p) => p.id === projectId)) setProjectId(null)
  }, [activeProjects, projectId])

  // Poznámka běžícího záznamu
  const runningId = running?.id
  useEffect(() => { setRunningNote(running?.note ?? '') }, [runningId])

  if (!projects || !workplaces || running === undefined || !todayEntries) return <main className="screen" />

  // Dnešní součet: čistá práce + nepřítomnosti (dovolená, lékař…, i náhradní volno vyplní den)
  const summary = { netMs: dayStats(todayEntries, now, settings, now).filledMs }

  // „Pracovně navázat“: konec posledního ukončeného záznamu dne (např. dovolená do 12:00)
  const lastEnd = todayEntries.reduce<Date | null>(
    (m, e) => (e.end && isSameDay(e.end, now) && (!m || e.end > m) ? e.end : m),
    null,
  )
  const lastEndFuture = !!lastEnd && lastEnd > now // záznam končí až za chvíli (napsaná dovolená do 12:00)

  const start = async (from?: Date) => {
    if (projectId === null || workplaceId === null) return
    try {
      await startWork(projectId, workplaceId, note, from)
    } catch (e) {
      setToast({ id: Date.now(), text: (e as Error).message })
      return
    }
    setNote('')
    setProjectId(null)
    setToast(null)
  }

  const stop = async () => {
    const id = await stopWork()
    if (id) setToast({ id: Date.now(), text: 'Ukončeno', onUndo: () => undoStop(id) })
  }

  const doSwitch = async (pid: number, switchNote: string) => {
    setSwitchTo(null)
    const { prevId, newId } = await switchProject(pid, switchNote)
    setToast({ id: Date.now(), text: 'Přepnuto', onUndo: () => undoSwitch(prevId, newId) })
  }

  // Rychlá úprava podrženého záznamu (stavy A i B)
  const editSheet = editing && (
    <EntryEditSheet
      key={editing.id}
      entry={editing}
      project={editing.projectId ? projectMap.get(editing.projectId) : undefined}
      workplaces={workplaces}
      onDone={(saved) => { setEditing(null); if (saved) setToast({ id: Date.now(), text: 'Záznam upraven' }) }}
      onDeleted={(copy) => { setEditing(null); setToast({ id: Date.now(), text: 'Záznam smazán', onUndo: () => { db.entries.add(copy) } }) }}
    />
  )

  // ---------- C) Prázdný stav ----------
  if (!running && activeProjects.length === 0) {
    return (
      <main className="screen screen--work">
        <Header now={now} />
        <div className="empty">
          <p className="empty__text">Začni založením prvního projektu</p>
          <button className="btn-main" onClick={() => go('/nastav/projekt/novy')}>Založit projekt</button>
        </div>
      </main>
    )
  }

  // ---------- B) Běží timer ----------
  if (running) {
    const p = running.projectId ? projectMap.get(running.projectId) : undefined
    const w = running.workplaceId ? workplaceMap.get(running.workplaceId) : undefined
    const elapsed = formatElapsed(overlapMs(running, running.start, now, now))
    const others = activeProjects.filter((x) => x.id !== running.projectId)
    const reason = forgottenReason(running, now)
    const showForgotten = reason !== null && !isDismissed(running.id, reason)

    return (
      <main className="screen screen--work">
        <Header now={now} />

        <div className="clock">
          <span className="running-label"><span className="dot" /><span>BĚŽÍ · {p?.name ?? 'Projekt'}</span></span>
          <span className="clock__big">{elapsed.main}<span className="clock__sec">:{elapsed.seconds}</span></span>
          <span className="clock__sub">Dnes celkem {formatDuration(summary.netMs)}{w ? ` · ${w.name}` : ''}</span>
        </div>

        <Timeline entries={todayEntries} settings={settings} now={now} />

        <EntryList entries={todayEntries} projects={projectMap} workplaces={workplaceMap} totalMs={summary.netMs} onEdit={setEditing} />

        {others.length > 0 && (
          <div className="section">
            <span className="label">Přepnout na</span>
            <div className="pills">
              {others.map((x) => (
                <button key={x.id} className="pill" onClick={() => setSwitchTo(x)}>
                  <span className="dot" style={{ background: x.color }} />{x.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <NoteField value={runningNote} onChange={(v) => { setRunningNote(v); updateNote(running.id, v) }} />

        <button className="btn-main" onClick={stop}>Ukončit práci</button>
        <Toast toast={toast} onClose={closeToast} />
        {showForgotten && (
          <ForgottenTimer
            key={`${running.id}:${reason}`}
            running={running}
            project={p}
            settings={settings}
            now={now}
            reason={reason}
            onDone={() => setSheetClosed((n) => n + 1)}
          />
        )}
        {switchTo && !showForgotten && (
          <SwitchSheet
            from={p}
            to={switchTo}
            workplace={w}
            onConfirm={(n) => doSwitch(switchTo.id, n)}
            onCancel={() => setSwitchTo(null)}
          />
        )}
        {editSheet}
      </main>
    )
  }

  // ---------- A) Nic neběží ----------
  const hasEntriesToday = todayEntries.length > 0
  const ready = projectId !== null && workplaceId !== null
  return (
    <main className="screen">
      <Header now={now} />

      <div className="clock clock--idle">
        <span className="clock__big">{formatClock(now)}</span>
        <span className="clock__sub">
          Dnes {hasEntriesToday ? '' : 'zatím '}{formatDuration(summary.netMs)} · fond {formatDuration(settings.dailyNetHours * 3_600_000)}
        </span>
      </div>

      <Timeline entries={todayEntries} settings={settings} now={now} />

      <div className="section">
        <span className="label">Projekt</span>
        <div className="pills">
          {activeProjects.map((x) => {
            const on = x.id === projectId
            return (
              <button key={x.id} className={`pill ${on ? 'pill--on' : ''}`} aria-pressed={on} onClick={() => setProjectId(on ? null : x.id)}>
                <span className="dot" style={{ background: on ? 'var(--on-ink)' : x.color }} />{x.name}
              </button>
            )
          })}
        </div>
      </div>

      <div className="section">
        <span className="label">Pracoviště</span>
        <div className="pills">
          {activeWorkplaces.map((x) => (
            <button key={x.id} className={`pill ${x.id === workplaceId ? 'pill--on' : ''}`} aria-pressed={x.id === workplaceId} onClick={() => setWorkplaceId(x.id)}>
              {x.name}
            </button>
          ))}
        </div>
      </div>

      <NoteField value={note} onChange={setNote} />

      {lastEnd ? (
        <>
          {/* Dnes už je záznam → navázat přesně na jeho konec, bez hlídání minut */}
          <button className="btn-main" disabled={!ready || lastEndFuture} onClick={() => start(lastEnd)}>
            Pracovně navázat od {formatClock(lastEnd)}
          </button>
          {lastEndFuture ? (
            <span className="hint start-alt">Navázat půjde od {formatClock(lastEnd)}, kdy končí poslední záznam.</span>
          ) : (
            now.getTime() - lastEnd.getTime() >= 60_000 && (
              <button className="sheet__secondary start-alt" disabled={!ready} onClick={() => start()}>
                Začít až teď ({formatClock(now)})
              </button>
            )
          )}
        </>
      ) : (
        <button className="btn-main" disabled={!ready} onClick={() => start()}>
          Začít pracovat
        </button>
      )}

      {hasEntriesToday && (
        <EntryList entries={todayEntries} projects={projectMap} workplaces={workplaceMap} totalMs={summary.netMs} onEdit={setEditing} />
      )}

      <Toast toast={toast} onClose={closeToast} />
      {editSheet}
    </main>
  )
}
