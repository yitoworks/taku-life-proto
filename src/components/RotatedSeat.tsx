import type { ReactNode } from 'react'
import type { Rotation } from '../types'

export function RotatedSeat({ rotation, children }: { rotation: Rotation; children: ReactNode }) {
  const swap = rotation === 90 || rotation === 270
  return (
    <div className="seat-cell">
      <div className={`seat-rot r${rotation} ${swap ? 'swap' : ''}`}>{children}</div>
    </div>
  )
}
