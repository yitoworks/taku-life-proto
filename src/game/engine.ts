import type {
  DayNight,
  EliminationReason,
  FlagCounter,
  Frame,
  GameSetup,
  LogEvent,
  LogKind,
  ManaColor,
  NumericCounter,
  Player,
  Settings,
  Snapshot,
} from '../types'
import { COUNTER_LABEL, FLAG_LABEL, MANA_LABEL } from '../types'
import { cloneSnapshot, createSnapshot } from './defaults'
import { formatDelta, uid } from './ids'
import { roomById, SOLO_OPPONENT_ID } from './mechanics'

export interface CommitResult {
  snap: Snapshot
  events: LogEvent[]
}

function event(
  snap: Snapshot,
  kind: LogKind,
  summary: string,
  extra: Partial<LogEvent> = {},
): LogEvent {
  return {
    id: uid('e'),
    at: Date.now(),
    turn: snap.turnNumber,
    kind,
    summary,
    ...extra,
  }
}

function playerOf(snap: Snapshot, playerId: string): Player {
  const player = snap.players.find((p) => p.id === playerId)
  if (!player) throw new Error(`missing player ${playerId}`)
  return player
}

export function maxCommanderDamage(player: Player): number {
  let max = 0
  for (const dmg of Object.values(player.commanderDamage)) {
    max = Math.max(max, dmg.primary, dmg.partner)
  }
  return max
}

export function lethalReason(player: Player): EliminationReason | null {
  if (player.cantLose || player.eliminated) return null
  if (player.life <= 0) return 'life'
  if (player.poison >= 10) return 'poison'
  if (maxCommanderDamage(player) >= 21) return 'commander'
  return null
}

function reasonLabel(reason: EliminationReason): string {
  if (reason === 'life') return 'ライフ0以下'
  if (reason === 'poison') return '毒10'
  if (reason === 'commander') return '統率者ダメージ21'
  return '手動'
}

function applyElimination(snap: Snapshot, events: LogEvent[]): void {
  for (const player of snap.players) {
    const reason = lethalReason(player)
    if (!reason) continue
    player.eliminated = true
    player.eliminationReason = reason
    events.push(
      event(snap, 'elimination', `${player.name} が脱落（${reasonLabel(reason)}）`, {
        playerId: player.id,
        playerName: player.name,
        detail: reasonLabel(reason),
      }),
    )
  }
}

function finish(snap: Snapshot, events: LogEvent[]): CommitResult {
  applyElimination(snap, events)
  return { snap, events }
}

export function startGame(setup: GameSetup): Frame {
  const snap = createSnapshot(setup)
  const names = snap.players.map((p) => p.name).join('、')
  return {
    snap,
    event: event(snap, 'game_start', '試合開始', {
      detail: `${setup.mode === 'solo' ? 'ソロ' : setup.mode === 'duel' ? '1v1' : '統率者戦'} · ${setup.startingLife}点 · ${names}`,
    }),
  }
}

export function applyLife(base: Snapshot, playerId: string, delta: number): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  const before = player.life
  player.life = before + delta
  const events = [
    event(snap, 'life', `${player.name} ${formatDelta(delta)} (${before} → ${player.life})`, {
      playerId,
      playerName: player.name,
      delta,
      before,
      after: player.life,
      detail: `${before} → ${player.life}`,
    }),
  ]
  return finish(snap, events)
}

export function applyLifeSet(base: Snapshot, playerId: string, nextLife: number): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  const before = player.life
  player.life = nextLife
  const delta = nextLife - before
  const events = [
    event(snap, 'life', `${player.name} のライフを ${before} から ${nextLife} に直接入力`, {
      playerId,
      playerName: player.name,
      delta,
      before,
      after: nextLife,
      detail: `${before} → ${nextLife}`,
    }),
  ]
  return finish(snap, events)
}

export interface AttackInput {
  attackerId: string
  defenderId: string
  amount: number
  commander: boolean
  lifelink: boolean
  infect: boolean
  partnerSlot: 'primary' | 'partner'
  stealMonarch: boolean
  stealInitiative: boolean
}

