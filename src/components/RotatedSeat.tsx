import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Rotation } from '../types'

export function RotatedSeat({
  rotation,
  playerId,
  children,
}: {
  rotation: Rotation
  playerId?: string
  children: ReactNode
}) {
  const cellRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const swap = rotation === 90 || rotation === 270

  useLayoutEffect(() => {
    const el = cellRef.current
    if (!el) return

    const measure = () => {
      const rect = el.getBoundingClientRect()
      setBox((prev) =>
        prev.w === rect.width && prev.h === rect.height ? prev : { w: rect.width, h: rect.height },
      )
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  let style: CSSProperties | undefined
  if (swap && box.w > 0 && box.h > 0) {
    style = {
      width: `${box.h}px`,
      height: `${box.w}px`,
      left: '50%',
      top: '50%',
      right: 'auto',
      bottom: 'auto',
      transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
    }
  }

  return (
    <div ref={cellRef} className="seat-cell" data-player-id={playerId}>
      <div className={`seat-rot r${rotation} ${swap ? 'swap' : ''}`} style={style}>
        {children}
      </div>
    </div>
  )
}
