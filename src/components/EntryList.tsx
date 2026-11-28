import type { Entry, EntryType, Project, Workplace } from '../db/db'
import { formatClock, formatDuration } from '../lib/time'

export const TYPE_LABELS: Record<EntryType, string> = {
  work: 'Práce', vacation: 'Dovolená', doctor: 'Lékař', sick: 'Nemoc', comp_leave: 'Náhradní volno',
}

/** Seznam záznamů dne: řádky oddělené linkou, název projektu, pod ním štítek a poznámka. */
export function EntryList({ entries, projects, workplaces, totalMs }: {
  entries: Entry[]
  projects: Map<number, Project>
  workplaces: Map<number, Workplace>
  totalMs: number
}) {
  const sorted = [...entries].sort((a, b) => a.start.getTime() - b.start.getTime())
  return (
    <section className="entries">
      <div className="entries__head">
        <span className="h2">Dnes</span>
        <span className="entries__total">{formatDuration(totalMs)}</span>
      </div>
      {sorted.map((e) => {
        const p = e.projectId ? projects.get(e.projectId) : undefined
        const w = e.workplaceId ? workplaces.get(e.workplaceId) : undefined
        return (
          <div key={e.id} className="entry">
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
      })}
    </section>
  )
}
