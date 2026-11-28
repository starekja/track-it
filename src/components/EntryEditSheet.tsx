import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { db, TYPE_LABELS, type Entry, type Project, type Workplace } from '../db/db'
import { formatClock } from '../lib/time'
import { Sheet } from './Sheet'

/** Rychlá úprava ukončeného záznamu z Pracuj (podržení řádku): pracoviště, poznámka, smazání. */
export function EntryEditSheet({ entry, project, workplaces, onDone, onDeleted }: {
  entry: Entry
  project?: Project
  workplaces: Workplace[]
  onDone: (saved: boolean) => void
  /** Po smazání: dostane kopii záznamu, aby šel vrátit (toast Zpět). */
  onDeleted: (copy: Entry) => void
}) {
  const [workplaceId, setWorkplaceId] = useState(entry.workplaceId)
  const [note, setNote] = useState(entry.note ?? '')
  const isWork = entry.type === 'work'
  const options = workplaces.filter((w) => !w.archived || w.id === entry.workplaceId)
  const name = isWork ? project?.name ?? 'Smazaný projekt' : TYPE_LABELS[entry.type]

  const save = async () => {
    await db.entries.update(entry.id, {
      ...(isWork ? { workplaceId } : {}),
      note: note.trim() || undefined,
      updatedAt: new Date(),
    })
    onDone(true)
  }

  const remove = async () => {
    const copy = { ...entry }
    await db.entries.delete(entry.id)
    onDeleted(copy)
  }

  return (
    <Sheet
      labelId="edit-title"
      onClose={() => onDone(false)}
      action={
        <button className="icon-btn sheet__trash" aria-label="Smazat záznam" onClick={remove}>
          <Trash2 size={22} strokeWidth={1.5} />
        </button>
      }
      title={<span className="sheet__project">{isWork && <span className="dot" style={{ background: project?.color }} />}{name}</span>}
    >
      <p className="sheet__text">{formatClock(entry.start)}–{entry.end ? formatClock(entry.end) : 'teď'}</p>

      {isWork && (
        <div className="section">
          <span className="label">Pracoviště</span>
          <div className="pills">
            {options.map((w) => (
              <button key={w.id} className={`pill ${w.id === workplaceId ? 'pill--on' : ''}`} aria-pressed={w.id === workplaceId} onClick={() => setWorkplaceId(w.id)}>
                {w.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="field">
        <span className="label">Poznámka</span>
        <input
          className="input"
          value={note}
          placeholder="Volitelné"
          enterKeyHint="done"
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        />
      </label>

      <button className="btn-main" onClick={save}>Uložit</button>
      <button className="sheet__secondary" onClick={() => onDone(false)}>Zrušit</button>
    </Sheet>
  )
}
