import { themeOf } from '../game/defaults'
import { maxCommanderDamage } from '../game/engine'
import { formatDelta } from '../game/ids'
import { roomById } from '../game/mechanics'
import { usePressHold } from '../hooks/usePressHold'
import type { Player } from '../types'
import { HECKLES, MANA_COLORS } from '../types'

interface PlayerTileProps {
  player: Player
  displayLife: number
  pendingDelta: number
  active: boolean
  humor: boolean
  compact: boolean
  onNudge: (delta: number, held?: boolean) => void
  onOpenSheet: () => void
  onOpenKeypad: () => void
  onHeckle: (text: string) => void
}

export function PlayerTile({
  player,
  displayLife,
  pendingDelta,
  active,
  humor,
  compact,
  onNudge,
  onOpenSheet,
  onOpenKeypad,
  onHeckle,
}: PlayerTileProps) {
  const theme = themeOf(player.themeId)
  const minus = usePressHold(
    () => onNudge(-1),
    () => onNudge(-10, true),
  )
  const plus = usePressHold(
    () => onNudge(1),
    () => onNudge(10, true),
  )
  const cmdr = maxCommanderDamage(player)
  const manaShown = MANA_COLORS.filter((color) => player.mana[color] > 0)
  const room = roomById(player.undercityRoom)

  return (
    <article
      className={`tile ${active ? 'active' : ''} ${player.eliminated ? 'down' : ''} ${compact ? 'compact' : ''}`}
      style={{
        ['--tile-bg' as string]: theme.bg,
        ['--tile-accent' as string]: theme.accent,
        ['--tile-ink' as string]: theme.ink,
      }}
    >
      {!player.eliminated ? (
        <>
          <button type="button" className="zone minus" aria-label={`${player.name} のライフを減らす`} {...minus}>
            <span>−</span>
          </button>
          <button type="button" className="zone plus" aria-label={`${player.name} のライフを増やす`} {...plus}>
            <span>+</span>
          </button>
        </>
      ) : null}

      <header className="tile-head">
        <div className="tile-who">
          <i className="seat-dot" />
          <strong>{player.name}</strong>
          {player.cantLose ? <em>敗北しない</em> : null}
        </div>
        <button
          type="button"
          className="detail-btn"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onOpenSheet}
        >
          詳細
        </button>
      </header>

      {!player.eliminated ? <div className="pills">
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
        {player.monarch ? <span>君主</span> : null}
        {player.initiative ? <span>主導権</span> : null}
        {player.citysBlessing ? <span>祝福</span> : null}
        {room ? <span>地下街 {room.name}</span> : null}
        {manaShown.map((color) => (
          <span key={color}>
            {color}
            {player.mana[color]}
          </span>
        ))}
      </div> : null}

      {!player.eliminated ? (
        <button
          type="button"
          className="life-hit"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onOpenKeypad}
          aria-label={`${player.name} のライフを直接入力`}
        >
          <span className="life-num">{displayLife}</span>
          {pendingDelta !== 0 ? <span className="life-delta">{formatDelta(pendingDelta)}</span> : null}
        </button>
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
