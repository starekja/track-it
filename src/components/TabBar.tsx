import { go } from '../router'

const ClockIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
  </svg>
)
const CalendarIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" />
  </svg>
)
export const PlusIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export function TabBar({ active }: { active: 'pracuj' | 'analyzuj' | null }) {
  return (
    <nav className="tabbar">
      <div className="tabbar__inner">
        <button className={`tab ${active === 'pracuj' ? 'tab--on' : ''}`} onClick={() => go('/')}>
          <ClockIcon /><span>Pracuj</span><span className="tab__dot" />
        </button>
        <div className="tab-plus-wrap">
          <button className="tab-plus" aria-label="Přidat záznam" onClick={() => go('/pridat')}>
            <PlusIcon />
          </button>
        </div>
        <button className={`tab ${active === 'analyzuj' ? 'tab--on' : ''}`} onClick={() => go('/analyzuj')}>
          <CalendarIcon /><span>Analyzuj</span><span className="tab__dot" />
        </button>
      </div>
    </nav>
  )
}
