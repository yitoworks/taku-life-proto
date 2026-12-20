import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { attackToneOf, cycleCombatMods } from '../game/combat'
import type { GameApi } from '../hooks/useGame'
import { useIdle } from '../hooks/useIdle'
import { useWakeLock } from '../hooks/useWakeLock'
import type { CombatMods, Player } from '../types'
import { EMPTY_COMBAT_MODS } from '../types'
import { AttackKeypad, type AttackDraft } from './AttackKeypad'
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
import { TargetingArrow } from './TargetingArrow'
import { ToastHost } from './ToastHost'

type Overlay =
  | { kind: 'hub' }
  | { kind: 'log' }
  | { kind: 'dice' }
  | { kind: 'first' }
  | { kind: 'settings' }
  | { kind: 'player'; id: string }
  | { kind: 'keypad'; id: string }
  | { kind: 'attack'; attackerId: string; defenderId: string }
  | { kind: 'finish' }
  | null

interface DragState {
  attackerId: string
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
  x: number
  y: number
  dragging: boolean
  hoverId: string | null
}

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

function playerIdFromPoint(x: number, y: number): string | null {
  const stack = document.elementsFromPoint(x, y)
  for (const node of stack) {
    if (!(node instanceof Element)) continue
    const host = node.closest('[data-player-id]')
    const id = host?.getAttribute('data-player-id')
    if (id) return id
  }
  return null
}

