import { useState } from 'react'
import type { GameApi } from '../hooks/useGame'
import { Sheet } from './Sheet'

const DICE = [4, 6, 8, 10, 12, 20]

export function DicePanel({ game, onClose }: { game: GameApi; onClose: () => void }) {
  const [result, setResult] = useState<string>('まだ振っていません')

  const roll = (sides: number) => {
    const value = 1 + Math.floor(Math.random() * sides)
    const text = `D${sides} → ${value}`
    setResult(text)
    game.logDice(text)
  }

  const flip = () => {
    const text = Math.random() < 0.5 ? 'コイン → 表' : 'コイン → 裏'
    setResult(text)
    game.logDice(text)
  }

  return (
    <Sheet title="ダイスとコイン" onClose={onClose}>
      <p className="dice-result">{result}</p>
      <div className="dice-grid">
        {DICE.map((sides) => (
          <button key={sides} type="button" onClick={() => roll(sides)}>
            D{sides}
          </button>
        ))}
        <button type="button" onClick={flip}>
          コイン
        </button>
      </div>
    </Sheet>
  )
}
