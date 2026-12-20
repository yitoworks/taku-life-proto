import type { GameRecord, Player, Settings, Snapshot } from '../types'
import { DEFAULT_SETTINGS, emptyMana } from './defaults'
import { SOLO_OPPONENT_ID } from './mechanics'

const GAME_KEY = 'taku-life:game:v1'
const SETTINGS_KEY = 'taku-life:settings:v1'

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

function normalizePlayer(player: Player, solo: boolean): Player {
  const commanderDamage = { ...(player.commanderDamage ?? {}) }
  if (solo && !commanderDamage[SOLO_OPPONENT_ID]) {
    commanderDamage[SOLO_OPPONENT_ID] = { primary: 0, partner: 0 }
  }
  return {
    ...player,
    ringBearer: player.ringBearer ?? '',
    undercityRoom: player.undercityRoom ?? null,
    undercityCompleted: player.undercityCompleted ?? 0,
    soloOpponentPartners: player.soloOpponentPartners ?? false,
    commanderDamage,
    mana: { ...emptyMana(), ...player.mana },
  }
}

function normalizeSnapshot(snap: Snapshot, solo: boolean): Snapshot {
  return {
    ...snap,
    players: snap.players.map((player) => normalizePlayer(player, solo)),
  }
}

export function loadGame(): GameRecord | null {
  try {
    const raw = localStorage.getItem(GAME_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as GameRecord
    if (parsed.version !== 1 || !Array.isArray(parsed.frames) || parsed.frames.length === 0) {
      return null
    }
    const solo = parsed.setup?.mode === 'solo'
    return {
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      frames: parsed.frames.map((frame) => ({
        ...frame,
        snap: normalizeSnapshot(frame.snap, solo),
      })),
    }
  } catch {
    return null
  }
}

export function saveGame(record: GameRecord): void {
  localStorage.setItem(GAME_KEY, JSON.stringify(record))
}

export function clearGame(): void {
  localStorage.removeItem(GAME_KEY)
}
