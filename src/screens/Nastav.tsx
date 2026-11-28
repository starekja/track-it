import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react'
import { db } from '../db/db'
import { FormBar } from '../components/FormBar'
import { PlusIcon } from '../components/TabBar'
import { go } from '../router'
import { BackupSection, WorkHoursSection } from './NastavSections'

interface Item { id: number; name: string; archived: boolean; color?: string }

function ItemList({ items, empty, addLabel, onOpen, onAdd }: {
  items: Item[] | undefined
  empty: string
  addLabel: string
  onOpen: (id: number) => void
  onAdd: () => void
}) {
  const [showArchived, setShowArchived] = useState(false)
  if (!items) return null
  const active = items.filter((i) => !i.archived)
  const archived = items.filter((i) => i.archived)

  const row = (i: Item) => (
    <button key={i.id} className={`row ${i.archived ? 'row--archived' : ''}`} onClick={() => onOpen(i.id)}>
      {i.color && <span className="dot" style={{ background: i.color }} />}
      <span className="row__main"><span className="row__name">{i.name}</span></span>
      {i.archived && <span className="tag">Archivováno</span>}
      <ChevronRight size={20} strokeWidth={1.5} color="var(--ink-muted)" />
    </button>
  )

  return (
    <div className="list">
      {active.length === 0 && <div className="row muted">{empty}</div>}
      {active.map(row)}
      <button className="row row--add" onClick={onAdd}>
        <PlusIcon size={18} />
        <span className="row__main">{addLabel}</span>
      </button>
      {archived.length > 0 && (
        <>
          <button className="row row--add" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
            <span className="row__main">Archivované ({archived.length})</span>
            {showArchived ? <ChevronDown size={20} strokeWidth={1.5} /> : <ChevronRight size={20} strokeWidth={1.5} />}
          </button>
          {showArchived && archived.map(row)}
        </>
      )}
    </div>
  )
}

export function Nastav() {
  const projects = useLiveQuery(() => db.projects.orderBy('name').toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())

  return (
    <main className="screen screen--full">
      <FormBar
        left={<button className="text-btn" onClick={() => go('/')}><ChevronLeft size={20} strokeWidth={1.5} />Zpět</button>}
        title="Nastavení"
      />

      <section className="section">
        <h2 className="h2">Projekty</h2>
        <ItemList
          items={projects}
          empty="Zatím žádný projekt"
          addLabel="Přidat projekt"
          onOpen={(id) => go(`/nastav/projekt/${id}`)}
          onAdd={() => go('/nastav/projekt/novy')}
        />
      </section>

      <section className="section">
        <h2 className="h2">Pracoviště</h2>
        <ItemList
          items={workplaces}
          empty="Žádné aktivní pracoviště"
          addLabel="Přidat pracoviště"
          onOpen={(id) => go(`/nastav/pracoviste/${id}`)}
          onAdd={() => go('/nastav/pracoviste/novy')}
        />
      </section>

      <WorkHoursSection />
      <BackupSection />
    </main>
  )
}
