import { useMemo, useState } from 'react'
import { defaultSetup, themeOf } from '../game/defaults'
import {
  defaultLifeForCount,
  defaultRotation,
  layoutClass,
  modeForCount,
  orderedSeats,
} from '../game/layout'
import type { DuelLayout, FourLayout, GameRecord, GameSetup, Settings } from '../types'
import { SEAT_THEMES } from '../types'
import { HubEmblem } from './HubEmblem'
import { RotatedSeat } from './RotatedSeat'

interface SetupScreenProps {
  saved: GameRecord | null
  settings: Settings
  onStart: (setup: GameSetup) => void
  onResume: () => void
  onOpenSettings: () => void
}

const LIFE_OPTIONS = [20, 30, 40] as const
const COUNT_OPTIONS = [1, 2, 3, 4, 5, 6] as const

function nextThemeId(themeId: string): string {
  const index = SEAT_THEMES.findIndex((theme) => theme.id === themeId)
  const next = SEAT_THEMES[(index + 1 + SEAT_THEMES.length) % SEAT_THEMES.length]
  return next.id
}

const DEFAULT_THEME_IDS = SEAT_THEMES.map((theme) => theme.id)

function buildSetup(
  count: number,
  layout: DuelLayout,
  fourLayout: FourLayout,
  life: number,
  themeIds: string[],
): GameSetup {
  const mode = modeForCount(count)
  const next = defaultSetup(mode, count)
  next.duelLayout = layout
  next.fourLayout = fourLayout
  next.startingLife = life
  next.players = next.players.map((player, index) => ({
    ...player,
    themeId: themeIds[index] ?? player.themeId,
    rotation: defaultRotation(mode, layout, index, count, fourLayout),
  }))
  return next
}

export function SetupScreen({ saved, settings, onStart, onResume, onOpenSettings }: SetupScreenProps) {
  const [count, setCount] = useState(4)
  const [layout, setLayout] = useState<DuelLayout>('faceoff')
  const [fourLayout, setFourLayout] = useState<FourLayout>('landscape')
  const [life, setLife] = useState(40)
  const [themeIds, setThemeIds] = useState<string[]>(() => [...DEFAULT_THEME_IDS])
  const [setup, setSetup] = useState<GameSetup>(() =>
    buildSetup(4, 'faceoff', 'landscape', 40, DEFAULT_THEME_IDS),
  )

  const canResume = useMemo(() => !!saved && !saved.finished, [saved])
  const previewSeats = useMemo(
    () =>
      orderedSeats(
        setup.players.map((player, index) => ({ ...player, index })),
        setup.mode,
        setup.duelLayout,
      ),
    [setup],
  )

  const applyCount = (nextCount: number) => {
    const nextLife = defaultLifeForCount(nextCount)
    const nextLayout = nextCount === 2 ? layout : 'faceoff'
    setCount(nextCount)
    setLife(nextLife)
    setLayout(nextLayout)
    setSetup(buildSetup(nextCount, nextLayout, fourLayout, nextLife, themeIds))
  }

  const applyLife = (nextLife: number) => {
    setLife(nextLife)
    setSetup((prev) => ({ ...prev, startingLife: nextLife }))
  }

  const applyLayout = (nextLayout: DuelLayout) => {
    setLayout(nextLayout)
    setSetup(buildSetup(count, nextLayout, fourLayout, life, themeIds))
  }

  const applyFourLayout = (nextFour: FourLayout) => {
    setFourLayout(nextFour)
    setSetup(buildSetup(count, layout, nextFour, life, themeIds))
  }

  const cycleSeatColor = (index: number) => {
    const nextTheme = nextThemeId(themeIds[index] ?? DEFAULT_THEME_IDS[index] ?? SEAT_THEMES[0].id)
    setThemeIds((prev) => {
      const next = [...prev]
      next[index] = nextTheme
      return next
    })
    setSetup((current) => ({
      ...current,
      players: current.players.map((seat, i) => (i === index ? { ...seat, themeId: nextTheme } : seat)),
    }))
  }

  return (
    <main className={`setup ${settings.dim ? 'dim' : ''}`}>
      <header className="setup-top">
        <div>
          <p className="eyebrow">卓上ライフカウンター</p>
          <h1>卓ライフ</h1>
        </div>
        <button type="button" className="ghost-btn setup-settings" onClick={onOpenSettings}>
          設定
        </button>
      </header>

      <section className="setup-preview" aria-label="卓のプレビュー">
        <div
          className={`table setup-preview-table ${layoutClass(setup.mode, setup.players.length, setup.duelLayout)}`}
        >
          {previewSeats.map((seat) => {
            const theme = themeOf(seat.themeId)
            return (
              <RotatedSeat key={seat.index} rotation={seat.rotation}>
                <button
                  type="button"
                  className="preview-seat"
                  aria-label={`P${seat.index + 1} の色を変更。現在 ${theme.name}`}
                  style={{
                    ['--tile-bg' as string]: theme.bg,
                    ['--tile-accent' as string]: theme.accent,
                    ['--tile-ink' as string]: theme.ink,
                  }}
                  onClick={() => cycleSeatColor(seat.index)}
                >
                  <span className="preview-seat-label">P{seat.index + 1}</span>
                  <strong className="preview-seat-life">{life}</strong>
                </button>
              </RotatedSeat>
            )
          })}
        </div>
        <div className="center-hub setup-preview-hub" aria-hidden="true">
          <HubEmblem />
        </div>
      </section>

      <p className="setup-hint">席をタップで色を変更</p>

      <div className="setup-controls">
        <div className="setup-pills" role="group" aria-label="人数">
          {COUNT_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              className={count === n ? 'on' : ''}
              onClick={() => applyCount(n)}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="setup-pills life-pills" role="group" aria-label="開始ライフ">
          {LIFE_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              className={life === n ? 'on' : ''}
              onClick={() => applyLife(n)}
            >
              {n}
            </button>
          ))}
        </div>

        {count === 2 ? (
          <div className="setup-pills layout-pills" role="group" aria-label="2人の向き">
            <button
              type="button"
              className={layout === 'faceoff' ? 'on' : ''}
              onClick={() => applyLayout('faceoff')}
            >
              対面
            </button>
            <button
              type="button"
              className={layout === 'side' ? 'on' : ''}
              onClick={() => applyLayout('side')}
            >
              並び
            </button>
          </div>
        ) : null}

        {count === 4 ? (
          <div className="setup-pills layout-pills" role="group" aria-label="4人の置き方">
            <button
              type="button"
              className={fourLayout === 'landscape' ? 'on' : ''}
              onClick={() => applyFourLayout('landscape')}
            >
              横置き（←→）
            </button>
            <button
              type="button"
              className={fourLayout === 'portrait' ? 'on' : ''}
              onClick={() => applyFourLayout('portrait')}
            >
              縦置き（↑↓）
            </button>
          </div>
        ) : null}
      </div>

      <div className="setup-cta">
        {canResume ? (
          <button type="button" className="ghost-btn resume" onClick={onResume}>
            前回の試合を続ける
          </button>
        ) : null}
        <button
          type="button"
          className="primary-btn"
          onClick={() =>
            onStart({
              ...setup,
              startingLife: life,
              duelLayout: layout,
              fourLayout,
            })
          }
        >
          この卓で始める
        </button>
      </div>
    </main>
  )
}
