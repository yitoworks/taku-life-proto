import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playDice, playHeckle, playTap } from '../audio'
import type {
  DayNight,
  FlagCounter,
  GameRecord,
  GameSetup,
  ManaColor,
  NumericCounter,
  Settings,
  Snapshot,
  ToastItem,
} from '../types'
import { computeAwards } from '../game/awards'
import {
  applyAttack,
  applyCantLose,
  applyCommanderDamage,
  applyCounter,
  applyDayNight,
  applyDice,
  applyFirstPlayer,
  applyFlag,
  applyHeckle,
  applyLife,
  applyLifeSet,
  applyMana,
  applyRingBearer,
  applySoloOpponentPartners,
  applyUndercityComplete,
  applyUndercityRoom,
  applyManualElimination,
  applyPartners,
  applyPlayerMeta,
  applyTurnPass,
  startGame,
  type AttackInput,
  type CommitResult,
} from '../game/engine'
import { heckleReaction, longTurnQuip, quipsForCommit } from '../game/humor'
import { uid } from '../game/ids'
import { clearGame, loadGame, loadSettings, saveGame, saveSettings } from '../game/persist'

const BATCH_MS = 1800

export interface PendingLife {
  playerId: string
  delta: number
}

function currentSnap(record: GameRecord): Snapshot {
  return record.frames[record.cursor].snap
}

