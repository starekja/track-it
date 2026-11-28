import { haptic } from './haptic'
import { useRef } from 'react'

const HOLD_MS = 500
const MOVE_TOLERANCE = 10 // px – posun prstem (scroll) podržení zruší

/** Podržení prstu (nebo myši) na prvku. Vrací handlery pro onPointer*. */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)

  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    origin.current = null
  }

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return
      origin.current = { x: e.clientX, y: e.clientY }
      timer.current = window.setTimeout(() => {
        timer.current = null
        haptic()
        onLongPress()
      }, HOLD_MS)
    },
    onPointerMove: (e: React.PointerEvent) => {
      const o = origin.current
      if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > MOVE_TOLERANCE) cancel()
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(), // Android/desktop: žádné kontextové menu
  }
}
