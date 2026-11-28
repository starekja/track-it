import { FormBar } from '../components/FormBar'
import { back } from '../router'

export function PridatZaznam() {
  return (
    <main className="screen screen--full">
      <FormBar left={<button className="text-btn" onClick={() => back()}>Zrušit</button>} title="Nový záznam" />
      <p className="placeholder">Ruční záznam přijde ve fázi 4.</p>
    </main>
  )
}