function finishAtomic(snap: Snapshot, events: LogEvent[]): CommitResult {
  const elimEvents: LogEvent[] = []
  applyElimination(snap, elimEvents)
  if (events.length === 1 && elimEvents.length > 0) {
    const extra = elimEvents.map((item) => item.summary).join(' · ')
    events[0] = {
      ...events[0],
      summary: `${events[0].summary} · ${extra}`,
      detail: [events[0].detail, extra].filter(Boolean).join(' · '),
    }
    return { snap, events }
  }
  events.push(...elimEvents)
  return { snap, events }
}

export function applyAttack(base: Snapshot, input: AttackInput): CommitResult {
  const snap = cloneSnapshot(base)
  const attacker = playerOf(snap, input.attackerId)
  const defender = playerOf(snap, input.defenderId)
  const amount = Math.max(0, Math.floor(input.amount))
  if (
    amount <= 0 ||
    attacker.eliminated ||
    defender.eliminated ||
    attacker.id === defender.id
  ) {
    return { snap: base, events: [] }
  }

  const tags: string[] = []
  if (input.commander) {
    const track = defender.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 }
    const slot = input.partnerSlot === 'partner' && attacker.partners ? 'partner' : 'primary'
    track[slot] = Math.max(0, track[slot] + amount)
    defender.commanderDamage[attacker.id] = track
    tags.push(slot === 'partner' ? '統率（パートナー）' : '統率')
  }

  if (input.infect) {
    defender.poison = Math.max(0, Math.min(99, defender.poison + amount))
    tags.push('毒')
  } else {
    defender.life -= amount
  }

  if (input.lifelink) {
    attacker.life += amount
    tags.push('絆魂')
  }

  if (input.stealMonarch && defender.monarch) {
    for (const player of snap.players) player.monarch = false
    attacker.monarch = true
    tags.push('統治者奪取')
  }
  if (input.stealInitiative && defender.initiative) {
    for (const player of snap.players) player.initiative = false
    attacker.initiative = true
    tags.push('イニシアチブ奪取')
  }

  const tagText = tags.length > 0 ? `（${tags.join('・')}）` : ''
  const events: LogEvent[] = [
    event(snap, 'attack', `${attacker.name} → ${defender.name} に ${amount}点${tagText}`, {
      playerId: attacker.id,
      playerName: attacker.name,
      relatedId: defender.id,
      delta: amount,
      before: defender.life + (input.infect ? 0 : amount),
      after: defender.life,
      detail: tags.join('・') || '戦闘ダメージ',
    }),
  ]
  return finishAtomic(snap, events)
}

export function applyCommanderDamage(
  base: Snapshot,
  defenderId: string,
  attackerId: string,
  slot: 'primary' | 'partner',
  delta: number,
  settings: Settings,
): CommitResult {
  const snap = cloneSnapshot(base)
  const defender = playerOf(snap, defenderId)
  const attackerName =
    attackerId === SOLO_OPPONENT_ID ? '対戦相手' : playerOf(snap, attackerId).name
  const track = defender.commanderDamage[attackerId] ?? { primary: 0, partner: 0 }
  const before = track[slot]
  const next = Math.max(0, before + delta)
  const applied = next - before
  track[slot] = next
  defender.commanderDamage[attackerId] = track

  const slotLabel = slot === 'partner' ? 'パートナー' : '統率者'
  let lifeNote = ''
  if (settings.syncCommanderDamage && applied !== 0) {
    const lifeBefore = defender.life
    defender.life = lifeBefore - applied
    lifeNote = ` · ライフ ${lifeBefore} → ${defender.life}`
  }

  const events: LogEvent[] = [
    event(
      snap,
      'commander_damage',
      `${defender.name} が ${attackerName} の${slotLabel}から ${formatDelta(applied)} → ${next}${lifeNote}`,
      {
        playerId: defenderId,
        playerName: defender.name,
        relatedId: attackerId,
        delta: applied,
        before,
        after: next,
        detail: `${attackerName} · ${slotLabel}${lifeNote}`,
      },
    ),
  ]

  return finish(snap, events)
}

function counterMax(key: NumericCounter): number {
  if (key === 'speed' || key === 'ring') return 4
  if (key === 'poison') return 99
  return 999
}