export function useGame() {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings())
  const [record, setRecord] = useState<GameRecord | null>(() => loadGame())
  const [pending, setPending] = useState<PendingLife | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [reaction, setReaction] = useState<string | null>(null)
  const pendingRef = useRef<PendingLife | null>(null)
  const recordRef = useRef<GameRecord | null>(record)
  const settingsRef = useRef(settings)
  const batchTimer = useRef<number | null>(null)
  const longTurnFired = useRef<string>('')

  recordRef.current = record
  settingsRef.current = settings
  pendingRef.current = pending

  const pushToasts = useCallback((items: ToastItem[]) => {
    if (items.length === 0) return
    setToasts((prev) => [...prev, ...items].slice(-4))
    for (const item of items) {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id))
      }, 2800)
    }
  }, [])

  const persist = useCallback((next: GameRecord | null) => {
    setRecord(next)
    recordRef.current = next
    if (next) saveGame(next)
    else clearGame()
  }, [])

  const commit = useCallback(
    (result: CommitResult, humor = true) => {
      const rec = recordRef.current
      if (!rec || rec.finished) return
      const before = currentSnap(rec)
      const frames = rec.frames.slice(0, rec.cursor + 1)
      let cursor = rec.cursor
      let snap = before
      for (const ev of result.events) {
        snap = result.snap
        frames.push({ event: ev, snap })
        cursor += 1
      }
      const next: GameRecord = { ...rec, frames, cursor }
      persist(next)
      if (humor && settingsRef.current.humor) {
        pushToasts(quipsForCommit(before, result.snap, result.events))
      }
    },
    [persist, pushToasts],
  )

  const flushPending = useCallback(() => {
    if (batchTimer.current) {
      window.clearTimeout(batchTimer.current)
      batchTimer.current = null
    }
    const live = pendingRef.current
    const rec = recordRef.current
    if (!live || !rec || live.delta === 0) {
      setPending(null)
      pendingRef.current = null
      return
    }
    setPending(null)
    pendingRef.current = null
    commit(applyLife(currentSnap(rec), live.playerId, live.delta))
  }, [commit])

  const scheduleFlush = useCallback(() => {
    if (batchTimer.current) window.clearTimeout(batchTimer.current)
    batchTimer.current = window.setTimeout(() => {
      flushPending()
    }, BATCH_MS)
  }, [flushPending])

  const nudgeLife = useCallback(
    (playerId: string, delta: number) => {
      const rec = recordRef.current
      if (!rec || rec.finished) return
      const player = currentSnap(rec).players.find((p) => p.id === playerId)
      if (!player || player.eliminated) return
      playTap(settingsRef.current.sound)

      const live = pendingRef.current
      if (live && live.playerId !== playerId) flushPending()
      const nextDelta = (pendingRef.current?.playerId === playerId ? pendingRef.current.delta : 0) + delta
      const next = { playerId, delta: nextDelta }
      pendingRef.current = next
      setPending(next)
      scheduleFlush()
    },
    [flushPending, scheduleFlush],
  )

  const withFlush = useCallback(
    (fn: (snap: Snapshot) => CommitResult, humor = true) => {
      flushPending()
      const rec = recordRef.current
      if (!rec || rec.finished) return
      commit(fn(currentSnap(rec)), humor)
    },
    [commit, flushPending],
  )

  const start = useCallback(
    (setup: GameSetup) => {
      flushPending()
      const frame = startGame(setup)
      const next: GameRecord = {
        version: 1,
        setup,
        settings: settingsRef.current,
        frames: [frame],
        cursor: 0,
        finished: false,
      }
      persist(next)
    },
    [flushPending, persist],
  )

  const undo = useCallback(() => {
    flushPending()
    const rec = recordRef.current
    if (!rec || rec.cursor <= 0) return
    persist({ ...rec, cursor: rec.cursor - 1, finished: false })
  }, [flushPending, persist])

  const redo = useCallback(() => {
    flushPending()
    const rec = recordRef.current
    if (!rec || rec.cursor >= rec.frames.length - 1) return
    persist({ ...rec, cursor: rec.cursor + 1 })
  }, [flushPending, persist])

  const rewindTo = useCallback(
    (index: number) => {
      flushPending()
      const rec = recordRef.current
      if (!rec) return
      const cursor = Math.max(0, Math.min(index, rec.frames.length - 1))
      persist({ ...rec, cursor, finished: false })
    },
    [flushPending, persist],
  )

  const finishGame = useCallback(() => {
    flushPending()
    const rec = recordRef.current
    if (!rec) return
    persist({ ...rec, finished: true })
  }, [flushPending, persist])

  const abandon = useCallback(() => {
    flushPending()
    persist(null)
  }, [flushPending, persist])

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch }
      saveSettings(next)
      settingsRef.current = next
      return next
    })
  }, [])

  useEffect(() => {
    const onHide = () => flushPending()
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [flushPending])

  useEffect(() => {
    if (!record || record.finished || !settings.timerEnabled || !settings.humor) return
    const id = window.setInterval(() => {
      const rec = recordRef.current
      if (!rec || rec.finished) return
      const snap = currentSnap(rec)
      const player = snap.players.find((p) => p.id === snap.activePlayerId)
      if (!player) return
      const seconds = Math.floor((Date.now() - snap.turnStartedAt) / 1000)
      const key = `${snap.turnNumber}:${seconds >= 150 ? 150 : seconds >= 90 ? 90 : 0}`
      if (seconds >= 90 && longTurnFired.current !== key) {
        longTurnFired.current = key
        const quip = longTurnQuip(player, seconds)
        if (quip) pushToasts([quip])
      }
    }, 4000)
    return () => window.clearInterval(id)
  }, [record, settings.timerEnabled, settings.humor, pushToasts])

  const snap = record ? currentSnap(record) : null
  const awards = useMemo(
    () => (record ? computeAwards(record.frames.slice(0, record.cursor + 1)) : []),
    [record],
  )

  return {
    settings,
    setSettings,
    record,
    snap,
    pending,
    toasts,
    reaction,
    awards,
    canUndo: !!record && record.cursor > 0,
    canRedo: !!record && record.cursor < record.frames.length - 1,
    start,
    abandon,
    finishGame,
    undo,
    redo,
    rewindTo,
    flushPending,
    nudgeLife,
    setLifeExact: (playerId: string, nextLife: number) =>
      withFlush((s) => applyLifeSet(s, playerId, nextLife)),
    applyLifeDelta: (playerId: string, delta: number) =>
      withFlush((s) => applyLife(s, playerId, delta)),
    changeCommanderDamage: (
      defenderId: string,
      attackerId: string,
      slot: 'primary' | 'partner',
      delta: number,
    ) =>
      withFlush((s) =>
        applyCommanderDamage(s, defenderId, attackerId, slot, delta, settingsRef.current),
      ),
    applyAttack: (input: AttackInput) => withFlush((s) => applyAttack(s, input)),
    changeCounter: (playerId: string, key: NumericCounter, delta: number) =>
      withFlush((s) => applyCounter(s, playerId, key, delta)),
    changeMana: (playerId: string, color: ManaColor, delta: number) =>
      withFlush((s) => applyMana(s, playerId, color, delta)),
    changeFlag: (playerId: string, key: FlagCounter, value: boolean) =>
      withFlush((s) => applyFlag(s, playerId, key, value)),
    changePartners: (playerId: string, partners: boolean) =>
      withFlush((s) => applyPartners(s, playerId, partners)),
    changeSoloOpponentPartners: (playerId: string, partners: boolean) =>
      withFlush((s) => applySoloOpponentPartners(s, playerId, partners)),
    changeRingBearer: (playerId: string, ringBearer: string) =>
      withFlush((s) => applyRingBearer(s, playerId, ringBearer), false),
    setUndercityRoom: (playerId: string, roomId: string | null) =>
      withFlush((s) => applyUndercityRoom(s, playerId, roomId), false),
    completeUndercity: (playerId: string) =>
      withFlush((s) => applyUndercityComplete(s, playerId), false),
    changeCantLose: (playerId: string, cantLose: boolean) =>
      withFlush((s) => applyCantLose(s, playerId, cantLose)),
    changePlayerMeta: (
      playerId: string,
      patch: Parameters<typeof applyPlayerMeta>[2],
    ) => withFlush((s) => applyPlayerMeta(s, playerId, patch), false),
    setEliminated: (playerId: string, eliminated: boolean) =>
      withFlush((s) => applyManualElimination(s, playerId, eliminated)),
    passTurn: () => withFlush((s) => applyTurnPass(s)),
    setDayNight: (dayNight: DayNight) => withFlush((s) => applyDayNight(s, dayNight), false),
    setFirstPlayer: (playerId: string, how: string) =>
      withFlush((s) => applyFirstPlayer(s, playerId, how)),
    logDice: (summary: string, detail?: string) => {
      playDice(settingsRef.current.sound)
      withFlush((s) => applyDice(s, summary, detail), false)
    },
    heckle: (playerId: string, text: string) => {
      playHeckle(settingsRef.current.sound)
      withFlush((s) => applyHeckle(s, playerId, text), false)
      if (settingsRef.current.humor) {
        const line = heckleReaction(text)
        setReaction(line)
        window.setTimeout(() => setReaction(null), 2200)
      }
    },
    dismissToast: (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)),
    newToast: (text: string) => pushToasts([{ id: uid('t'), text, tone: 'info' }]),
  }
}

export type GameApi = ReturnType<typeof useGame>
