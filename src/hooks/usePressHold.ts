import { useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

export function usePressHold(onTap: () => void, onHold: () => void, holdMs = 420) {
  const timer = useRef<number | null>(null)
  const held = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const active = useRef(false)

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      active.current = true
      held.current = false
      start.current = { x: event.clientX, y: event.clientY }
      clear()
      timer.current = window.setTimeout(() => {
        held.current = true
        onHold()
      }, holdMs)
    },
    onPointerMove: (event: PointerEvent) => {
      if (!start.current) return
      const dx = event.clientX - start.current.x
      const dy = event.clientY - start.current.y
      if (Math.hypot(dx, dy) > 14) {
        clear()
        active.current = false
        start.current = null
      }
    },
    onPointerUp: () => {
      clear()
      if (active.current && !held.current) onTap()
      active.current = false
      start.current = null
    },
    onPointerCancel: () => {
      clear()
      active.current = false
      start.current = null
    },
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  }
}
