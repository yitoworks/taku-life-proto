import { formatTime } from '../game/ids'
import { logRewindLabel } from '../game/labels'
import type { Frame } from '../types'
import { Sheet } from './Sheet'

interface LogPanelProps {
  frames: Frame[]
  cursor: number
  humor: boolean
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
  humor,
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
          戻す
        </button>
        <button type="button" className="ghost-btn" disabled={!canRedo} onClick={onRedo}>
          進む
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
                  {logRewindLabel(humor)}
                </button>
              ) : null}
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
