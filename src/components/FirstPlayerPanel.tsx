import { useState } from 'react'
import type { GameApi } from '../hooks/useGame'
import { Sheet } from './Sheet'

export function FirstPlayerPanel({ game, onClose }: { game: GameApi; onClose: () => void }) {
  const players = game.snap?.players.filter((p) => !p.eliminated) ?? []
  const [rolled, setRolled] = useState<string | null>(null)

  const randomize = () => {
    if (players.length === 0) return
    const pick = players[Math.floor(Math.random() * players.length)]
    setRolled(pick.name)
    game.setFirstPlayer(pick.id, 'ランダム')
  }

  return (
    <Sheet title="先手を決める" onClose={onClose}>
      <button type="button" className="primary-btn" onClick={randomize}>
        ランダムで決める
      </button>
      {rolled ? <p className="hint">抽選結果: {rolled}</p> : null}
      <div className="choice-col">
        {players.map((player) => (
          <button
            key={player.id}
            type="button"
            onClick={() => {
              game.setFirstPlayer(player.id, '手動')
              onClose()
            }}
          >
            {player.name} を先手にする
          </button>
        ))}
      </div>
    </Sheet>
  )
}
