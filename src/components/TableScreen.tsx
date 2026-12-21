import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { timeWalkConfirmLabel } from '../game/labels'
import { layoutClass, orderedSeats } from '../game/layout'
import type { GameApi } from '../hooks/useGame'
import { useIdle } from '../hooks/useIdle'
import { useWakeLock } from '../hooks/useWakeLock'
import type { Player } from '../types'
import { AttackKeypad, type AttackDraft } from './AttackKeypad'
import { DicePanel } from './DicePanel'
import { FirstPlayerPanel } from './FirstPlayerPanel'
import { HubEmblem } from './HubEmblem'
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

type Overlay =
  | { kind: 'hub' }
  | { kind: 'log' }
  | { kind: 'dice' }
  | { kind: 'first' }
  | { kind: 'settings' }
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

export function TableScreen({ game }: { game: GameApi }) {
  const snap = game.snap!
  const record = game.record!
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [detailIds, setDetailIds] = useState<string[]>([])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [pickAttackerId, setPickAttackerId] = useState<string | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const previewing = previewIndex !== null
  const previewFrame = previewing ? record.frames[previewIndex] : null
  const viewSnap = previewFrame?.snap ?? snap
  const playersRef = useRef(viewSnap.players)
  const wakeStatus = useWakeLock(game.settings.wakeLock)
  const targeting = !!pickAttackerId || !!drag?.dragging
  const [idle, dismissIdle] = useIdle(
    game.settings.idleDim && overlay === null && !targeting && !previewing && detailIds.length === 0,
    50000,
  )

  dragRef.current = drag
  playersRef.current = viewSnap.players

  const seats = useMemo(
    () => orderedSeats(viewSnap.players, record.setup.mode, record.setup.duelLayout),
    [viewSnap.players, record.setup.mode, record.setup.duelLayout],
  )
  const compact = viewSnap.players.length >= 4
  const multiplayer = viewSnap.players.length >= 2
  const keypadPlayer = overlay?.kind === 'keypad' ? snap.players.find((p) => p.id === overlay.id) : null
  const attackAttacker =
    overlay?.kind === 'attack' ? snap.players.find((p) => p.id === overlay.attackerId) : null
  const attackDefender =
    overlay?.kind === 'attack' ? snap.players.find((p) => p.id === overlay.defenderId) : null
  const pickAttacker = pickAttackerId ? snap.players.find((p) => p.id === pickAttackerId) : null
  const turnTracking = game.settings.turnTracking && !previewing

  const open = (next: Overlay) => {
    if (previewing) return
    game.flushPending()
    setPickAttackerId(null)
    setDrag(null)
    setOverlay(next)
  }

  const toggleDetail = (playerId: string) => {
    if (previewing) return
    game.flushPending()
    setDetailIds((current) =>
      current.includes(playerId) ? current.filter((id) => id !== playerId) : [...current, playerId],
    )
  }

  const openAttack = (attackerId: string, defenderId: string) => {
    if (previewing) return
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

  const beginAttackPointer = (playerId: string, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (previewing) return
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

  const startPreview = (index: number) => {
    game.flushPending()
    setOverlay(null)
    setDetailIds([])
    setPickAttackerId(null)
    setDrag(null)
    setPreviewIndex(index)
  }

  const exitPreviewToLog = () => {
    setPreviewIndex(null)
    setOverlay({ kind: 'log' })
  }

  const confirmTimeWalk = () => {
    if (previewIndex === null || previewIndex === record.cursor) return
    game.rewindTo(previewIndex)
    setPreviewIndex(null)
    setOverlay(null)
  }

  const stepPreview = (delta: number) => {
    setPreviewIndex((current) => {
      if (current === null) return current
      return Math.max(0, Math.min(record.frames.length - 1, current + delta))
    })
  }

  const hideHub = previewing || targeting

  return (
    <div
      className={`table-app players-${viewSnap.players.length} ${record.setup.mode === 'solo' ? 'solo' : ''} ${game.settings.dim ? 'dim' : ''} ${targeting ? 'is-targeting' : ''} ${pickAttackerId && !previewing ? 'is-picking' : ''} ${previewing ? 'is-preview' : ''}`}
    >
      {pickAttacker && !previewing ? (
        <div
          className={`target-banner r${pickAttacker.rotation}`}
          role="status"
          data-rotation={pickAttacker.rotation}
          style={{
            transform: `translate(-50%, -50%) rotate(${pickAttacker.rotation}deg)`,
          }}
        >
          <span>{pickAttacker.name} の攻撃先をタップ</span>
          <button
            type="button"
            className="target-cancel"
            aria-label="キャンセル"
            onClick={() => setPickAttackerId(null)}
          >
            ×
          </button>
        </div>
      ) : null}
      <div
        className={`table ${layoutClass(record.setup.mode, viewSnap.players.length, record.setup.duelLayout)}`}
      >
        {seats.map((player) => {
          const livePlayer = snap.players.find((item) => item.id === player.id) ?? player
          const pendingDelta =
            !previewing && game.pending?.playerId === player.id ? game.pending.delta : 0
          const attackerId = pickAttackerId ?? drag?.attackerId ?? null
          const targetable =
            !previewing &&
            !!attackerId &&
            attackerId !== player.id &&
            !player.eliminated &&
            (!!pickAttackerId || !!drag?.dragging)
          const detailOpen = !previewing && detailIds.includes(player.id)
          return (
            <RotatedSeat key={player.id} rotation={player.rotation} playerId={player.id}>
              <PlayerTile
                player={player}
                tablePlayers={viewSnap.players}
                mode={record.setup.mode}
                displayLife={previewing ? player.life : livePlayer.life + pendingDelta}
                pendingDelta={pendingDelta}
                humor={game.settings.humor}
                compact={compact}
                multiplayer={multiplayer}
                targeting={!previewing && player.id === attackerId}
                targetable={targetable}
                dropHover={!previewing && drag?.hoverId === player.id}
                pickMode={!previewing && !!pickAttackerId}
                readOnly={previewing}
                activeTurn={turnTracking && player.id === snap.activePlayerId}
                detailOpen={detailOpen}
                detail={
                  detailOpen ? (
                    <PlayerPanel
                      game={game}
                      player={livePlayer}
                      mode={record.setup.mode}
                      onClose={() => toggleDetail(player.id)}
                      onKeypad={() => open({ kind: 'keypad', id: player.id })}
                    />
                  ) : null
                }
                onNudge={(delta) => game.nudgeLife(player.id, delta)}
                onOpenSheet={() => toggleDetail(player.id)}
                onOpenKeypad={() => open({ kind: 'keypad', id: player.id })}
                onHeckle={(text) => game.heckle(player.id, text)}
                onAttackPointerDown={(event) => beginAttackPointer(player.id, event)}
                onPickTarget={() => {
                  if (pickAttackerId) openAttack(pickAttackerId, player.id)
                }}
                onAdjustPoison={(delta) => game.changeCounter(player.id, 'poison', delta)}
                onAdjustCommander={(attackerId, slot, delta) =>
                  game.changeCommanderDamage(player.id, attackerId, slot, delta)
                }
              />
            </RotatedSeat>
          )
        })}
      </div>

      {drag?.dragging && !previewing ? (
        <TargetingArrow
          origin={{ x: drag.originX, y: drag.originY }}
          tip={
            (drag.hoverId ? seatCenter(drag.hoverId) : null) ?? {
              x: drag.x,
              y: drag.y,
            }
          }
          tone="none"
          locked={!!drag.hoverId}
        />
      ) : null}

      {hideHub ? null : (
        <button
          type="button"
          className={`center-hub ${record.setup.mode === 'solo' ? 'solo' : ''}`}
          aria-label="卓の中央メニュー"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => open({ kind: 'hub' })}
        >
          <HubEmblem />
          {snap.dayNight === 'day' ? <i className="hub-sky sun" aria-hidden="true" /> : null}
          {snap.dayNight === 'night' ? <i className="hub-sky moon" aria-hidden="true" /> : null}
        </button>
      )}

      {previewFrame && previewIndex !== null ? (
        <div className="preview-dock" role="status" aria-label="盤面プレビュー">
          <div className="preview-nav">
            <button
              type="button"
              className="preview-step"
              aria-label="前の盤面"
              disabled={previewIndex <= 0}
              onClick={() => stepPreview(-1)}
            >
              ◀
            </button>
            <span className="preview-frame">
              {previewIndex + 1} / {record.frames.length}
            </span>
            <button
              type="button"
              className="preview-step"
              aria-label="次の盤面"
              disabled={previewIndex >= record.frames.length - 1}
              onClick={() => stepPreview(1)}
            >
              ▶
            </button>
          </div>
          <div className="preview-actions">
            <button
              type="button"
              className="preview-walk"
              disabled={previewIndex === record.cursor}
              onClick={confirmTimeWalk}
            >
              {timeWalkConfirmLabel(game.settings.humor)}
            </button>
            <button
              type="button"
              className="preview-exit"
              aria-label="ログに戻る"
              onClick={exitPreviewToLog}
            >
              ×
            </button>
          </div>
        </div>
      ) : null}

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
          turnTracking={game.settings.turnTracking}
          canUndo={game.canUndo}
          canRedo={game.canRedo}
          onUndo={game.undo}
          onRedo={game.redo}
          onPreview={startPreview}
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
      {keypadPlayer ? (
        <Keypad
          playerName={keypadPlayer.name}
          currentLife={keypadPlayer.life}
          rotation={keypadPlayer.rotation}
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
          rotation={attackAttacker.rotation}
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
