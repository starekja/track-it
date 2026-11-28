import { useRoute } from './router'
import { TabBar } from './components/TabBar'
import { Pracuj } from './screens/Pracuj'
import { Analyzuj } from './screens/Analyzuj'
import { PridatZaznam } from './screens/PridatZaznam'
import { Nastav } from './screens/Nastav'
import { ProjektForm } from './screens/ProjektForm'
import { PracovisteForm } from './screens/PracovisteForm'

export default function App() {
  const path = useRoute()

  let m: RegExpMatchArray | null
  if ((m = path.match(/^\/nastav\/projekt\/(novy|\d+)$/)))
    return <ProjektForm key={path} id={m[1] === 'novy' ? undefined : Number(m[1])} />
  if ((m = path.match(/^\/nastav\/pracoviste\/(novy|\d+)$/)))
    return <PracovisteForm key={path} id={m[1] === 'novy' ? undefined : Number(m[1])} />
  if (path === '/nastav') return <Nastav />
  if (path === '/pridat') return <PridatZaznam />
  if (path === '/analyzuj') return <><Analyzuj /><TabBar active="analyzuj" /></>
  return <><Pracuj /><TabBar active="pracuj" /></>
}
