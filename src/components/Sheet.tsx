import type { ReactNode } from 'react'

/** Spodní panel přes ztmavenou obrazovku (stejný styl jako Zapomenutý timer). Klepnutí mimo = zavřít. */
export function Sheet({ title, labelId, onClose, children }: {
  title: ReactNode
  labelId: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelId}>
        <div className="sheet__handle" />
        <h1 id={labelId} className="h1 sheet__title">{title}</h1>
        {children}
      </div>
    </>
  )
}