function seatCenter(playerId: string): { x: number; y: number } | null {
  const host = document.querySelector(`[data-player-id="${CSS.escape(playerId)}"]`)
  if (!(host instanceof HTMLElement)) return null
  const tile = host.querySelector('.tile')
  const rect = (tile instanceof HTMLElement ? tile : host).getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function validOpponentId(
  players: Player[],
  attackerId: string,
  candidateId: string | null,
): string | null {
  if (!candidateId || candidateId === attackerId) return null
  const candidate = players.find((player) => player.id === candidateId)
  if (!candidate || candidate.eliminated) return null
  return candidate.id
}

function modsOf(map: Record<string, CombatMods>, playerId: string): CombatMods {
  return map[playerId] ?? EMPTY_COMBAT_MODS
}

export function TableScreen({ game }: { game: GameApi }) {
  const snap = game.snap!
  const record = game.record!
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [now, setNow] = useState(() => Date.now())
  const [combatMods, setCombatMods] = useState<Record<string, CombatMods>>({})
  const [pickAttackerId, setPickAttackerId] = useState<string | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const playersRef = useRef(snap.players)
  const wakeStatus = useWakeLock(game.settings.wakeLock)
  const targeting = !!pickAttackerId || !!drag?.dragging
  const [idle, dismissIdle] = useIdle(game.settings.idleDim && overlay === null && !targeting, 50000)

  dragRef.current = drag
  playersRef.current = snap.players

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
  const multiplayer = snap.players.length >= 2
  const elapsed = Math.max(0, Math.floor((now - snap.turnStartedAt) / 1000))
  const active = snap.players.find((p) => p.id === snap.activePlayerId)
  const keypadPlayer = overlay?.kind === 'keypad' ? snap.players.find((p) => p.id === overlay.id) : null
  const sheetPlayer = overlay?.kind === 'player' ? snap.players.find((p) => p.id === overlay.id) : null
  const attackAttacker =
    overlay?.kind === 'attack' ? snap.players.find((p) => p.id === overlay.attackerId) : null
  const attackDefender =
    overlay?.kind === 'attack' ? snap.players.find((p) => p.id === overlay.defenderId) : null
  const pickAttacker = pickAttackerId ? snap.players.find((p) => p.id === pickAttackerId) : null

  const open = (next: Overlay) => {
    game.flushPending()
    setPickAttackerId(null)
    setDrag(null)
    setOverlay(next)
  }

  const openAttack = (attackerId: string, defenderId: string) => {
    const attacker = playersRef.current.find((p) => p.id === attackerId)
    const defender = playersRef.current.find((p) => p.id === defenderId)
    if (!attacker || !defender || attacker.eliminated || defender.eliminated) return
    if (attacker.id === defender.id) return
    game.flushPending()
    setPickAttackerId(null)
    setDrag(null)
    dragRef.current = null
    setOverlay({ kind: 'attack', attackerId, defenderId })
  }

  const cycleMod = (playerId: string) => {
    game.flushPending()
    setCombatMods((prev) => {
      const current = modsOf(prev, playerId)
      return { ...prev, [playerId]: cycleCombatMods(current) }
    })
  }

  const beginAttackPointer = (playerId: string, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (!event.isPrimary) return
    event.preventDefault()
    event.stopPropagation()
    game.flushPending()
    const origin = event.currentTarget.getBoundingClientRect()
    const next: DragState = {
      attackerId: playerId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: origin.left + origin.width / 2,
      originY: origin.top + origin.height / 2,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
      hoverId: null,
    }
    dragRef.current = next
    setDrag(next)

    const onMove = (moveEvent: PointerEvent) => {
      const live = dragRef.current
      if (!live || moveEvent.pointerId !== live.pointerId) return
      const dx = moveEvent.clientX - live.startX
      const dy = moveEvent.clientY - live.startY
      const dragging = live.dragging || Math.hypot(dx, dy) > 12
      const hoverId = dragging
        ? validOpponentId(
            playersRef.current,
            live.attackerId,
            playerIdFromPoint(moveEvent.clientX, moveEvent.clientY),
          )
        : null
      const updated: DragState = {
        ...live,
        x: moveEvent.clientX,
        y: moveEvent.clientY,
        dragging,
        hoverId,
      }
      dragRef.current = updated
      setDrag(updated)
    }

    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }

    const onUp = (upEvent: PointerEvent) => {
      const live = dragRef.current
      if (!live || upEvent.pointerId !== live.pointerId) return
      stop()
      const hoverId = live.dragging
        ? validOpponentId(
            playersRef.current,
            live.attackerId,
            playerIdFromPoint(upEvent.clientX, upEvent.clientY),
          )
        : null
      const attackerId = live.attackerId
      setDrag(null)
      dragRef.current = null
      if (live.dragging) {
        if (hoverId) openAttack(attackerId, hoverId)
        return
      }
      setPickAttackerId((current) => (current === attackerId ? null : attackerId))
    }

    const onCancel = (cancelEvent: PointerEvent) => {
      const live = dragRef.current
      if (!live || cancelEvent.pointerId !== live.pointerId) return
      stop()
      setDrag(null)
      dragRef.current = null
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
  }

  const confirmAttack = (draft: AttackDraft) => {
    if (overlay?.kind !== 'attack') return
    game.applyAttack({
      attackerId: overlay.attackerId,
      defenderId: overlay.defenderId,
      amount: draft.amount,
      commander: draft.commander,
      lifelink: draft.lifelink,
      infect: draft.infect,
      partnerSlot: draft.partnerSlot,
      stealMonarch: draft.stealMonarch,
      stealInitiative: draft.stealInitiative,
    })
    setOverlay(null)
  }

  return (
    <div className={`table-app ${game.settings.dim ? 'dim' : ''} ${targeting ? 'is-targeting' : ''}`}>
      <ToastHost toasts={game.toasts} reaction={game.reaction} />
      {pickAttacker ? (
        <div className="target-banner">
          <span>{pickAttacker.name} の攻撃先をタップ</span>
          <button type="button" className="ghost-btn" onClick={() => setPickAttackerId(null)}>
            キャンセル
          </button>
        </div>
      ) : null}
      <div
        className={`table ${layoutClass(record.setup.mode, snap.players.length, record.setup.duelLayout)}`}
      >
        {seats.map((player) => {
          const pendingDelta = game.pending?.playerId === player.id ? game.pending.delta : 0
          const attackerId = pickAttackerId ?? drag?.attackerId ?? null
          const targetable =
            !!attackerId &&
            attackerId !== player.id &&
            !player.eliminated &&
            (!!pickAttackerId || !!drag?.dragging)
          return (
            <RotatedSeat key={player.id} rotation={player.rotation} playerId={player.id}>
              <PlayerTile
                player={player}
                displayLife={player.life + pendingDelta}
                pendingDelta={pendingDelta}
                active={player.id === snap.activePlayerId}
                humor={game.settings.humor}
                compact={compact}
                multiplayer={multiplayer}
                combatMods={modsOf(combatMods, player.id)}
                targeting={player.id === attackerId}
                targetable={targetable}
                dropHover={drag?.hoverId === player.id}
                pickMode={!!pickAttackerId}
                onNudge={(delta) => game.nudgeLife(player.id, delta)}
                onOpenSheet={() => open({ kind: 'player', id: player.id })}
                onOpenKeypad={() => open({ kind: 'keypad', id: player.id })}
                onHeckle={(text) => game.heckle(player.id, text)}
                onCycleMod={() => cycleMod(player.id)}
                onAttackPointerDown={(event) => beginAttackPointer(player.id, event)}
                onPickTarget={() => {
                  if (pickAttackerId) openAttack(pickAttackerId, player.id)
                }}
              />
            </RotatedSeat>
          )
        })}
      </div>

      {drag?.dragging ? (
        <TargetingArrow
          origin={{ x: drag.originX, y: drag.originY }}
          tip={
            (drag.hoverId ? seatCenter(drag.hoverId) : null) ?? {
              x: drag.x,
              y: drag.y,
            }
          }
          tone={attackToneOf(modsOf(combatMods, drag.attackerId))}
          locked={!!drag.hoverId}
        />
      ) : null}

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
      {attackAttacker && attackDefender ? (
        <AttackKeypad
          attacker={attackAttacker}
          defender={attackDefender}
          initialMods={modsOf(combatMods, attackAttacker.id)}
          onCancel={() => setOverlay(null)}
          onConfirm={confirmAttack}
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
