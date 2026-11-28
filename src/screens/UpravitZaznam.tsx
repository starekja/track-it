import { useLiveQuery } from 'dexie-react-hooks'
import { format, startOfDay } from 'date-fns'
import { db, DEFAULT_SETTINGS } from '../db/db'
import { FormBar } from '../components/FormBar'
import { EntryForm } from '../components/EntryForm'
import { showToast } from '../lib/toast'
import { go } from '../router'

/**
 * Flow 7: úprava záznamu – Uložit / Smazat (s toastem Zpět) / Zrušit.
 * Stejná obrazovka z Analyzuj (návrat na seznam dne) i z Pracuj po podržení (návrat na Pracuj).
 */
export function UpravitZaznam({ id, from = 'den' }: { id: number; from?: 'den' | 'pracuj' }) {
  const entry = useLiveQuery(() => db.entries.get(id).then((e) => e ?? null), [id])
  const settings = useLiveQuery(() => db.settings.get('settings')) ?? DEFAULT_SETTINGS
  const projects = useLiveQuery(() => db.projects.toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())

  if (entry === undefined || !projects || !workplaces) return <main className="screen screen--full" />
  if (entry === null) {
    return (
      <main className="screen screen--full">
        <FormBar left={<button className="text-btn" onClick={() => go(from === 'pracuj' ? '/' : '/analyzuj')}>Zpět</button>} title="Záznam" />
        <p className="muted">Záznam neexistuje.</p>
      </main>
    )
  }

  const day = startOfDay(entry.start)
  const dayPath = from === 'pracuj' ? '/' : `/den/${format(day, 'yyyy-MM-dd')}`

  const remove = async () => {
    const copy = { ...entry }
    await db.entries.delete(entry.id)
    go(dayPath)
    showToast('Záznam smazán', () => { db.entries.add(copy) })
  }

  return (
    <main className="screen screen--full">
      <FormBar left={<button className="text-btn" onClick={() => go(dayPath)}>Zrušit</button>} title="Upravit záznam" />
      <EntryForm
        day={day}
        initial={entry}
        settings={settings}
        projects={[...projects].sort((a, b) => a.name.localeCompare(b.name, 'cs'))}
        workplaces={workplaces}
        submitLabel="Uložit změny"
        onSaved={() => { go(dayPath); showToast('Záznam upraven') }}
      />
      <button className="btn-outline btn-danger" onClick={remove}>Smazat záznam</button>
    </main>
  )
}
