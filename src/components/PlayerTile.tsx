import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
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
import type { GameMode, Player } from '../types'
import { HECKLES, MANA_COLORS } from '../types'

type ThreatEdit =
  | { kind: 'poison' }
  | { kind: 'commander'; attackerId: string; slot: 'primary' | 'partner' }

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
  onAdjustPoison: (delta: number) => void
  onAdjustCommander: (attackerId: string, slot: 'primary' | 'partner', delta: number) => void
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
  onAdjustPoison,
  onAdjustCommander,
}: PlayerTileProps) {
  const theme = themeOf(player.themeId)
  const minus = useInstantTap(() => onNudge(-1))
  const plus = useInstantTap(() => onNudge(1))
  const manaShown = MANA_COLORS.filter((color) => player.mana[color] > 0)
  const room = roomById(player.undercityRoom)
  const interactive = !readOnly && !detailOpen
  const tileRef = useRef<HTMLElement>(null)
  const [editing, setEditing] = useState<ThreatEdit | null>(null)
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

  const editingLive =
    !!editing &&
    !readOnly &&
    !detailOpen &&
    !player.eliminated &&
    (editing.kind === 'poison'
      ? player.poison > 0
      : commanderValueOf(player, editing.attackerId, editing.slot) > 0)
  const activeEdit = editingLive ? editing : null
  const editingThreat: CommanderThreat | null =
    activeEdit?.kind === 'commander'
      ? (threats.find(
          (threat) => threat.attackerId === activeEdit.attackerId && threat.slot === activeEdit.slot,
        ) ?? {
          attackerId: activeEdit.attackerId,
          attackerName:
            tablePlayers.find((item) => item.id === activeEdit.attackerId)?.name ?? '対戦相手',
          themeId: tablePlayers.find((item) => item.id === activeEdit.attackerId)?.themeId ?? 'silver',
          slot: activeEdit.slot,
          value: commanderValueOf(player, activeEdit.attackerId, activeEdit.slot),
        })
      : null
  const editingValue =
    activeEdit?.kind === 'poison' ? player.poison : editingThreat ? editingThreat.value : 0

  useEffect(() => {
    if (!activeEdit || readOnly) return
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('[data-threat-stepper]')) return
      if (tileRef.current?.contains(target) && target.closest('[data-threat-chip]')) return
      setEditing(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [activeEdit, readOnly])

  const openPoison = () => {
    setEditing((current) => (current?.kind === 'poison' ? null : { kind: 'poison' }))
  }

  const openCommander = (threat: CommanderThreat) => {
    setEditing((current) =>
      current?.kind === 'commander' &&
      current.attackerId === threat.attackerId &&
      current.slot === threat.slot
        ? null
        : { kind: 'commander', attackerId: threat.attackerId, slot: threat.slot },
    )
  }

  const adjustEditing = (delta: number) => {
    if (!activeEdit) return
    if (activeEdit.kind === 'poison') {
      const next = Math.max(0, player.poison + delta)
      onAdjustPoison(delta)
      if (next <= 0) setEditing(null)
      return
    }
    const current = commanderValueOf(player, activeEdit.attackerId, activeEdit.slot)
    const next = Math.max(0, current + delta)
    onAdjustCommander(activeEdit.attackerId, activeEdit.slot, delta)
    if (next <= 0) setEditing(null)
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
        className={`threat-chip poison ${tone} ${activeEdit?.kind === 'poison' ? 'on' : ''}`}
        data-threat-chip="poison"
        aria-label={`${player.name} の毒 ${player.poison}`}
        aria-pressed={activeEdit?.kind === 'poison'}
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
    const selected =
      activeEdit?.kind === 'commander' &&
      activeEdit.attackerId === threat.attackerId &&
      activeEdit.slot === threat.slot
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
        className={`threat-chip commander ${tone} ${selected ? 'on' : ''}`}
        data-threat-chip={`${threat.attackerId}-${threat.slot}`}
        style={style}
        aria-label={`${threat.attackerName}${threat.slot === 'partner' ? ' のパートナー' : ''} からの統率者ダメージ ${threat.value}`}
        aria-pressed={selected}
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

  return (
    <article
      ref={tileRef}
      className={`tile ${player.eliminated ? 'down' : ''} ${compact ? 'compact' : ''} ${targeting ? 'targeting' : ''} ${targetable ? 'targetable' : ''} ${dropHover ? 'drop-hover' : ''} ${activeTurn ? 'active-turn' : ''} ${detailOpen ? 'detail-open' : ''} ${readOnly ? 'read-only' : ''}`}
      data-player-id={player.id}
      style={{
        ['--tile-bg' as string]: theme.bg,
        ['--tile-accent' as string]: theme.accent,
        ['--tile-ink' as string]: theme.ink,
      }}
    >
      {detailOpen && detail ? detail : (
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
                    setEditing(null)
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
              {player.energy > 0 ? <span>EN {player.energy}</span> : null}
              {player.experience > 0 ? <span>経験 {player.experience}</span> : null}
              {player.rad > 0 ? <span>ラド {player.rad}</span> : null}
              {player.commanderTax > 0 ? <span>税 {player.commanderTax}</span> : null}
              {player.storm > 0 ? <span>嵐 {player.storm}</span> : null}
              {player.speed > 0 ? (
                <span className={player.speed >= 4 ? 'max' : ''}>
                  {player.speed >= 4 ? '最高速度' : `速度 ${player.speed}`}
                </span>
              ) : null}
              {player.ring > 0 ? <span>指輪 {player.ring}</span> : null}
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

          {activeEdit && interactive && !player.eliminated ? (
            <div
              className={`threat-stepper ${activeEdit.kind === 'poison' ? 'poison' : ''} ${threatTone(editingValue, activeEdit.kind === 'poison' ? 8 : 18, activeEdit.kind === 'poison' ? 10 : 21)}`}
              data-threat-stepper=""
              style={
                editingThreat
                  ? {
                      ['--chip-accent' as string]: themeOf(editingThreat.themeId).accent,
                      ['--chip-bg' as string]: themeOf(editingThreat.themeId).bg,
                    }
                  : undefined
              }
              onPointerDown={stopTileTap}
            >
              <span className="threat-stepper-label">
                {activeEdit.kind === 'poison' ? (
                  <>☠️ 毒</>
                ) : (
                  <>
                    <span aria-hidden="true">👑</span>
                    <i className="chip-dot" />
                    {editingThreat?.slot === 'partner' ? <span className="chip-partner">②</span> : null}
                    <span>{editingThreat?.attackerName}</span>
                  </>
                )}
              </span>
              <button
                type="button"
                aria-label="減らす"
                onPointerDown={stopTileTap}
                onClick={(event) => {
                  event.stopPropagation()
                  adjustEditing(-1)
                }}
              >
                −
              </button>
              <strong>{editingValue}</strong>
              <button
                type="button"
                aria-label="増やす"
                onPointerDown={stopTileTap}
                onClick={(event) => {
                  event.stopPropagation()
                  adjustEditing(1)
                }}
              >
                +
              </button>
              <button
                type="button"
                className="threat-stepper-close"
                aria-label="閉じる"
                onPointerDown={stopTileTap}
                onClick={(event) => {
                  event.stopPropagation()
                  setEditing(null)
                }}
              >
                ×
              </button>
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
