import type { Frame, LogEvent, LogKind, Player } from '../types'
import { formatDelta } from './ids'

export type LogCategory = 'all' | 'life' | 'attack' | 'other'
export type LogSort = 'newest' | 'oldest'

export interface LogChip {
  kind: 'value' | 'effect' | 'result'
  text: string
  tone?: 'up' | 'down' | 'neutral' | 'hot'
}

export interface LogPresentation {
  actor: Player | null
  related: Player | null
  chips: LogChip[]
  note: string | null
}

export function logCategory(kind: LogKind): Exclude<LogCategory, 'all'> {
  if (kind === 'life') return 'life'
  if (kind === 'attack' || kind === 'commander_damage') return 'attack'
  return 'other'
}

export function eventInvolvesPlayer(event: LogEvent, playerId: string): boolean {
  return event.playerId === playerId || event.relatedId === playerId
}

function playerById(players: Player[], id?: string): Player | null {
  if (!id) return null
  return players.find((player) => player.id === id) ?? null
}

function signed(delta: number | undefined): string | null {
  if (delta === undefined || delta === 0) return null
  return formatDelta(delta)
}

export function presentLog(frame: Frame): LogPresentation {
  const { event, snap } = frame
  const actor = playerById(snap.players, event.playerId)
  const related = playerById(snap.players, event.relatedId)
  const chips: LogChip[] = []
  let note: string | null = null

  if (event.kind === 'life') {
    const direct = event.summary.includes('直接入力')
    if (direct && event.after !== undefined) {
      chips.push({ kind: 'value', text: `= ${event.after}`, tone: 'neutral' })
    } else if (event.delta !== undefined) {
      chips.push({
        kind: 'value',
        text: formatDelta(event.delta),
        tone: event.delta < 0 ? 'down' : event.delta > 0 ? 'up' : 'neutral',
      })
    }
    if (event.after !== undefined) {
      chips.push({ kind: 'result', text: `→ ${event.after}`, tone: 'neutral' })
    }
  } else if (event.kind === 'attack') {
    const infect = event.detail?.includes('毒') ?? false
    if (event.delta !== undefined) {
      chips.push({
        kind: 'value',
        text: infect ? `毒 +${event.delta}` : formatDelta(-Math.abs(event.delta)),
        tone: 'down',
      })
    }
    if (event.detail?.includes('統率')) chips.push({ kind: 'effect', text: '👑 統率' })
    if (event.detail?.includes('絆魂')) chips.push({ kind: 'effect', text: '❤️ 絆魂' })
    if (infect) chips.push({ kind: 'effect', text: '☠️ 毒' })
    if (event.detail?.includes('統治者')) chips.push({ kind: 'effect', text: '統治者' })
    if (event.detail?.includes('イニシアチブ')) chips.push({ kind: 'effect', text: 'イニシアチブ' })
    if (!infect && event.after !== undefined) {
      chips.push({ kind: 'result', text: `→ ${event.after}`, tone: 'neutral' })
    }
  } else if (event.kind === 'commander_damage') {
    const deltaText = signed(event.delta)
    chips.push({
      kind: 'value',
      text: deltaText ? `統率 ${deltaText}` : `統率 ${event.after ?? 0}`,
      tone: (event.delta ?? 0) > 0 ? 'hot' : 'neutral',
    })
    if (event.after !== undefined) {
      chips.push({ kind: 'result', text: `= ${event.after}`, tone: 'neutral' })
    }
    if (event.detail?.includes('ライフ')) {
      const lifeMatch = event.detail.match(/ライフ\s+(\d+)\s+→\s+(\d+)/)
      if (lifeMatch) chips.push({ kind: 'result', text: `ライフ → ${lifeMatch[2]}`, tone: 'neutral' })
    }
  } else if (event.kind === 'counter' || event.kind === 'mana') {
    const label = event.detail ?? (event.kind === 'mana' ? 'マナ' : 'カウンター')
    const deltaText = signed(event.delta)
    chips.push({
      kind: 'value',
      text: deltaText ? `${label} ${deltaText}` : `${label} ${event.after ?? 0}`,
      tone: (event.delta ?? 0) < 0 ? 'down' : (event.delta ?? 0) > 0 ? 'up' : 'neutral',
    })
    if (event.after !== undefined) {
      chips.push({ kind: 'result', text: `→ ${event.after}`, tone: 'neutral' })
    }
  } else if (event.kind === 'turn' && event.after !== undefined) {
    chips.push({ kind: 'value', text: `ターン ${event.after}`, tone: 'neutral' })
  } else if (event.detail && event.kind !== 'elimination') {
    note = event.detail
  }

  if (
    event.detail &&
    event.kind !== 'life' &&
    event.kind !== 'attack' &&
    event.kind !== 'commander_damage' &&
    event.kind !== 'counter' &&
    event.kind !== 'mana' &&
    event.kind !== 'elimination'
  ) {
    note = event.detail
  }

  return { actor, related, chips, note }
}

export function previewSummary(frame: Frame): string {
  const presented = presentLog(frame)
  const names = [presented.actor?.name, presented.related?.name].filter(Boolean).join(' ⚔️ ')
  const values = presented.chips
    .filter((chip) => chip.kind === 'value')
    .map((chip) => chip.text)
    .join(' ')
  if (names && values) return `${names} ${values}`
  if (names) return `${names} · ${frame.event.summary}`
  return frame.event.summary
}
