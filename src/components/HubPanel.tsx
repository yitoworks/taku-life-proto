import { logOpenLabel, newGameLabel } from '../game/labels'
import type { GameApi } from '../hooks/useGame'
import { Sheet } from './Sheet'

interface HubPanelProps {
  game: GameApi
  onClose: () => void
  onLog: () => void
  onDice: () => void
  onFirst: () => void
  onSettings: () => void
  onFinish: () => void
  onNewGame: () => void
}

export function HubPanel({
  game,
  onClose,
  onLog,
  onDice,
  onFirst,
  onSettings,
  onFinish,
  onNewGame,
}: HubPanelProps) {
  const snap = game.snap
  const day = snap?.dayNight ?? 'neither'
  const humor = game.settings.humor
  const turnTracking = game.settings.turnTracking
  const active = snap?.players.find((player) => player.id === snap.activePlayerId)

  return (
    <Sheet title="卓の中央" onClose={onClose}>
      {turnTracking ? (
        <div className="hub-turn">
          <p>
            ターン {snap?.turnNumber ?? 1}
            {active ? ` · ${active.name}` : ''}
          </p>
          <button type="button" className="primary-btn" onClick={() => game.passTurn()}>
            ターン送り
          </button>
        </div>
      ) : null}
      <button type="button" className="hub-log-btn" onClick={onLog}>
        {logOpenLabel(humor)}
      </button>
      <div className="hub-history">
        <button type="button" className="ghost-btn" disabled={!game.canUndo} onClick={game.undo}>
          戻す
        </button>
        <button type="button" className="ghost-btn" disabled={!game.canRedo} onClick={game.redo}>
          進む
        </button>
      </div>
      <div className="hub-grid">
        <button type="button" onClick={onDice}>
          ダイス
        </button>
        <button type="button" onClick={onFirst}>
          先手決め
        </button>
        <button type="button" onClick={onSettings}>
          設定
        </button>
        <button type="button" onClick={onFinish}>
          試合を終える
        </button>
        <button type="button" className="hub-new-game" onClick={onNewGame}>
          {newGameLabel(humor)}
        </button>
      </div>
      <div className="seg">
        <button
          type="button"
          className={day === 'neither' ? 'on' : ''}
          onClick={() => game.setDayNight('neither')}
        >
          昼夜なし
        </button>
        <button type="button" className={day === 'day' ? 'on' : ''} onClick={() => game.setDayNight('day')}>
          昼
        </button>
        <button
          type="button"
          className={day === 'night' ? 'on' : ''}
          onClick={() => game.setDayNight('night')}
        >
          夜
        </button>
      </div>
    </Sheet>
  )
}
