import { useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { themeOf } from '../game/defaults'
import { formatDelta } from '../game/ids'
import { roomById } from '../game/mechanics'
import {
  commanderChipValue,
  commanderThreats,
  poisonChipValue,
  type CommanderThreat,
} from '../game/threats'
import { useInstantTap } from '../hooks/useInstantTap'
import type { GameMode, NumericCounter, Player } from '../types'
import { COUNTER_LABEL, HECKLES, MANA_COLORS } from '../types'

type TileCounterKey = Exclude<NumericCounter, 'poison'>

type TempMode =
  | { kind: 'poison' }
  | { kind: 'commander'; attackerId: string; slot: 'primary' | 'partner' }
  | { kind: 'counter'; key: TileCounterKey }

const TILE_COUNTERS: { key: TileCounterKey; chip: string }[] = [
  { key: 'energy', chip: 'EN' },
  { key: 'experience', chip: '経験' },
  { key: 'rad', chip: 'ラド' },
  { key: 'commanderTax', chip: '税' },
  { key: 'storm', chip: '嵐' },
  { key: 'speed', chip: '速度' },
  { key: 'ring', chip: '指輪' },
]

interface PlayerTileProps {
  player: Player
  tablePlayers: Player[]
  mode: GameMode
  displayLife: number
  pendingDelta: number
  humor: boolean
  compact: boolean
  multiplayer: boolean
  targeting: boolean
  targetable: boolean
  dropHover: boolean
  pickMode: boolean
  pickAttacker?: boolean
  readOnly?: boolean
  activeTurn?: boolean
  detailOpen?: boolean
  detail?: ReactNode
  onNudge: (delta: number) => void
  onOpenSheet: () => void
  onOpenKeypad: () => void
  onHeckle: (text: string) => void
  onAttackPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onPickTarget: () => void
  onCancelPick?: () => void
  onAdjustPoison: (delta: number) => void
  onAdjustCommander: (attackerId: string, slot: 'primary' | 'partner', delta: number) => void
  onAdjustCounter: (key: TileCounterKey, delta: number) => void
}

function stopTileTap(event: { stopPropagation: () => void }) {
  event.stopPropagation()
}

function threatTone(value: number, warnAt: number, lethalAt: number): string {
  if (value >= lethalAt) return 'lethal'
  if (value >= warnAt) return 'hot'
  return ''
}

function commanderValueOf(player: Player, attackerId: string, slot: 'primary' | 'partner'): number {
  return player.commanderDamage[attackerId]?.[slot] ?? 0
}

function counterValueOf(player: Player, key: TileCounterKey): number {
  return player[key]
}

export function PlayerTile({
  player,
  tablePlayers,
  mode,
  displayLife,
  pendingDelta,
  humor,
  compact,
  multiplayer,
  targeting,
  targetable,
  dropHover,
  pickMode,
  pickAttacker = false,
  readOnly = false,
  activeTurn = false,
  detailOpen = false,
  detail,
  onNudge,
  onOpenSheet,
  onOpenKeypad,
  onHeckle,
  onAttackPointerDown,
  onPickTarget,
  onCancelPick,
  onAdjustPoison,
  onAdjustCommander,
  onAdjustCounter,
}: PlayerTileProps) {
  const theme = themeOf(player.themeId)
  const manaShown = MANA_COLORS.filter((color) => player.mana[color] > 0)
  const room = roomById(player.undercityRoom)
  const interactive = !readOnly && !detailOpen
  const [tempMode, setTempMode] = useState<TempMode | null>(null)
  const threats = useMemo(
    () => commanderThreats(player, tablePlayers, mode),
    [player, tablePlayers, mode],
  )
  const showPoison = player.poison > 0
  const hasThreats = showPoison || threats.length > 0
  const otherPills =
    player.energy > 0 ||
    player.experience > 0 ||
    player.rad > 0 ||
    player.commanderTax > 0 ||
    player.storm > 0 ||
    player.speed > 0 ||
    player.ring > 0 ||
    player.monarch ||
    player.initiative ||
    player.citysBlessing ||
    !!room ||
    manaShown.length > 0
  const showPills = !player.eliminated && (hasThreats || otherPills)
  const tempBlocked = readOnly || detailOpen || pickMode || player.eliminated
  if (tempBlocked && tempMode) {
    setTempMode(null)
  }
  const tempLive = !!tempMode && !tempBlocked
  const pickLive = pickAttacker && !readOnly && !detailOpen && !player.eliminated

  const tempValue = (() => {
    if (!tempMode) return 0
    if (tempMode.kind === 'poison') return player.poison
    if (tempMode.kind === 'commander') {
      return commanderValueOf(player, tempMode.attackerId, tempMode.slot)
    }
    return counterValueOf(player, tempMode.key)
  })()

  const tempCap =
    tempMode?.kind === 'poison' ? 10 : tempMode?.kind === 'commander' ? 21 : null
  const tempTone =
    tempMode?.kind === 'poison'
      ? threatTone(tempValue, 8, 10)
      : tempMode?.kind === 'commander'
        ? threatTone(tempValue, 18, 21)
        : ''

  const editingThreat: CommanderThreat | null =
    tempMode?.kind === 'commander'
      ? (threats.find(
          (threat) => threat.attackerId === tempMode.attackerId && threat.slot === tempMode.slot,
        ) ?? {
          attackerId: tempMode.attackerId,
          attackerName:
            tablePlayers.find((item) => item.id === tempMode.attackerId)?.name ?? '対戦相手',
          themeId: tablePlayers.find((item) => item.id === tempMode.attackerId)?.themeId ?? 'silver',
          slot: tempMode.slot,
          value: commanderValueOf(player, tempMode.attackerId, tempMode.slot),
        })
      : null

  const adjustTemp = (delta: number) => {
    if (!tempMode) return
    if (tempMode.kind === 'poison') {
      onAdjustPoison(delta)
      return
    }
    if (tempMode.kind === 'commander') {
      onAdjustCommander(tempMode.attackerId, tempMode.slot, delta)
      return
    }
    onAdjustCounter(tempMode.key, delta)
  }

  const minus = useInstantTap(() => {
    if (tempLive) adjustTemp(-1)
    else onNudge(-1)
  })
  const plus = useInstantTap(() => {
    if (tempLive) adjustTemp(1)
    else onNudge(1)
  })

  const openPoison = () => {
    setTempMode({ kind: 'poison' })
  }

  const openCommander = (threat: CommanderThreat) => {
    setTempMode({ kind: 'commander', attackerId: threat.attackerId, slot: threat.slot })
  }

  const openCounter = (key: TileCounterKey) => {
    setTempMode({ kind: 'counter', key })
  }

  const renderPoisonChip = () => {
    if (!showPoison) return null
    const tone = threatTone(player.poison, 8, 10)
    const label = `☠️ ${poisonChipValue(player.poison)}`
    if (readOnly) {
      return (
        <span className={`threat-chip poison ${tone}`} data-threat-chip="poison">
          {label}
        </span>
      )
    }
    return (
      <button
        type="button"
        className={`threat-chip poison ${tone}`}
        data-threat-chip="poison"
        aria-label={`${player.name} の毒 ${player.poison}`}
        onPointerDown={stopTileTap}
        onClick={(event) => {
          event.stopPropagation()
          openPoison()
        }}
      >
        {label}
      </button>
    )
  }

  const renderCommanderChip = (threat: CommanderThreat) => {
    const attackerTheme = themeOf(threat.themeId)
    const tone = threatTone(threat.value, 18, 21)
    const body = (
      <>
        <span aria-hidden="true">👑</span>
        <i className="chip-dot" />
        {threat.slot === 'partner' ? <span className="chip-partner">②</span> : null}
        <span>{commanderChipValue(threat.value)}</span>
      </>
    )
    const style = {
      ['--chip-accent' as string]: attackerTheme.accent,
      ['--chip-bg' as string]: attackerTheme.bg,
    }
    if (readOnly) {
      return (
        <span
          key={`${threat.attackerId}-${threat.slot}`}
          className={`threat-chip commander ${tone}`}
          data-threat-chip={`${threat.attackerId}-${threat.slot}`}
          style={style}
        >
          {body}
        </span>
      )
    }
    return (
      <button
        key={`${threat.attackerId}-${threat.slot}`}
        type="button"
        className={`threat-chip commander ${tone}`}
        data-threat-chip={`${threat.attackerId}-${threat.slot}`}
        style={style}
        aria-label={`${threat.attackerName}${threat.slot === 'partner' ? ' のパートナー' : ''} からの統率者ダメージ ${threat.value}`}
        onPointerDown={stopTileTap}
        onClick={(event) => {
          event.stopPropagation()
          openCommander(threat)
        }}
      >
        {body}
      </button>
    )
  }

  const renderCounterChip = (key: TileCounterKey, chip: string) => {
    const value = counterValueOf(player, key)
    if (value <= 0) return null
    const maxed = key === 'speed' && value >= 4
    const label = maxed ? '最高速度' : `${chip} ${value}`
    if (readOnly) {
      return (
        <span key={key} className={maxed ? 'max' : ''} data-counter-chip={key}>
          {label}
        </span>
      )
    }
    return (
      <button
        key={key}
        type="button"
        className={`counter-chip ${maxed ? 'max' : ''}`}
        data-counter-chip={key}
        aria-label={`${player.name} の${COUNTER_LABEL[key]} ${value}`}
        onPointerDown={stopTileTap}
        onClick={(event) => {
          event.stopPropagation()
          openCounter(key)
        }}
      >
        {label}
      </button>
    )
  }

  const tileClass = `tile ${player.eliminated ? 'down' : ''} ${compact ? 'compact' : ''} ${targeting ? 'targeting' : ''} ${targetable ? 'targetable' : ''} ${dropHover ? 'drop-hover' : ''} ${activeTurn ? 'active-turn' : ''} ${detailOpen ? 'detail-open' : ''} ${readOnly ? 'read-only' : ''} ${tempLive ? 'temp-mode' : ''} ${pickLive ? 'temp-mode pick-attack' : ''}`

  const tileStyle = {
    ['--tile-bg' as string]: theme.bg,
    ['--tile-accent' as string]: theme.accent,
    ['--tile-ink' as string]: theme.ink,
  }

  const tempIdentity = (() => {
    if (!tempMode) return null
    if (tempMode.kind === 'poison') {
      return (
        <span className="temp-id poison">
          <span aria-hidden="true">☠️</span>
          <span>毒</span>
        </span>
      )
    }
    if (tempMode.kind === 'commander' && editingThreat) {
      const attackerTheme = themeOf(editingThreat.themeId)
      return (
        <span
          className="temp-id commander"
          style={{
            ['--chip-accent' as string]: attackerTheme.accent,
            ['--chip-bg' as string]: attackerTheme.bg,
          }}
        >
          <span aria-hidden="true">👑</span>
          <i className="chip-dot" />
          <span className="temp-id-name">{editingThreat.attackerName}</span>
          {editingThreat.slot === 'partner' ? <span className="chip-partner">②</span> : null}
        </span>
      )
    }
    if (tempMode.kind === 'counter') {
      const chip = TILE_COUNTERS.find((item) => item.key === tempMode.key)?.chip ?? COUNTER_LABEL[tempMode.key]
      return (
        <span className="temp-id counter">
          <span>{chip}</span>
        </span>
      )
    }
    return null
  })()

  return (
    <article
      className={tileClass}
      data-player-id={player.id}
      data-temp-mode={
        pickLive ? 'attack-pick' : tempLive && tempMode ? (tempMode.kind === 'counter' ? tempMode.key : tempMode.kind) : undefined
      }
      style={tileStyle}
    >
      {detailOpen && detail ? (
        detail
      ) : pickLive ? (
        <>
          <header className="temp-head">
            <div className="temp-id attack">
              <span aria-hidden="true">⚔️</span>
              <span>攻撃先をタップ</span>
            </div>
          </header>
          <div className="temp-pick">
            <button
              type="button"
              className="temp-cancel"
              aria-label="攻撃先選択をキャンセル"
              onPointerDown={stopTileTap}
              onClick={(event) => {
                event.stopPropagation()
                onCancelPick?.()
              }}
            >
              キャンセル
            </button>
          </div>
        </>
      ) : tempLive && tempMode ? (
        <>
          <button
            type="button"
            className="zone minus"
            aria-label={`${player.name} のカウンターを減らす`}
            {...minus}
          >
            <span>−</span>
          </button>
          <button
            type="button"
            className="zone plus"
            aria-label={`${player.name} のカウンターを増やす`}
            {...plus}
          >
            <span>+</span>
          </button>
          <header className="temp-head">
            {tempIdentity}
            <button
              type="button"
              className="temp-back"
              aria-label="ライフに戻る"
              onPointerDown={stopTileTap}
              onClick={(event) => {
                event.stopPropagation()
                setTempMode(null)
              }}
            >
              ライフに戻る
            </button>
          </header>
          <div className={`temp-readout ${tempTone}`} aria-live="polite">
            <strong className="temp-num">{tempValue}</strong>
            {tempCap !== null ? <span className="temp-cap">/ {tempCap}</span> : null}
            {tempMode.kind === 'counter' && tempMode.key === 'speed' && tempValue >= 4 ? (
              <span className="temp-max">最高速度</span>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {interactive && !player.eliminated && !pickMode ? (
            <>
              <button
                type="button"
                className="zone minus"
                aria-label={`${player.name} のライフを減らす`}
                {...minus}
              >
                <span>−</span>
              </button>
              <button
                type="button"
                className="zone plus"
                aria-label={`${player.name} のライフを増やす`}
                {...plus}
              >
                <span>+</span>
              </button>
            </>
          ) : null}

          {targetable && !readOnly ? (
            <button
              type="button"
              className="target-hit"
              aria-label={`${player.name} を攻撃対象にする`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onPickTarget}
            >
              攻撃先
            </button>
          ) : null}

          <header className="tile-head">
            <div className="tile-who">
              <i className="seat-dot" />
              <strong>{player.name}</strong>
              {player.cantLose ? <em>敗北しない</em> : null}
            </div>
            <div className="tile-actions">
              {readOnly ? null : (
                <button
                  type="button"
                  className="detail-btn"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => {
                    setTempMode(null)
                    onOpenSheet()
                  }}
                >
                  詳細
                </button>
              )}
            </div>
          </header>

          {showPills ? (
            <div className="pills">
              {renderPoisonChip()}
              {threats.map(renderCommanderChip)}
              {TILE_COUNTERS.map(({ key, chip }) => renderCounterChip(key, chip))}
              {player.monarch ? <span>統治者</span> : null}
              {player.initiative ? <span>イニシアチブ</span> : null}
              {player.citysBlessing ? <span>祝福</span> : null}
              {room ? <span>地下街 {room.name}</span> : null}
              {manaShown.map((color) => (
                <span key={color}>
                  {color}
                  {player.mana[color]}
                </span>
              ))}
            </div>
          ) : null}

          {!player.eliminated ? (
            <div className="life-readout" aria-live="polite">
              {readOnly ? (
                <strong className="life-num">{displayLife}</strong>
              ) : (
                <button
                  type="button"
                  className="life-num"
                  aria-label={`${player.name} のライフを数字で入力`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    onOpenKeypad()
                  }}
                >
                  {displayLife}
                </button>
              )}
              {pendingDelta !== 0 ? (
                <span className={`life-delta ${pendingDelta < 0 ? 'down' : 'up'}`}>{formatDelta(pendingDelta)}</span>
              ) : null}
            </div>
          ) : null}

          {interactive && !player.eliminated && multiplayer && !pickMode ? (
            <div
              className="combat-bar"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="attack-handle"
                data-attack-origin={player.id}
                aria-label={`${player.name} の攻撃。ドラッグするかタップして対象を選ぶ`}
                onPointerDown={onAttackPointerDown}
              >
                <span aria-hidden="true">⚔️</span>
                <span>攻撃</span>
              </button>
            </div>
          ) : null}

          {player.eliminated ? (
            <div className="defeat">
              <p>{humor ? player.defeatMessage : '脱落'}</p>
              {humor && !readOnly ? (
                <div className="heckles">
                  {HECKLES.map((text) => (
                    <button key={text} type="button" onClick={() => onHeckle(text)}>
                      {text}
                    </button>
                  ))}
                </div>
              ) : null}
              {readOnly ? null : (
                <button type="button" className="ghost-btn" onClick={onOpenSheet}>
                  詳細を開く
                </button>
              )}
            </div>
          ) : null}
        </>
      )}
    </article>
  )
}
