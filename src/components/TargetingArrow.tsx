import type { AttackTone } from '../game/combat'

interface Point {
  x: number
  y: number
}

interface TargetingArrowProps {
  origin: Point
  tip: Point
  tone: AttackTone
  locked: boolean
}

const TONES: Record<AttackTone, { stroke: string; glow: string; head: string }> = {
  none: { stroke: '#f7f0dc', glow: '#ffe9b0', head: '#fff6dc' },
  commander: { stroke: '#e4c36d', glow: '#f0d48a', head: '#ffe08a' },
  lifelink: { stroke: '#ff6d7d', glow: '#ff8d9a', head: '#ffb0b8' },
  infect: { stroke: '#3ee89a', glow: '#73e0a4', head: '#b6ffd4' },
  combo: { stroke: '#f0c27a', glow: '#ffb38a', head: '#ffe0b8' },
}

function curveControl(origin: Point, tip: Point): Point {
  const dx = tip.x - origin.x
  const dy = tip.y - origin.y
  const len = Math.hypot(dx, dy)
  const bend = Math.min(56, Math.max(16, len * 0.18))
  const nx = len === 0 ? 0 : -dy / len
  const ny = len === 0 ? 1 : dx / len
  return {
    x: (origin.x + tip.x) / 2 + nx * bend,
    y: (origin.y + tip.y) / 2 + ny * bend,
  }
}

function arrowHead(tip: Point, control: Point, locked: boolean): string {
  const angle = Math.atan2(tip.y - control.y, tip.x - control.x)
  const length = locked ? 24 : 16
  const width = locked ? 16 : 11
  const left = {
    x: tip.x - length * Math.cos(angle) + width * Math.sin(angle),
    y: tip.y - length * Math.sin(angle) - width * Math.cos(angle),
  }
  const right = {
    x: tip.x - length * Math.cos(angle) - width * Math.sin(angle),
    y: tip.y - length * Math.sin(angle) + width * Math.cos(angle),
  }
  return `${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`
}

export function TargetingArrow({ origin, tip, tone, locked }: TargetingArrowProps) {
  const colors = TONES[tone]
  const control = curveControl(origin, tip)
  const path = `M ${origin.x} ${origin.y} Q ${control.x} ${control.y} ${tip.x} ${tip.y}`
  const head = arrowHead(tip, control, locked)
  const filterId = `attack-arrow-glow-${tone}`

  return (
    <svg className={`attack-drag-layer tone-${tone} ${locked ? 'locked' : ''}`} aria-hidden="true">
      <defs>
        <filter id={filterId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation={locked ? 5.5 : 3.5} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        d={path}
        className="attack-arrow-glow"
        stroke={colors.glow}
        filter={`url(#${filterId})`}
      />
      <path d={path} className="attack-arrow-line" stroke={colors.stroke} />
      <circle className="attack-arrow-origin" cx={origin.x} cy={origin.y} r={locked ? 7 : 5} fill={colors.head} />
      {locked ? (
        <circle
          className="attack-arrow-lock"
          cx={tip.x}
          cy={tip.y}
          r="22"
          stroke={colors.stroke}
        />
      ) : null}
      <polygon className="attack-arrow-head" points={head} fill={colors.head} stroke={colors.stroke} />
    </svg>
  )
}
