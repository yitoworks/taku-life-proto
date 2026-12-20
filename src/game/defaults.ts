import type {
  DuelLayout,
  FourLayout,
  GameMode,
  GameSetup,
  ManaPool,
  Player,
  Settings,
  SetupPlayer,
  Snapshot,
} from '../types'
import { DEFAULT_DEFEAT_MESSAGES, SEAT_THEMES } from '../types'
import { uid } from './ids'
import { defaultRotation } from './layout'
import { SOLO_OPPONENT_ID } from './mechanics'

export { defaultRotation }

export const DEFAULT_SETTINGS: Settings = {
  humor: true,
  sound: true,
  dim: false,
  syncCommanderDamage: true,
  idleDim: true,
  wakeLock: true,
  turnTracking: false,
}

export function emptyMana(): ManaPool {
  return { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }
}

export function defaultSetup(mode: GameMode = 'commander', count = 4): GameSetup {
  const duelLayout: DuelLayout = 'faceoff'
  const fourLayout: FourLayout = 'landscape'
  const playerCount = mode === 'solo' ? 1 : mode === 'duel' ? 2 : count
  const players: SetupPlayer[] = Array.from({ length: playerCount }, (_, i) => ({
    name: mode === 'solo' ? '自分' : `プレイヤー${i + 1}`,
    themeId: SEAT_THEMES[i % SEAT_THEMES.length].id,
    rotation: defaultRotation(mode, duelLayout, i, playerCount, fourLayout),
  }))
  return {
    mode,
    duelLayout,
    fourLayout,
    startingLife: mode === 'commander' ? 40 : 20,
    players,
  }
}

export function createPlayers(setup: GameSetup): Player[] {
  const ids = setup.players.map(() => uid('p'))
  return setup.players.map((seat, index) => {
    const commanderDamage: Player['commanderDamage'] = {}
    for (const otherId of ids) {
      if (otherId !== ids[index]) {
        commanderDamage[otherId] = { primary: 0, partner: 0 }
      }
    }
    if (setup.mode === 'solo') {
      commanderDamage[SOLO_OPPONENT_ID] = { primary: 0, partner: 0 }
    }
    return {
      id: ids[index],
      name: seat.name.trim() || `プレイヤー${index + 1}`,
      themeId: seat.themeId,
      life: setup.startingLife,
      rotation: seat.rotation,
      partners: false,
      cantLose: false,
      eliminated: false,
      eliminationReason: null,
      defeatMessage: DEFAULT_DEFEAT_MESSAGES[index % DEFAULT_DEFEAT_MESSAGES.length],
      commanderDamage,
      poison: 0,
      energy: 0,
      experience: 0,
      rad: 0,
      commanderTax: 0,
      storm: 0,
      speed: 0,
      ring: 0,
      ringBearer: '',
      monarch: false,
      initiative: false,
      citysBlessing: false,
      undercityRoom: null,
      undercityCompleted: 0,
      soloOpponentPartners: false,
      mana: emptyMana(),
    }
  })
}

export function createSnapshot(setup: GameSetup, now = Date.now()): Snapshot {
  const players = createPlayers(setup)
  return {
    players,
    dayNight: 'neither',
    startedAt: now,
    firstPlayerId: null,
    activePlayerId: players[0]?.id ?? null,
    turnNumber: 1,
    turnStartedAt: now,
  }
}

export function themeOf(themeId: string) {
  return SEAT_THEMES.find((t) => t.id === themeId) ?? SEAT_THEMES[0]
}

export function cloneSnapshot(snap: Snapshot): Snapshot {
  return structuredClone(snap)
}
