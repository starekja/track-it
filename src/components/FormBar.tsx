import type { ReactNode } from 'react'

/** Hlavička celoobrazovkového formuláře podle mockupu PridatZaznam: vlevo Zrušit/Zpět, uprostřed nadpis. */
export function FormBar({ left, title, right }: { left: ReactNode; title: string; right?: ReactNode }) {
  return (
    <div className="bar">
      <div className="bar__left">{left}</div>
      <span className="bar__title">{title}</span>
      <div className="bar__right">{right}</div>
    </div>
  )
}
