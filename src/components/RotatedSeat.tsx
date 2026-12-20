import type { ReactNode } from 'react'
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
  const swap = rotation === 90 || rotation === 270
  return (
    <div className="seat-cell" data-player-id={playerId}>
      <div className={`seat-rot r${rotation} ${swap ? 'swap' : ''}`}>{children}</div>
    </div>
  )
}
