import type { PointerEvent } from 'react'
import { themeOf } from '../game/defaults'
import { maxCommanderDamage } from '../game/engine'
import { formatDelta } from '../game/ids'
import { roomById } from '../game/mechanics'
import { useInstantTap } from '../hooks/useInstantTap'
import type { CombatMods, Player } from '../types'
import { HECKLES, MANA_COLORS } from '../types'

interface PlayerTileProps {
  player: Player
  displayLife: number
  pendingDelta: number
  active: boolean
  humor: boolean
  compact: boolean
  multiplayer: boolean
  combatMods: CombatMods
  targeting: boolean
  targetable: boolean
  dropHover: boolean
  pickMode: boolean
  onNudge: (delta: number) => void
  onOpenSheet: () => void
  onOpenKeypad: () => void
  onHeckle: (text: string) => void
  onToggleMod: (key: keyof CombatMods) => void
  onAttackPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onPickTarget: () => void
}

export function PlayerTile({
  player,
  displayLife,
  pendingDelta,
  active,
  humor,
  compact,
  multiplayer,
  combatMods,
  targeting,
  targetable,
  dropHover,
  pickMode,
  onNudge,
  onOpenSheet,
  onOpenKeypad,
  onHeckle,
  onToggleMod,
  onAttackPointerDown,
  onPickTarget,
}: PlayerTileProps) {
  const theme = themeOf(player.themeId)
  const minus = useInstantTap(() => onNudge(-1))
  const plus = useInstantTap(() => onNudge(1))
  const cmdr = maxCommanderDamage(player)
  const manaShown = MANA_COLORS.filter((color) => player.mana[color] > 0)
  const room = roomById(player.undercityRoom)

  return (
    <article
      className={`tile ${active ? 'active' : ''} ${player.eliminated ? 'down' : ''} ${compact ? 'compact' : ''} ${targeting ? 'targeting' : ''} ${targetable ? 'targetable' : ''} ${dropHover ? 'drop-hover' : ''}`}
      data-player-id={player.id}
      style={{
        ['--tile-bg' as string]: theme.bg,
        ['--tile-accent' as string]: theme.accent,
        ['--tile-ink' as string]: theme.ink,
      }}
    >
      {!player.eliminated && !pickMode ? (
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

      {targetable ? (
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
          {!player.eliminated ? (
            <button
              type="button"
              className="keypad-btn"
              aria-label={`${player.name} のライフを数字で入力`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onOpenKeypad}
            >
              123
            </button>
          ) : null}
          <button
            type="button"
            className="detail-btn"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onOpenSheet}
          >
            詳細
          </button>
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
          <span className="life-num">{displayLife}</span>
          {pendingDelta !== 0 ? (
            <span className={`life-delta ${pendingDelta < 0 ? 'down' : 'up'}`}>{formatDelta(pendingDelta)}</span>
          ) : null}
        </div>
      ) : null}

      {!player.eliminated && multiplayer && !pickMode ? (
        <div
          className="combat-bar"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className="attack-handle"
            aria-label={`${player.name} の攻撃。ドラッグするかタップして対象を選ぶ`}
            onPointerDown={onAttackPointerDown}
          >
            <span aria-hidden="true">⚔️</span>
            <span>攻撃</span>
          </button>
          <button
            type="button"
            className={`mod-pill ${combatMods.commander ? 'on' : ''}`}
            aria-pressed={combatMods.commander}
            onClick={() => onToggleMod('commander')}
          >
            👑 統率
          </button>
          <button
            type="button"
            className={`mod-pill ${combatMods.lifelink ? 'on' : ''}`}
            aria-pressed={combatMods.lifelink}
            onClick={() => onToggleMod('lifelink')}
          >
            ❤️ 絆魂
          </button>
          <button
            type="button"
            className={`mod-pill ${combatMods.infect ? 'on' : ''}`}
            aria-pressed={combatMods.infect}
            onClick={() => onToggleMod('infect')}
          >
            ☠️ 毒
          </button>
        </div>
      ) : null}

      {player.eliminated ? (
        <div className="defeat">
          <p>{humor ? player.defeatMessage : '脱落'}</p>
          {humor ? (
            <div className="heckles">
              {HECKLES.map((text) => (
                <button key={text} type="button" onClick={() => onHeckle(text)}>
                  {text}
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" className="ghost-btn" onClick={onOpenSheet}>
            詳細を開く
          </button>
        </div>
      ) : null}
    </article>
  )
}
