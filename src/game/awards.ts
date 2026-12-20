import type { Award, Frame, LifePoint, Player, Snapshot } from '../types'

function lifeSeries(frames: Frame[], playerId: string): LifePoint[] {
  const points: LifePoint[] = []
  for (const frame of frames) {
    const player = frame.snap.players.find((p) => p.id === playerId)
    if (!player) continue
    const last = points[points.length - 1]
    if (!last || last.life !== player.life) {
      points.push({ at: frame.event.at, life: player.life })
    }
  }
  return points
}

export function computeAwards(frames: Frame[]): Award[] {
  if (frames.length === 0) return []
  const last = frames[frames.length - 1].snap
  const awards: Award[] = []

  const lifeLost = new Map<string, number>()
  const cmdrDealt = new Map<string, number>()
  const minLife = new Map<string, number>()
  const recovered = new Map<string, number>()
  const longestTurn = new Map<string, number>()
  const survivedOne = new Set<string>()

  for (const player of last.players) {
    lifeLost.set(player.id, 0)
    cmdrDealt.set(player.id, 0)
    minLife.set(player.id, player.life)
    recovered.set(player.id, 0)
    longestTurn.set(player.id, 0)
  }

  const start = frames[0].snap
  for (const player of start.players) {
    minLife.set(player.id, player.life)
  }

  for (let i = 1; i < frames.length; i++) {
    const frame = frames[i]
    const ev = frame.event
    const prevSnap = frames[i - 1].snap
    for (const player of frame.snap.players) {
      const prev = prevSnap.players.find((p) => p.id === player.id)
      if (prev && player.life < prev.life) {
        lifeLost.set(player.id, (lifeLost.get(player.id) ?? 0) + (prev.life - player.life))
      }
    }
    if (ev.kind === 'commander_damage' && ev.delta && ev.delta > 0 && ev.relatedId) {
      cmdrDealt.set(ev.relatedId, (cmdrDealt.get(ev.relatedId) ?? 0) + ev.delta)
    }
    if (ev.kind === 'attack' && ev.delta && ev.delta > 0 && ev.playerId && ev.detail?.includes('統率')) {
      cmdrDealt.set(ev.playerId, (cmdrDealt.get(ev.playerId) ?? 0) + ev.delta)
    }
    if (ev.kind === 'turn' && ev.playerId && ev.delta) {
      longestTurn.set(ev.playerId, Math.max(longestTurn.get(ev.playerId) ?? 0, ev.delta))
    }
    for (const player of frame.snap.players) {
      const prevMin = minLife.get(player.id) ?? player.life
      if (player.life < prevMin) minLife.set(player.id, player.life)
      if (player.life === 1) survivedOne.add(player.id)
      const rec = player.life - (minLife.get(player.id) ?? player.life)
      recovered.set(player.id, Math.max(recovered.get(player.id) ?? 0, rec))
    }
  }

  const byId = (id: string) => last.players.find((p) => p.id === id)

  const threatId = [...cmdrDealt.entries()].sort((a, b) => b[1] - a[1])[0]
  if (threatId && threatId[1] > 0) {
    const player = byId(threatId[0])
    if (player) {
      awards.push({
        id: 'threat',
        title: '最大の脅威',
        playerName: player.name,
        detail: `統率者ダメージを合計 ${threatId[1]} 点与えた`,
      })
    }
  } else {
    const lost = [...lifeLost.entries()].sort((a, b) => b[1] - a[1])[0]
    // threat fallback: who caused the table to lose life is hard; use highest remaining life among living
    const leader = [...last.players].sort((a, b) => b.life - a.life)[0]
    if (leader && lost) {
      awards.push({
        id: 'threat',
        title: '最大の脅威',
        playerName: leader.name,
        detail: `最終ライフ ${leader.life} で卓の空気を支配した`,
      })
    }
  }

  const bag = [...lifeLost.entries()].sort((a, b) => b[1] - a[1])[0]
  if (bag && bag[1] > 0) {
    const player = byId(bag[0])
    if (player) {
      awards.push({
        id: 'sandbag',
        title: 'サンドバッグ賞',
        playerName: player.name,
        detail: `合計 ${bag[1]} 点のライフを失った`,
      })
    }
  }

  const phoenix = [...recovered.entries()].sort((a, b) => b[1] - a[1])[0]
  if (phoenix && phoenix[1] >= 5) {
    const player = byId(phoenix[0])
    if (player) {
      awards.push({
        id: 'phoenix',
        title: '不死鳥賞',
        playerName: player.name,
        detail: `最低ライフから ${phoenix[1]} 点まで戻した`,
      })
    }
  } else {
    const one = [...survivedOne][0]
    const player = one ? byId(one) : undefined
    if (player) {
      awards.push({
        id: 'phoenix',
        title: '不死鳥賞',
        playerName: player.name,
        detail: 'ライフ1の崖っぷちを一度は見た',
      })
    }
  }

  const think = [...longestTurn.entries()].sort((a, b) => b[1] - a[1])[0]
  if (think && think[1] >= 20) {
    const player = byId(think[0])
    if (player) {
      awards.push({
        id: 'thinker',
        title: '長考マスター',
        playerName: player.name,
        detail: `最長ターン ${think[1]} 秒`,
      })
    }
  }

  return awards
}

export function lifeHistories(frames: Frame[]): { player: Player; points: LifePoint[] }[] {
  const last = frames[frames.length - 1]?.snap
  if (!last) return []
  return last.players.map((player) => ({
    player,
    points: lifeSeries(frames, player.id),
  }))
}

export function summarizePlayer(frames: Frame[], playerId: string) {
  const series = lifeSeries(frames, playerId)
  const lives = series.map((p) => p.life)
  const start = lives[0] ?? 0
  const end = lives[lives.length - 1] ?? start
  const min = lives.length ? Math.min(...lives) : start
  const max = lives.length ? Math.max(...lives) : start
  return { start, end, min, max, series }
}

export function currentSnapshot(frames: Frame[], cursor: number): Snapshot {
  return frames[Math.max(0, Math.min(cursor, frames.length - 1))].snap
}
