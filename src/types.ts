export type GameMode = 'solo' | 'duel' | 'commander'
export type DuelLayout = 'faceoff' | 'side'
export type Rotation = 0 | 90 | 180 | 270
export type DayNight = 'neither' | 'day' | 'night'
export type ManaColor = 'W' | 'U' | 'B' | 'R' | 'G' | 'C'
export type EliminationReason = 'life' | 'commander' | 'poison' | 'manual'

export type NumericCounter =
  | 'poison'
  | 'energy'
  | 'experience'
  | 'rad'
  | 'commanderTax'
  | 'storm'
  | 'speed'
  | 'ring'

export type FlagCounter = 'monarch' | 'initiative' | 'citysBlessing'

export interface ManaPool {
  W: number
  U: number
  B: number
  R: number
  G: number
  C: number
}

export interface CommanderDamage {
  primary: number
  partner: number
}

export interface SeatTheme {
  id: string
  name: string
  bg: string
  accent: string
  ink: string
}

export interface Player {
  id: string
  name: string
  themeId: string
  life: number
  rotation: Rotation
  partners: boolean
  cantLose: boolean
  eliminated: boolean
  eliminationReason: EliminationReason | null
  defeatMessage: string
  commanderDamage: Record<string, CommanderDamage>
  poison: number
  energy: number
  experience: number
  rad: number
  commanderTax: number
  storm: number
  speed: number
  ring: number
  ringBearer: string
  monarch: boolean
  initiative: boolean
  citysBlessing: boolean
  undercityRoom: string | null
  undercityCompleted: number
  soloOpponentPartners: boolean
  mana: ManaPool
}

export type LogKind =
  | 'game_start'
  | 'life'
  | 'commander_damage'
  | 'attack'
  | 'counter'
  | 'flag'
  | 'mana'
  | 'turn'
  | 'elimination'
  | 'revive'
  | 'player'
  | 'table'
  | 'dice'
  | 'first_player'
  | 'heckle'

export interface LogEvent {
  id: string
  at: number
  turn: number
  kind: LogKind
  playerId?: string
  playerName?: string
  relatedId?: string
  summary: string
  detail?: string
  delta?: number
  before?: number
  after?: number
}

export interface Snapshot {
  players: Player[]
  activePlayerId: string | null
  turnNumber: number
  turnStartedAt: number
  dayNight: DayNight
  startedAt: number
  firstPlayerId: string | null
}

export interface Frame {
  event: LogEvent
  snap: Snapshot
}

export interface Settings {
  humor: boolean
  sound: boolean
  dim: boolean
  timerEnabled: boolean
  syncCommanderDamage: boolean
  idleDim: boolean
  wakeLock: boolean
}

export interface SetupPlayer {
  name: string
  themeId: string
  rotation: Rotation
}

export interface GameSetup {
  mode: GameMode
  duelLayout: DuelLayout
  startingLife: number
  players: SetupPlayer[]
}

export interface Award {
  id: string
  title: string
  playerName: string
  detail: string
}

export interface LifePoint {
  at: number
  life: number
}

export interface GameRecord {
  version: 1
  setup: GameSetup
  settings: Settings
  frames: Frame[]
  cursor: number
  finished: boolean
}

export interface ToastItem {
  id: string
  text: string
  tone: 'info' | 'warn' | 'fun' | 'lethal'
}

export const SEAT_THEMES: SeatTheme[] = [
  { id: 'gold', name: '金', bg: '#3a2f16', accent: '#e4c36d', ink: '#fff6dc' },
  { id: 'azure', name: '青', bg: '#13283c', accent: '#73b7ff', ink: '#e8f4ff' },
  { id: 'crimson', name: '紅', bg: '#3b1719', accent: '#ff8585', ink: '#ffeaea' },
  { id: 'jade', name: '緑', bg: '#143222', accent: '#73e0a4', ink: '#e7ffef' },
  { id: 'violet', name: '紫', bg: '#27193c', accent: '#c7a4ff', ink: '#f4ecff' },
  { id: 'silver', name: '銀', bg: '#252a32', accent: '#c9d2de', ink: '#f5f8fb' },
]

export const DEFAULT_DEFEAT_MESSAGES = [
  '墓地から様子を見ています',
  '次のゲームで返すからな',
  'これは練習です（震え声）',
  '卓の神に愛された一日でした',
  'ライフは幻想だった',
]

export const HECKLES = [
  'それマストカウンター！',
  'ヘイト買いすぎ',
  '長考警察です',
  'まだいける',
] as const

export const MANA_COLORS: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C']

export const MANA_LABEL: Record<ManaColor, string> = {
  W: '白',
  U: '青',
  B: '黒',
  R: '赤',
  G: '緑',
  C: '無',
}

export const COUNTER_LABEL: Record<NumericCounter, string> = {
  poison: '毒',
  energy: 'エネルギー',
  experience: '経験',
  rad: 'ラド',
  commanderTax: '統率者税',
  storm: 'ストーム',
  speed: 'スピード',
  ring: '指輪',
}

export const FLAG_LABEL: Record<FlagCounter, string> = {
  monarch: '統治者',
  initiative: 'イニシアチブ',
  citysBlessing: '都市の祝福',
}

export interface CombatMods {
  commander: boolean
  lifelink: boolean
  infect: boolean
}

export const EMPTY_COMBAT_MODS: CombatMods = {
  commander: false,
  lifelink: false,
  infect: false,
}
