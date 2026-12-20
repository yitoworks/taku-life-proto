import type { PointerEvent, ReactNode } from 'react'
import { themeOf } from '../game/defaults'
import { maxCommanderDamage } from '../game/engine'
import { formatDelta } from '../game/ids'
import { roomById } from '../game/mechanics'
import { useInstantTap } from '../hooks/useInstantTap'
import type { Player } from '../types'
import { HECKLES, MANA_COLORS } from '../types'

interface PlayerTileProps {
  player: Player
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
}

export function PlayerTile({
  player,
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
}: PlayerTileProps) {
  const theme = themeOf(player.themeId)
  const minus = useInstantTap(() => onNudge(-1))
  const plus = useInstantTap(() => onNudge(1))
  const cmdr = maxCommanderDamage(player)
  const manaShown = MANA_COLORS.filter((color) => player.mana[color] > 0)
  const room = roomById(player.undercityRoom)
  const interactive = !readOnly && !detailOpen

  return (
    <article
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
                  onClick={onOpenSheet}
                >
                  詳細
                </button>
              )}
            </div>
          </header>

          {!player.eliminated ? (
            <div className="pills">
              {player.poison > 0 ? <span className={player.poison >= 8 ? 'hot' : ''}>毒 {player.poison}</span> : null}
              {cmdr > 0 ? <span className={cmdr >= 18 ? 'hot' : ''}>統率 {cmdr}</span> : null}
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
