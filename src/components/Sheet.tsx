import type { ReactNode } from 'react'

/** Spodní panel přes ztmavenou obrazovku (stejný styl jako Zapomenutý timer). Klepnutí mimo = zavřít. */
export function Sheet({ title, labelId, onClose, action, children }: {
  title: ReactNode
  labelId: string
  onClose: () => void
  /** Volitelná ikona vpravo od nadpisu (např. koš). */
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelId}>
        <div className="sheet__handle" />
        <div className="sheet__titlerow">
          <h1 id={labelId} className="h1 sheet__title">{title}</h1>
          {action}
        </div>
        {children}
      </div>
    </>
  )
}
