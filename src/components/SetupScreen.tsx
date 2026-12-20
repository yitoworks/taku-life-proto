import { useMemo, useState } from 'react'
import { defaultRotation, defaultSetup } from '../game/defaults'
import type { DuelLayout, GameMode, GameRecord, GameSetup, Rotation, Settings } from '../types'
import { SEAT_THEMES } from '../types'

interface SetupScreenProps {
  saved: GameRecord | null
  settings: Settings
  onStart: (setup: GameSetup) => void
  onResume: () => void
  onOpenSettings: () => void
}

export function SetupScreen({ saved, settings, onStart, onResume, onOpenSettings }: SetupScreenProps) {
  const [mode, setMode] = useState<GameMode>('commander')
  const [count, setCount] = useState(4)
  const [layout, setLayout] = useState<DuelLayout>('faceoff')
  const [life, setLife] = useState(40)
  const [setup, setSetup] = useState<GameSetup>(() => defaultSetup('commander', 4))

  const applyMode = (nextMode: GameMode, nextCount = count, nextLayout = layout) => {
    const next = defaultSetup(nextMode, nextMode === 'commander' ? nextCount : nextMode === 'duel' ? 2 : 1)
    next.duelLayout = nextLayout
    next.startingLife = nextMode === 'commander' ? 40 : 20
    next.players = next.players.map((player, index) => ({
      ...player,
      rotation: defaultRotation(nextMode, nextLayout, index, next.players.length),
    }))
    setMode(nextMode)
    setSetup(next)
    setLife(next.startingLife)
  }

  const players = setup.players

  const canResume = useMemo(() => !!saved && !saved.finished, [saved])

  return (
    <main className={`setup ${settings.dim ? 'dim' : ''}`}>
      <header className="setup-hero">
        <p className="eyebrow">実験版 · オフライン卓上カウンター</p>
        <h1>卓ライフ</h1>
        <p>ログを残し、いつでも戻せる。余白のあるライフカウンター。</p>
      </header>

      {canResume ? (
        <button type="button" className="primary-btn resume" onClick={onResume}>
          前回の試合を続ける
        </button>
      ) : null}

      <section className="setup-card">
        <h2>形式</h2>
        <div className="choice-row">
          <button type="button" className={mode === 'solo' ? 'on' : ''} onClick={() => applyMode('solo')}>
            ソロ
            <small>自分のライフだけ</small>
          </button>
          <button type="button" className={mode === 'duel' ? 'on' : ''} onClick={() => applyMode('duel')}>
            1v1
            <small>2人</small>
          </button>
          <button
            type="button"
            className={mode === 'commander' ? 'on' : ''}
            onClick={() => applyMode('commander', count)}
          >
            統率者戦
            <small>2〜6人</small>
          </button>
        </div>

        {mode === 'commander' ? (
          <div className="stepper">
            <span>人数</span>
            <div>
              {[2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={count === n ? 'on' : ''}
                  onClick={() => {
                    setCount(n)
                    applyMode('commander', n)
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {mode === 'duel' || (mode === 'commander' && count === 2) ? (
          <div className="choice-row">
            <button
              type="button"
              className={layout === 'faceoff' ? 'on' : ''}
              onClick={() => {
                setLayout('faceoff')
                applyMode(mode, count, 'faceoff')
              }}
            >
              向かい合わせ
            </button>
            <button
              type="button"
              className={layout === 'side' ? 'on' : ''}
              onClick={() => {
                setLayout('side')
                applyMode(mode, count, 'side')
              }}
            >
              同じ向き
            </button>
          </div>
        ) : null}

        <label className="field">
          開始ライフ
          <input
            type="number"
            value={life}
            onChange={(event) => {
              const next = Number(event.target.value)
              setLife(next)
              setSetup((prev) => ({ ...prev, startingLife: next }))
            }}
          />
        </label>
      </section>

      <section className="setup-card">
        <h2>席</h2>
        {players.map((player, index) => (
          <div key={index} className="seat-edit">
            <input
              value={player.name}
              onChange={(event) => {
                const name = event.target.value
                setSetup((prev) => ({
                  ...prev,
                  players: prev.players.map((seat, i) => (i === index ? { ...seat, name } : seat)),
                }))
              }}
            />
            <div className="theme-row">
              {SEAT_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={player.themeId === theme.id ? 'on' : ''}
                  style={{ background: theme.bg, color: theme.accent }}
                  onClick={() =>
                    setSetup((prev) => ({
                      ...prev,
                      players: prev.players.map((seat, i) =>
                        i === index ? { ...seat, themeId: theme.id } : seat,
                      ),
                    }))
                  }
                >
                  {theme.name}
                </button>
              ))}
            </div>
            {mode !== 'solo' ? (
              <div className="rot-row">
                {([0, 90, 180, 270] as Rotation[]).map((rotation) => (
                  <button
                    key={rotation}
                    type="button"
                    className={player.rotation === rotation ? 'on' : ''}
                    onClick={() =>
                      setSetup((prev) => ({
                        ...prev,
                        players: prev.players.map((seat, i) =>
                          i === index ? { ...seat, rotation } : seat,
                        ),
                      }))
                    }
                  >
                    {rotation}°
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </section>

      <div className="setup-actions sticky-actions">
        <button type="button" className="ghost-btn" onClick={onOpenSettings}>
          設定
        </button>
        <button
          type="button"
          className="primary-btn"
          onClick={() =>
            onStart({
              ...setup,
              mode,
              duelLayout: layout,
              startingLife: life,
            })
          }
        >
          試合開始
        </button>
      </div>
    </main>
  )
}
