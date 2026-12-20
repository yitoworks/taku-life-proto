import type { MouseEvent, PointerEvent } from 'react'

export function useInstantTap(onTap: () => void) {
  return {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (!event.isPrimary) return
      event.preventDefault()
      event.stopPropagation()
      onTap()
    },
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      event.stopPropagation()
    },
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
    },
  }
}