export function applyCounter(
  base: Snapshot,
  playerId: string,
  key: NumericCounter,
  delta: number,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  const before = player[key]
  const next = Math.max(0, Math.min(counterMax(key), before + delta))
  player[key] = next
  const events = [
    event(
      snap,
      'counter',
      `${player.name} の${COUNTER_LABEL[key]} ${formatDelta(next - before)} → ${next}`,
      {
        playerId,
        playerName: player.name,
        delta: next - before,
        before,
        after: next,
        detail: COUNTER_LABEL[key],
      },
    ),
  ]
  return finish(snap, events)
}

export function applyMana(
  base: Snapshot,
  playerId: string,
  color: ManaColor,
  delta: number,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  const before = player.mana[color]
  const next = Math.max(0, before + delta)
  player.mana[color] = next
  return {
    snap,
    events: [
      event(
        snap,
        'mana',
        `${player.name} の浮きマナ${MANA_LABEL[color]} ${formatDelta(next - before)} → ${next}`,
        {
          playerId,
          playerName: player.name,
          delta: next - before,
          before,
          after: next,
          detail: MANA_LABEL[color],
        },
      ),
    ],
  }
}

export function applyFlag(
  base: Snapshot,
  playerId: string,
  key: FlagCounter,
  value: boolean,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  if (key === 'monarch' || key === 'initiative') {
    for (const other of snap.players) other[key] = false
  }
  player[key] = value
  return {
    snap,
    events: [
      event(
        snap,
        'flag',
        value
          ? `${player.name} が${FLAG_LABEL[key]}を得た`
          : `${player.name} が${FLAG_LABEL[key]}を失った`,
        { playerId, playerName: player.name, detail: FLAG_LABEL[key] },
      ),
    ],
  }
}

export function applyPartners(base: Snapshot, playerId: string, partners: boolean): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  player.partners = partners
  if (!partners) {
    for (const other of snap.players) {
      const track = other.commanderDamage[playerId]
      if (track) track.partner = 0
    }
  }
  return {
    snap,
    events: [
      event(
        snap,
        'player',
        `${player.name} のパートナーを${partners ? 'オン' : 'オフ'}`,
        { playerId, playerName: player.name },
      ),
    ],
  }
}

export function applyCantLose(base: Snapshot, playerId: string, cantLose: boolean): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  player.cantLose = cantLose
  const events = [
    event(
      snap,
      'player',
      `${player.name} の「敗北しない」を${cantLose ? 'オン' : 'オフ'}`,
      { playerId, playerName: player.name },
    ),
  ]
  if (!cantLose) applyElimination(snap, events)
  return { snap, events }
}

export function applyPlayerMeta(
  base: Snapshot,
  playerId: string,
  patch: Partial<Pick<Player, 'name' | 'themeId' | 'rotation' | 'defeatMessage'>>,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  if (patch.name !== undefined) player.name = patch.name.trim() || player.name
  if (patch.themeId !== undefined) player.themeId = patch.themeId
  if (patch.rotation !== undefined) player.rotation = patch.rotation
  if (patch.defeatMessage !== undefined) {
    player.defeatMessage = patch.defeatMessage.trim() || player.defeatMessage
  }
  return {
    snap,
    events: [
      event(snap, 'player', `${player.name} の席情報を更新`, {
        playerId,
        playerName: player.name,
      }),
    ],
  }
}

export function applyManualElimination(
  base: Snapshot,
  playerId: string,
  eliminated: boolean,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  player.eliminated = eliminated
  player.eliminationReason = eliminated ? 'manual' : null
  return {
    snap,
    events: [
      event(
        snap,
        eliminated ? 'elimination' : 'revive',
        eliminated ? `${player.name} を脱落にした` : `${player.name} を復帰させた`,
        { playerId, playerName: player.name },
      ),
    ],
  }
}

