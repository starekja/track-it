import { useState } from 'react'
import type { Project, Workplace } from '../db/db'
import { Sheet } from './Sheet'

/** Flow 2: přepnutí projektu – dialog s poznámkou pro nový záznam, Potvrdit / Zrušit. */
export function SwitchSheet({ from, to, workplace, onConfirm, onCancel }: {
  from?: Project
  to: Project
  workplace?: Workplace
  onConfirm: (note: string) => void
  onCancel: () => void
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <Sheet labelId="switch-title" onClose={onCancel} title={<span className="sheet__project"><span className="dot" style={{ background: to.color }} />{to.name}</span>}>
      <p className="sheet__text">
        {from ? `${from.name} skončí teď` : 'Současný záznam skončí teď'} a začne {to.name}{workplace ? ` · ${workplace.name}` : ''}.
      </p>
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
      <button className="btn-main" disabled={busy} onClick={() => { setBusy(true); onConfirm(note) }}>Potvrdit</button>
      <button className="sheet__secondary" onClick={onCancel}>Zrušit</button>
    </Sheet>
  )
}
