import { useEffect, useMemo, useState } from 'react'
import type { GameApi } from '../hooks/useGame'
import { useIdle } from '../hooks/useIdle'
import { useWakeLock } from '../hooks/useWakeLock'
import type { Player } from '../types'
import { DicePanel } from './DicePanel'
import { FirstPlayerPanel } from './FirstPlayerPanel'
import { HubPanel } from './HubPanel'
import { IdleDim } from './IdleDim'
import { Keypad } from './Keypad'
import { LogPanel } from './LogPanel'
import { PlayerPanel } from './PlayerPanel'
import { PlayerTile } from './PlayerTile'
import { RotatedSeat } from './RotatedSeat'
import { SettingsPanel } from './SettingsPanel'
import { Sheet } from './Sheet'
import { ToastHost } from './ToastHost'

type Overlay =
  | { kind: 'hub' }
  | { kind: 'log' }
  | { kind: 'dice' }
  | { kind: 'first' }
  | { kind: 'settings' }
  | { kind: 'player'; id: string }
  | { kind: 'keypad'; id: string }
  | { kind: 'finish' }
  | null

function layoutClass(mode: string, count: number, duelLayout: string): string {
  if (mode === 'solo') return 'layout-solo'
  if (mode === 'duel' || count === 2) return duelLayout === 'side' ? 'layout-side' : 'layout-faceoff'
  return `layout-cmd-${count}`
}

function orderedPlayers(players: Player[], mode: string, duelLayout: string): Player[] {
  if (mode === 'solo' || players.length <= 2) {
    if (players.length === 2 && duelLayout !== 'side') return [players[1], players[0]]
    return players
  }
  if (players.length === 3) return [players[1], players[2], players[0]]
  if (players.length === 5) return [...players.slice(2), ...players.slice(0, 2)]
  const half = Math.ceil(players.length / 2)
  return [...players.slice(half), ...players.slice(0, half)]
}

export function TableScreen({ game }: { game: GameApi }) {
  const snap = game.snap!
  const record = game.record!
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [now, setNow] = useState(() => Date.now())
  const wakeStatus = useWakeLock(game.settings.wakeLock)
  const [idle, dismissIdle] = useIdle(game.settings.idleDim && overlay === null, 50000)

  useEffect(() => {
    if (!game.settings.timerEnabled) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [game.settings.timerEnabled])

  const seats = useMemo(
    () => orderedPlayers(snap.players, record.setup.mode, record.setup.duelLayout),
    [snap.players, record.setup.mode, record.setup.duelLayout],
  )
  const compact = snap.players.length >= 4
  const elapsed = Math.max(0, Math.floor((now - snap.turnStartedAt) / 1000))
  const active = snap.players.find((p) => p.id === snap.activePlayerId)
  const keypadPlayer = overlay?.kind === 'keypad' ? snap.players.find((p) => p.id === overlay.id) : null
  const sheetPlayer = overlay?.kind === 'player' ? snap.players.find((p) => p.id === overlay.id) : null

  const open = (next: Overlay) => {
    game.flushPending()
    setOverlay(next)
  }

  return (
    <div className={`table-app ${game.settings.dim ? 'dim' : ''}`}>
      <ToastHost toasts={game.toasts} reaction={game.reaction} />
      <div
        className={`table ${layoutClass(record.setup.mode, snap.players.length, record.setup.duelLayout)}`}
      >
        {seats.map((player) => {
          const pendingDelta = game.pending?.playerId === player.id ? game.pending.delta : 0
          return (
            <RotatedSeat key={player.id} rotation={player.rotation}>
              <PlayerTile
                player={player}
                displayLife={player.life + pendingDelta}
                pendingDelta={pendingDelta}
                active={player.id === snap.activePlayerId}
                humor={game.settings.humor}
                compact={compact}
                onNudge={(delta, held) => game.nudgeLife(player.id, delta, held)}
                onOpenSheet={() => open({ kind: 'player', id: player.id })}
                onOpenKeypad={() => open({ kind: 'keypad', id: player.id })}
                onHeckle={(text) => game.heckle(player.id, text)}
              />
            </RotatedSeat>
          )
        })}
      </div>

      <div className="dock">
        <button type="button" className="dock-btn" disabled={!game.canUndo} onClick={game.undo}>
          戻す
        </button>
        <button type="button" className="hub-btn" onClick={() => open({ kind: 'hub' })}>
          <strong>卓</strong>
          <span>
            T{snap.turnNumber}
            {active ? ` · ${active.name}` : ''}
            {game.settings.timerEnabled ? ` · ${elapsed}s` : ''}
            {snap.dayNight === 'day' ? ' · 昼' : snap.dayNight === 'night' ? ' · 夜' : ''}
          </span>
        </button>
        <button type="button" className="dock-btn" disabled={!game.canRedo} onClick={game.redo}>
          進む
        </button>
      </div>

      {overlay?.kind === 'hub' ? (
        <HubPanel
          game={game}
          onClose={() => setOverlay(null)}
          onLog={() => setOverlay({ kind: 'log' })}
          onDice={() => setOverlay({ kind: 'dice' })}
          onFirst={() => setOverlay({ kind: 'first' })}
          onSettings={() => setOverlay({ kind: 'settings' })}
          onFinish={() => setOverlay({ kind: 'finish' })}
          onNewGame={() => {
            game.abandon()
            setOverlay(null)
          }}
        />
      ) : null}
      {overlay?.kind === 'log' ? (
        <LogPanel
          frames={record.frames}
          cursor={record.cursor}
          canUndo={game.canUndo}
          canRedo={game.canRedo}
          onUndo={game.undo}
          onRedo={game.redo}
          onRewind={(index) => {
            game.rewindTo(index)
          }}
          onClose={() => setOverlay(null)}
        />
      ) : null}
      {overlay?.kind === 'dice' ? <DicePanel game={game} onClose={() => setOverlay(null)} /> : null}
      {overlay?.kind === 'first' ? (
        <FirstPlayerPanel game={game} onClose={() => setOverlay(null)} />
      ) : null}
      {overlay?.kind === 'settings' ? (
        <SettingsPanel game={game} wakeStatus={wakeStatus} onClose={() => setOverlay(null)} />
      ) : null}
      {sheetPlayer ? (
        <PlayerPanel
          game={game}
          player={sheetPlayer}
          mode={record.setup.mode}
          onClose={() => setOverlay(null)}
          onKeypad={() => setOverlay({ kind: 'keypad', id: sheetPlayer.id })}
        />
      ) : null}
      {keypadPlayer ? (
        <Keypad
          playerName={keypadPlayer.name}
          currentLife={keypadPlayer.life}
          onCancel={() => setOverlay(null)}
          onSet={(value) => {
            game.setLifeExact(keypadPlayer.id, value)
            setOverlay(null)
          }}
          onDelta={(delta) => {
            game.applyLifeDelta(keypadPlayer.id, delta)
            setOverlay(null)
          }}
        />
      ) : null}
      {overlay?.kind === 'finish' ? (
        <Sheet title="試合を終える" onClose={() => setOverlay(null)}>
          <p className="hint">ログから表彰とライフ推移を出します。</p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              game.finishGame()
              setOverlay(null)
            }}
          >
            結果を見る
          </button>
        </Sheet>
      ) : null}

      {idle ? <IdleDim onWake={dismissIdle} /> : null}
    </div>
  )
}