export function applyTurnPass(base: Snapshot): CommitResult {
  const snap = cloneSnapshot(base)
  const living = snap.players.filter((p) => !p.eliminated)
  const currentIndex = Math.max(
    0,
    living.findIndex((p) => p.id === snap.activePlayerId),
  )
  const current = living[currentIndex] ?? snap.players.find((p) => p.id === snap.activePlayerId)
  const elapsed = Date.now() - snap.turnStartedAt
  const next = living[(currentIndex + 1) % Math.max(living.length, 1)]
  for (const player of snap.players) player.storm = 0
  snap.turnNumber += 1
  snap.activePlayerId = next?.id ?? snap.activePlayerId
  snap.turnStartedAt = Date.now()
  const seconds = Math.round(elapsed / 1000)
  return {
    snap,
    events: [
      event(
        snap,
        'turn',
        `${current?.name ?? 'プレイヤー'} がターンを渡した（${seconds}秒）`,
        {
          playerId: current?.id,
          playerName: current?.name,
          detail: `${seconds}`,
          delta: seconds,
          after: snap.turnNumber,
        },
      ),
    ],
  }
}

export function applyDayNight(base: Snapshot, dayNight: DayNight): CommitResult {
  const snap = cloneSnapshot(base)
  snap.dayNight = dayNight
  const label = dayNight === 'day' ? '昼' : dayNight === 'night' ? '夜' : '指定なし'
  return {
    snap,
    events: [event(snap, 'table', `昼夜を「${label}」にした`, { detail: label })],
  }
}

export function applyFirstPlayer(base: Snapshot, playerId: string, how: string): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  snap.firstPlayerId = playerId
  snap.activePlayerId = playerId
  snap.turnStartedAt = Date.now()
  return {
    snap,
    events: [
      event(snap, 'first_player', `先手は ${player.name}（${how}）`, {
        playerId,
        playerName: player.name,
        detail: how,
      }),
    ],
  }
}

export function applyDice(
  base: Snapshot,
  summary: string,
  detail?: string,
): CommitResult {
  const snap = cloneSnapshot(base)
  return {
    snap,
    events: [event(snap, 'dice', summary, { detail })],
  }
}

export function applyHeckle(
  base: Snapshot,
  fromId: string,
  text: string,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, fromId)
  return {
    snap,
    events: [
      event(snap, 'heckle', `${player.name}「${text}」`, {
        playerId: fromId,
        playerName: player.name,
        detail: text,
      }),
    ],
  }
}

export function applyRingBearer(base: Snapshot, playerId: string, ringBearer: string): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  player.ringBearer = ringBearer.trim()
  return {
    snap,
    events: [
      event(
        snap,
        'player',
        player.ringBearer
          ? `${player.name} の指輪所持者を「${player.ringBearer}」にした`
          : `${player.name} の指輪所持者を外した`,
        { playerId, playerName: player.name },
      ),
    ],
  }
}

export function applyUndercityRoom(
  base: Snapshot,
  playerId: string,
  roomId: string | null,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  const room = roomById(roomId)
  player.undercityRoom = roomId
  const summary = room
    ? `${player.name} が地下街の「${room.name}」に進んだ`
    : `${player.name} の地下街進行をリセットした`
  return {
    snap,
    events: [
      event(snap, 'table', summary, {
        playerId,
        playerName: player.name,
        detail: room?.effect,
      }),
    ],
  }
}

export function applyUndercityComplete(base: Snapshot, playerId: string): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  player.undercityRoom = null
  player.undercityCompleted += 1
  return {
    snap,
    events: [
      event(snap, 'table', `${player.name} が地下街を踏破した（${player.undercityCompleted}回）`, {
        playerId,
        playerName: player.name,
        after: player.undercityCompleted,
      }),
    ],
  }
}

export function applySoloOpponentPartners(
  base: Snapshot,
  playerId: string,
  partners: boolean,
): CommitResult {
  const snap = cloneSnapshot(base)
  const player = playerOf(snap, playerId)
  player.soloOpponentPartners = partners
  if (!partners) {
    const track = player.commanderDamage[SOLO_OPPONENT_ID]
    if (track) track.partner = 0
  }
  return {
    snap,
    events: [
      event(
        snap,
        'player',
        `${player.name} の相手パートナー追跡を${partners ? 'オン' : 'オフ'}`,
        { playerId, playerName: player.name },
      ),
    ],
  }
}

export function livingPlayers(snap: Snapshot): Player[] {
  return snap.players.filter((p) => !p.eliminated)
}
