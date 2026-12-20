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
  const active = snap?.players.find((p) => p.id === snap.activePlayerId)
  const day = snap?.dayNight ?? 'neither'

  return (
    <Sheet title="卓の中央" onClose={onClose}>
      <p className="hint">
        ターン {snap?.turnNumber ?? 1}
        {active ? ` · ${active.name}` : ''}
      </p>
      <div className="hub-grid">
        <button type="button" onClick={onLog}>
          ログを見る
        </button>
        <button type="button" onClick={() => game.passTurn()}>
          ターンを渡す
        </button>
        <button type="button" onClick={onFirst}>
          先手を決める
        </button>
        <button type="button" onClick={onDice}>
          ダイス / コイン
        </button>
        <button type="button" onClick={onSettings}>
          設定
        </button>
        <button type="button" onClick={onFinish}>
          試合を終える
        </button>
        <button type="button" onClick={onNewGame}>
          新しい試合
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
      <div className="log-toolbar">
        <button type="button" className="ghost-btn" disabled={!game.canUndo} onClick={game.undo}>
          元に戻す
        </button>
        <button type="button" className="ghost-btn" disabled={!game.canRedo} onClick={game.redo}>
          やり直す
        </button>
      </div>
    </Sheet>
  )
}
