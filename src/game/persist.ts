import type { DayNight, GameRecord, Player, Settings, Snapshot } from '../types'
import { DEFAULT_SETTINGS, emptyMana } from './defaults'
import { SOLO_OPPONENT_ID } from './mechanics'

const GAME_KEY = 'taku-life:game:v1'
const SETTINGS_KEY = 'taku-life:settings:v1'

function normalizeSettings(raw: Partial<Settings> | null | undefined): Settings {
  return {
    humor: raw?.humor ?? DEFAULT_SETTINGS.humor,
    sound: raw?.sound ?? DEFAULT_SETTINGS.sound,
    dim: raw?.dim ?? DEFAULT_SETTINGS.dim,
    syncCommanderDamage: raw?.syncCommanderDamage ?? DEFAULT_SETTINGS.syncCommanderDamage,
    idleDim: raw?.idleDim ?? DEFAULT_SETTINGS.idleDim,
    wakeLock: raw?.wakeLock ?? DEFAULT_SETTINGS.wakeLock,
    turnTracking: raw?.turnTracking ?? DEFAULT_SETTINGS.turnTracking,
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return normalizeSettings(JSON.parse(raw) as Partial<Settings>)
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

function normalizeDayNight(value: unknown): DayNight {
  if (value === 'day' || value === 'night' || value === 'neither') return value
  return 'neither'
}

function normalizeSnapshot(snap: Snapshot | null | undefined, solo: boolean): Snapshot | null {
  if (!snap || !Array.isArray(snap.players) || snap.players.length === 0) return null
  return {
    players: snap.players.map((player) => normalizePlayer(player, solo)),
    dayNight: normalizeDayNight(snap.dayNight),
    startedAt: typeof snap.startedAt === 'number' ? snap.startedAt : Date.now(),
    firstPlayerId: snap.firstPlayerId ?? null,
    activePlayerId: snap.activePlayerId ?? snap.players[0]?.id ?? null,
    turnNumber: typeof snap.turnNumber === 'number' && snap.turnNumber > 0 ? snap.turnNumber : 1,
    turnStartedAt:
      typeof snap.turnStartedAt === 'number'
        ? snap.turnStartedAt
        : typeof snap.startedAt === 'number'
          ? snap.startedAt
          : Date.now(),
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
    const frames = parsed.frames.map((frame) => {
      const snap = normalizeSnapshot(frame?.snap, solo)
      if (!snap || !frame?.event) return null
      return { ...frame, snap }
    })
    if (frames.some((frame) => frame === null)) return null
    const cursor = Math.max(0, Math.min(parsed.cursor ?? 0, frames.length - 1))
    return {
      ...parsed,
      setup: {
        mode: parsed.setup?.mode ?? 'commander',
        duelLayout: parsed.setup?.duelLayout === 'side' ? 'side' : 'faceoff',
        startingLife: parsed.setup?.startingLife ?? 40,
        players: parsed.setup?.players ?? [],
        fourLayout: parsed.setup?.fourLayout === 'portrait' ? 'portrait' : 'landscape',
      },
      settings: normalizeSettings(parsed.settings),
      frames: frames as GameRecord['frames'],
      cursor,
      finished: !!parsed.finished,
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
