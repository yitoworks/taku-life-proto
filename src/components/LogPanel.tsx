import { useMemo, useState } from 'react'
import { themeOf } from '../game/defaults'
import { formatTime } from '../game/ids'
import { boardPreviewLabel } from '../game/labels'
import {
  eventInvolvesPlayer,
  logCategory,
  presentLog,
  type LogCategory,
  type LogSort,
} from '../game/logView'
import type { Frame, Player } from '../types'
import { Sheet } from './Sheet'

interface LogPanelProps {
  frames: Frame[]
  cursor: number
  turnTracking: boolean
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onPreview: (index: number) => void
  onClose: () => void
}

function PlayerBadge({ player, fallback }: { player: Player | null; fallback?: string }) {
  const theme = player ? themeOf(player.themeId) : null
  return (
    <span
      className="log-player-badge"
      style={
        theme
          ? {
              background: theme.bg,
              color: theme.ink,
              borderColor: theme.accent,
            }
          : undefined
      }
    >
      <i style={{ background: theme?.accent ?? 'var(--gold)' }} />
      {player?.name ?? fallback ?? '卓'}
    </span>
  )
}

export function LogPanel({
  frames,
  cursor,
  turnTracking,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onPreview,
  onClose,
}: LogPanelProps) {
  const [sort, setSort] = useState<LogSort>('newest')
  const [playerFilter, setPlayerFilter] = useState<string | 'all'>('all')
  const [category, setCategory] = useState<LogCategory>('all')
  const players = frames[Math.max(0, Math.min(cursor, frames.length - 1))]?.snap.players ?? []

  const rows = useMemo(() => {
    const indexed = frames.map((frame, index) => ({ frame, index }))
    const filtered = indexed.filter(({ frame }) => {
      if (playerFilter !== 'all' && !eventInvolvesPlayer(frame.event, playerFilter)) return false
      if (category !== 'all' && logCategory(frame.event.kind) !== category) return false
      return true
    })
    return sort === 'newest' ? [...filtered].reverse() : filtered
  }, [category, frames, playerFilter, sort])

  return (
    <Sheet title="卓のログ" onClose={onClose} wide>
      <div className="log-toolbar">
        <button type="button" className="ghost-btn" disabled={!canUndo} onClick={onUndo}>
          戻す
        </button>
        <button type="button" className="ghost-btn" disabled={!canRedo} onClick={onRedo}>
          進む
        </button>
        <button
          type="button"
          className="ghost-btn log-sort-btn"
          onClick={() => setSort((current) => (current === 'newest' ? 'oldest' : 'newest'))}
        >
          {sort === 'newest' ? '新しい順' : '古い順'}
        </button>
      </div>

      <div className="log-filters" role="group" aria-label="プレイヤーで絞り込み">
        <button
          type="button"
          className={playerFilter === 'all' ? 'on' : ''}
          onClick={() => setPlayerFilter('all')}
        >
          全員
        </button>
        {players.map((player) => {
          const theme = themeOf(player.themeId)
          return (
            <button
              key={player.id}
              type="button"
              className={playerFilter === player.id ? 'on' : ''}
              onClick={() => setPlayerFilter(player.id)}
            >
              <i style={{ background: theme.accent }} />
              {player.name}
            </button>
          )
        })}
      </div>

      <div className="log-filters" role="group" aria-label="種類で絞り込み">
        {(
          [
            ['all', 'すべて'],
            ['life', 'ライフ'],
            ['attack', '攻撃'],
            ['other', 'カウンター・他'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={category === id ? 'on' : ''}
            onClick={() => setCategory(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <ol className="log-pad">
        {rows.map(({ frame, index }) => {
          const future = index > cursor
          const current = index === cursor
          const presented = presentLog(frame)
          return (
            <li key={frame.event.id} className={`${future ? 'future' : ''} ${current ? 'current' : ''}`}>
              <div className="log-meta">
                {turnTracking && frame.event.turn ? <span className="log-turn-badge">T{frame.event.turn}</span> : null}
                <span>{formatTime(frame.event.at)}</span>
              </div>
              <div className="log-chips">
                {presented.actor || presented.related ? (
                  <>
                    <PlayerBadge player={presented.actor} fallback={frame.event.playerName} />
                    {frame.event.kind === 'attack' && presented.related ? (
                      <>
                        <span className="log-attack-mark" aria-hidden="true">
                          ⚔️
                        </span>
                        <PlayerBadge player={presented.related} />
                      </>
                    ) : presented.related && frame.event.kind === 'commander_damage' ? (
                      <>
                        <span className="log-from">から</span>
                        <PlayerBadge player={presented.related} fallback="対戦相手" />
                      </>
                    ) : null}
                  </>
                ) : (
                  <PlayerBadge player={null} />
                )}
                {presented.chips.map((chip, chipIndex) => (
                  <span
                    key={`${chip.kind}-${chipIndex}`}
                    className={`log-chip log-chip-${chip.kind} ${chip.tone ?? 'neutral'}`}
                  >
                    {chip.text}
                  </span>
                ))}
              </div>
              {presented.chips.length === 0 ? <p className="log-summary">{frame.event.summary}</p> : null}
              {presented.note ? <small>{presented.note}</small> : null}
              {index !== cursor ? (
                <button type="button" className="rewind-btn" onClick={() => onPreview(index)}>
                  {boardPreviewLabel()}
                </button>
              ) : null}
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
