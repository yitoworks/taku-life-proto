import type { DuelLayout, FourLayout, GameMode, Rotation } from '../types'

export function layoutClass(mode: string, count: number, duelLayout: string): string {
  if (mode === 'solo' || count === 1) return 'layout-solo'
  if (mode === 'duel' || count === 2) return duelLayout === 'side' ? 'layout-side' : 'layout-faceoff'
  return `layout-cmd-${count}`
}

export function orderedSeats<T>(seats: T[], mode: string, duelLayout: string): T[] {
  if (mode === 'solo' || seats.length <= 2) {
    if (seats.length === 2 && duelLayout !== 'side') return [seats[1], seats[0]]
    return seats
  }
  if (seats.length === 3) return [seats[1], seats[2], seats[0]]
  if (seats.length === 5) return [...seats.slice(2), ...seats.slice(0, 2)]
  const half = Math.ceil(seats.length / 2)
  return [...seats.slice(half), ...seats.slice(0, half)]
}

export function modeForCount(count: number): GameMode {
  if (count <= 1) return 'solo'
  if (count === 2) return 'duel'
  return 'commander'
}

export function defaultLifeForCount(count: number): number {
  return count >= 3 ? 40 : 20
}

export function defaultRotation(
  mode: GameMode,
  layout: DuelLayout,
  index: number,
  count: number,
  fourLayout: FourLayout = 'landscape',
): Rotation {
  if (mode === 'solo' || count <= 1) return 0
  if (mode === 'duel' || count === 2) {
    if (layout === 'faceoff' && index === 1) return 180
    return 0
  }
  if (count === 3) {
    if (index === 0) return 0
    if (index === 1) return 180
    return 180
  }
  if (count === 4) {
    if (fourLayout === 'portrait') return index < 2 ? 0 : 180
    // Landscape table: left column faces left (90), right column faces right (270).
    // orderedSeats puts P3/P4 on the top row and P1/P2 on the bottom row.
    return index % 2 === 0 ? 90 : 270
  }
  if (count === 5) return index < 2 ? 0 : 180
  return index < 3 ? 0 : 180
}

export function nextRotation(rotation: Rotation): Rotation {
  return ((rotation + 90) % 360) as Rotation
}

export function isSidewaysRotation(rotation: Rotation): boolean {
  return rotation === 90 || rotation === 270
}
