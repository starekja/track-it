import { useCallback, type ReactNode } from 'react'
import { useRoute } from './router'
import { TabBar } from './components/TabBar'
import { Toast } from './components/Toast'
import { Pracuj } from './screens/Pracuj'
import { Analyzuj } from './screens/Analyzuj'
import { PridatZaznam } from './screens/PridatZaznam'
import { Nastav } from './screens/Nastav'
import { ProjektForm } from './screens/ProjektForm'
import { PracovisteForm } from './screens/PracovisteForm'
import { Den } from './screens/Den'
import { UpravitZaznam } from './screens/UpravitZaznam'
import { Export } from './screens/Export'
import { hideToast, useGlobalToast } from './lib/toast'

function screenFor(path: string): { el: ReactNode; tab?: 'pracuj' | 'analyzuj' } {
  let m: RegExpMatchArray | null
  if ((m = path.match(/^\/nastav\/projekt\/(novy|\d+)$/)))
    return { el: <ProjektForm key={path} id={m[1] === 'novy' ? undefined : Number(m[1])} /> }
  if ((m = path.match(/^\/nastav\/pracoviste\/(novy|\d+)$/)))
    return { el: <PracovisteForm key={path} id={m[1] === 'novy' ? undefined : Number(m[1])} /> }
  if ((m = path.match(/^\/den\/(\d{4})-(\d{2})-(\d{2})$/)))
    return { el: <Den key={path} day={new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))} /> }
  if ((m = path.match(/^\/zaznam\/(\d+)(\/pracuj)?$/)))
    return { el: <UpravitZaznam key={path} id={Number(m[1])} from={m[2] ? 'pracuj' : 'den'} /> }
  if ((m = path.match(/^\/export\/(\d{4})-(\d{2})(\/rok)?$/)))
    return { el: <Export key={path} month={new Date(Number(m[1]), Number(m[2]) - 1, 1)} initialPeriod={m[3] ? 'year' : 'month'} /> }
  if (path === '/nastav') return { el: <Nastav /> }
  if (path === '/pridat') return { el: <PridatZaznam /> }
  if (path === '/analyzuj') return { el: <Analyzuj />, tab: 'analyzuj' }
  return { el: <Pracuj />, tab: 'pracuj' }
}

export default function App() {
  const path = useRoute()
  const toast = useGlobalToast()
  const close = useCallback(() => hideToast(), [])
  const { el, tab } = screenFor(path)

  return (
    <>
      {el}
      {tab && <TabBar active={tab} />}
      <Toast toast={toast} onClose={close} low={!tab} />
    </>
  )
}
