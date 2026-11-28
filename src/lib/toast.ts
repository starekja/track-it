import { useEffect, useState } from 'react'
import type { ToastData } from '../components/Toast'

// Globální toast: přežije přechod mezi obrazovkami (např. smazání záznamu → seznam dne).
let current: ToastData | null = null
const listeners = new Set<(t: ToastData | null) => void>()

export function showToast(text: string, onUndo?: () => void) {
  current = { id: Date.now(), text, onUndo }
  listeners.forEach((l) => l(current))
}

export function hideToast() {
  current = null
  listeners.forEach((l) => l(null))
}

export function useGlobalToast() {
  const [t, setT] = useState(current)
  useEffect(() => {
    listeners.add(setT)
    return () => { listeners.delete(setT) }
  }, [])
  return t
}
