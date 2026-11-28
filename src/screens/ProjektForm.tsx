import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, PROJECT_COLORS } from '../db/db'
import { deleteProject, projectEntryCount, saveProject, setProjectArchived, validateProjectName } from '../db/actions'
import { FormBar } from '../components/FormBar'
import { go } from '../router'

const toList = () => go('/nastav')

export function ProjektForm({ id }: { id?: number }) {
  const project = useLiveQuery(() => (id ? db.projects.get(id) : undefined), [id])
  const entryCount = useLiveQuery(() => (id ? projectEntryCount(id) : 0), [id])
  const usedColors = useLiveQuery(() => db.projects.toArray().then((ps) => ps.map((p) => p.color)))

  const [name, setName] = useState('')
  const [color, setColor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Naplnění formuláře při úpravě
  useEffect(() => {
    if (project) { setName(project.name); setColor(project.color) }
  }, [project])
  // Nový projekt: předvybrat první barvu, kterou ještě nikdo nemá
  useEffect(() => {
    if (!id && color === null && usedColors) {
      setColor(PROJECT_COLORS.find((c) => !usedColors.includes(c)) ?? PROJECT_COLORS[0])
    }
  }, [id, color, usedColors])

  if (id && project === undefined) return null

  const submit = async () => {
    const err = await validateProjectName(name, id)
    if (err) return setError(err)
    await saveProject({ name, color: color ?? PROJECT_COLORS[0] }, id)
    toList()
  }

  const remove = async () => {
    if (!id || !window.confirm(`Smazat projekt „${project?.name}“?`)) return
    try { await deleteProject(id); toList() } catch (e) { setError((e as Error).message) }
  }

  return (
    <main className="screen screen--full">
      <FormBar left={<button className="text-btn" onClick={toList}>Zrušit</button>} title={id ? 'Upravit projekt' : 'Nový projekt'} />

      <label className="field">
        <span className="label">Název</span>
        <input
          className="input"
          value={name}
          placeholder="Např. Haptika"
          autoFocus={!id}
          enterKeyHint="done"
          onChange={(e) => { setName(e.target.value); setError(null) }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
        />
        {error && <span className="error">{error}</span>}
      </label>

      <div className="field">
        <span className="label">Barva</span>
        <div className="swatches" role="radiogroup" aria-label="Barva projektu">
          {PROJECT_COLORS.map((c) => (
            <button
              key={c}
              role="radio"
              aria-checked={color === c}
              aria-label={c}
              className={`swatch ${color === c ? 'swatch--on' : ''}`}
              onClick={() => setColor(c)}
            >
              <span className="dot" style={{ background: c }} />
            </button>
          ))}
        </div>
      </div>

      <div className="actions">
        <button className="btn-main" onClick={submit}>Uložit</button>
        {id && project && (
          <>
            <button className="btn-outline" onClick={async () => { await setProjectArchived(id, !project.archived); toList() }}>
              {project.archived ? 'Obnovit z archivu' : 'Archivovat'}
            </button>
            {entryCount === 0 ? (
              <button className="btn-outline btn-danger" onClick={remove}>Smazat</button>
            ) : (
              <span className="hint">Projekt má záznamy ({entryCount}), proto ho nejde smazat, jen archivovat. Archivovaný zmizí z tlačítek na Pracuj, ale zůstane v historii a exportu.</span>
            )}
          </>
        )}
      </div>
    </main>
  )
}
