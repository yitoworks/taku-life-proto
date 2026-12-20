import { summarizePlayer } from '../game/awards'
import { themeOf } from '../game/defaults'
import { newGameLabel } from '../game/labels'
import type { Award, Frame } from '../types'

interface AwardsScreenProps {
  frames: Frame[]
  awards: Award[]
  humor: boolean
  onNewGame: () => void
  onBack: () => void
}

function Spark({ points, color }: { points: { life: number }[]; color: string }) {
  if (points.length === 0) return null
  const lives = points.map((p) => p.life)
  const min = Math.min(...lives)
  const max = Math.max(...lives)
  const span = Math.max(1, max - min)
  const d = points
    .map((point, index) => {
      const x = points.length === 1 ? 0 : (index / (points.length - 1)) * 100
      const y = 28 - ((point.life - min) / span) * 24
      return `${index === 0 ? 'M' : 'L'}${x},${y}`
    })
    .join(' ')
  return (
    <svg viewBox="0 0 100 32" className="spark" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  )
}

export function AwardsScreen({ frames, awards, humor, onNewGame, onBack }: AwardsScreenProps) {
  const last = frames[frames.length - 1]?.snap

  return (
    <main className="awards">
      <header>
        <p className="eyebrow">試合終了</p>
        <h1>{humor ? '本日の表彰' : '試合結果'}</h1>
      </header>

      {humor && awards.length > 0 ? (
        <section className="award-list">
          {awards.map((award) => (
            <article key={award.id}>
              <small>{award.title}</small>
              <strong>{award.playerName}</strong>
              <p>{award.detail}</p>
            </article>
          ))}
        </section>
      ) : null}

      <section className="history-list">
        <h2>ライフの推移</h2>
        {last?.players.map((player) => {
          const summary = summarizePlayer(frames, player.id)
          const theme = themeOf(player.themeId)
          return (
            <article key={player.id}>
              <div>
                <strong>{player.name}</strong>
                <span>
                  {summary.start} → {summary.end} · 最低 {summary.min} · 最高 {summary.max}
                </span>
              </div>
              <Spark points={summary.series} color={theme.accent} />
            </article>
          )
        })}
      </section>

      <div className="setup-actions">
        <button type="button" className="ghost-btn" onClick={onBack}>
          卓に戻る
        </button>
        <button type="button" className="primary-btn" onClick={onNewGame}>
          {newGameLabel(humor)}
        </button>
      </div>
    </main>
  )
}
