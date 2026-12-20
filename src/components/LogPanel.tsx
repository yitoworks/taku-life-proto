import { formatTime } from '../game/ids'
import type { Frame } from '../types'
import { Sheet } from './Sheet'

interface LogPanelProps {
  frames: Frame[]
  cursor: number
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onRewind: (index: number) => void
  onClose: () => void
}

export function LogPanel({
  frames,
  cursor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onRewind,
  onClose,
}: LogPanelProps) {
  return (
    <Sheet title="卓のログ" onClose={onClose} wide>
      <div className="log-toolbar">
        <button type="button" className="ghost-btn" disabled={!canUndo} onClick={onUndo}>
          元に戻す
        </button>
        <button type="button" className="ghost-btn" disabled={!canRedo} onClick={onRedo}>
          やり直す
        </button>
      </div>
      <ol className="log-pad">
        {frames.map((frame, index) => {
          const future = index > cursor
          const current = index === cursor
          return (
            <li key={frame.event.id} className={`${future ? 'future' : ''} ${current ? 'current' : ''}`}>
              <div className="log-meta">
                <span>T{frame.event.turn}</span>
                <span>{formatTime(frame.event.at)}</span>
                {frame.event.playerName ? <span>{frame.event.playerName}</span> : <span>卓</span>}
              </div>
              <p>{frame.event.summary}</p>
              {frame.event.detail &&
              frame.event.kind !== 'life' &&
              frame.event.kind !== 'commander_damage' &&
              frame.event.kind !== 'attack' &&
              frame.event.kind !== 'elimination' ? (
                <small>{frame.event.detail}</small>
              ) : null}
              {index > 0 ? (
                <button type="button" className="rewind-btn" onClick={() => onRewind(index)}>
                  ここまで戻す
                </button>
              ) : null}
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
