import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { saveWorkplace, setWorkplaceArchived, validateWorkplaceName } from '../db/actions'
import { FormBar } from '../components/FormBar'
import { go } from '../router'

const toList = () => go('/nastav')

export function PracovisteForm({ id }: { id?: number }) {
  const workplace = useLiveQuery(() => (id ? db.workplaces.get(id) : undefined), [id])
  const activeCount = useLiveQuery(() => db.workplaces.filter((w) => !w.archived).count())
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { if (workplace) setName(workplace.name) }, [workplace])
  if (id && workplace === undefined) return null

  const submit = async () => {
    const err = await validateWorkplaceName(name, id)
    if (err) return setError(err)
    await saveWorkplace(name, id)
    toList()
  }

  // Aspoň jedno pracoviště musí zůstat aktivní, jinak by nešlo začít pracovat.
  const isLastActive = !!workplace && !workplace.archived && activeCount === 1

  return (
    <main className="screen screen--full">
      <FormBar left={<button className="text-btn" onClick={toList}>Zrušit</button>} title={id ? 'Upravit pracoviště' : 'Nové pracoviště'} />

      <label className="field">
        <span className="label">Název</span>
        <input
          className="input"
          value={name}
          placeholder="Např. Kancelář"
          autoFocus={!id}
          enterKeyHint="done"
          onChange={(e) => { setName(e.target.value); setError(null) }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
        />
        {error && <span className="error">{error}</span>}
      </label>

      <div className="actions">
        <button className="btn-main" onClick={submit}>Uložit</button>
        {id && workplace && (
          <>
            <button
              className="btn-outline"
              disabled={isLastActive}
              style={isLastActive ? { opacity: 0.35 } : undefined}
              onClick={async () => { await setWorkplaceArchived(id, !workplace.archived); toList() }}
            >
              {workplace.archived ? 'Obnovit z archivu' : 'Archivovat'}
            </button>
            {isLastActive && <span className="hint">Poslední aktivní pracoviště nejde archivovat.</span>}
          </>
        )}
      </div>
    </main>
  )
}
