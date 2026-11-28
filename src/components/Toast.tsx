import { useEffect } from 'react'

export interface ToastData {
  id: number
  text: string
  onUndo?: () => void
}

export const UNDO_MS = 5000

/** Toast nad spodní lištou s volbou „Zpět“. Po 5 s zmizí. */
export function Toast({ toast, onClose, low = false }: { toast: ToastData | null; onClose: () => void; low?: boolean }) {
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(onClose, UNDO_MS)
    return () => window.clearTimeout(t)
  }, [toast, onClose])

  if (!toast) return null
  return (
    <div className={`toast ${low ? 'toast--low' : ''}`} role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.onUndo && (
        <button className="toast__undo" onClick={() => { toast.onUndo?.(); onClose() }}>Zpět</button>
      )}
    </div>
  )
}
