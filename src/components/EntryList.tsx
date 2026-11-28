import { TYPE_LABELS, type Entry, type Project, type Workplace } from '../db/db'
import { formatClock, formatDuration } from '../lib/time'
import { useLongPress } from '../lib/useLongPress'

function EntryRow({ entry: e, project: p, workplace: w, onEdit }: {
  entry: Entry
  project?: Project
  workplace?: Workplace
  onEdit?: (e: Entry) => void
}) {
  const editable = !!onEdit && e.end !== null // běžící záznam se takhle neupravuje
  const press = useLongPress(() => onEdit?.(e))
  return (
    <div className={`entry ${editable ? 'entry--editable' : ''}`} {...(editable ? press : {})}>
      <div className="entry__main">
        <span className="entry__name">
          {p && <span className="dot" style={{ background: p.color }} />}
          {e.type === 'work' ? (p?.name ?? 'Smazaný projekt') : TYPE_LABELS[e.type]}
        </span>
        {w && <span className="tag">{w.name}</span>}
        {e.note && <span className="entry__note">{e.note}</span>}
      </div>
      <span className={`entry__time ${e.end ? '' : 'entry__time--running'}`}>
        {formatClock(e.start)}–{e.end ? formatClock(e.end) : 'teď'}
      </span>
    </div>
  )
}

/**
 * Seznam záznamů dne: řádky oddělené linkou, název projektu, pod ním štítek a poznámka.
 * S onEdit jde ukončený záznam podržet a upravit (pracoviště, poznámka).
 */
export function EntryList({ entries, projects, workplaces, totalMs, onEdit }: {
  entries: Entry[]
  projects: Map<number, Project>
  workplaces: Map<number, Workplace>
  totalMs: number
  onEdit?: (e: Entry) => void
}) {
  const sorted = [...entries].sort((a, b) => a.start.getTime() - b.start.getTime())
  const anyEditable = !!onEdit && sorted.some((e) => e.end !== null)
  return (
    <section className="entries">
      <div className="entries__head">
        <span className="h2">Dnes</span>
        <span className="entries__total">{formatDuration(totalMs)}</span>
      </div>
      {sorted.map((e) => (
        <EntryRow
          key={e.id}
          entry={e}
          project={e.projectId ? projects.get(e.projectId) : undefined}
          workplace={e.workplaceId ? workplaces.get(e.workplaceId) : undefined}
          onEdit={onEdit}
        />
      ))}
      {anyEditable && <span className="hint entries__hint">Podrž ukončený záznam a uprav pracoviště nebo poznámku.</span>}
    </section>
  )
}
