import type { LogEvent, Player, Snapshot, ToastItem } from '../types'
import { maxCommanderDamage } from './engine'
import { uid } from './ids'

function toast(text: string, tone: ToastItem['tone'] = 'fun'): ToastItem {
  return { id: uid('t'), text, tone }
}

export function quipsForCommit(
  before: Snapshot,
  after: Snapshot,
  events: LogEvent[],
): ToastItem[] {
  const quips: ToastItem[] = []

  for (const player of after.players) {
    const prev = before.players.find((p) => p.id === player.id)
    if (!prev) continue
    const delta = player.life - prev.life
    if (Math.abs(delta) >= 10) {
      quips.push(
        toast(
          delta < 0
            ? `${player.name} に ${delta}。テーブルが一段沈みました`
            : `${player.name} が +${delta}。急に世界が優しくなった`,
        ),
      )
    }
    if (prev.life > 1 && player.life === 1) {
      quips.push(toast(`${player.name}、ライフ1。まだ物語は終わってない`))
    }
    if (player.life < 0 && player.cantLose) {
      quips.push(toast(`${player.name} がマイナスでも立っている。ルールが目をそらした`))
    }
    if (prev.life - player.life >= 15 && Math.abs(delta) < 15) {
      quips.push(toast(`${player.name} のライフがジェットコースター営業中`))
    }
  }

  for (const ev of events) {
    if (ev.kind === 'commander_damage' && ev.playerId && ev.after !== undefined) {
      const defender = after.players.find((p) => p.id === ev.playerId)
      if (!defender) continue
      const peak = Math.max(ev.after, maxCommanderDamage(defender))
      if (ev.after >= 21) {
        quips.push(toast(`${defender.name}、統率者ダメージ21。これはもう伝説です`, 'lethal'))
      } else if (ev.after >= 18 || peak >= 18) {
        quips.push(toast(`${defender.name} の統率者ダメージが ${Math.max(ev.after, peak)}。あと${21 - Math.max(ev.after, peak)}でおしまい`, 'warn'))
      }
    }

    if (ev.kind === 'attack' && ev.relatedId) {
      const defender = after.players.find((p) => p.id === ev.relatedId)
      const prev = before.players.find((p) => p.id === ev.relatedId)
      if (defender && prev) {
        const peak = maxCommanderDamage(defender)
        const prevPeak = maxCommanderDamage(prev)
        if (peak >= 21 && prevPeak < 21) {
          quips.push(toast(`${defender.name}、統率者ダメージ21。これはもう伝説です`, 'lethal'))
        } else if (peak >= 18 && prevPeak < 18) {
          quips.push(toast(`${defender.name} の統率者ダメージが ${peak}。あと${21 - peak}でおしまい`, 'warn'))
        }
        if (defender.poison >= 8 && defender.poison < 10 && prev.poison < 8) {
          quips.push(toast(`${defender.name} の毒が ${defender.poison}。あと${10 - defender.poison}で退場です`, 'warn'))
        }
        if (defender.poison >= 10 && prev.poison < 10) {
          quips.push(toast(`${defender.name}、毒10。静かに手が止まりました`, 'lethal'))
        }
      }
    }

    if (ev.kind === 'counter' && ev.detail === '毒' && ev.after !== undefined && ev.playerId) {
      const player = after.players.find((p) => p.id === ev.playerId)
      if (player && ev.after >= 8 && ev.after < 10) {
        quips.push(toast(`${player.name} の毒が ${ev.after}。あと${10 - ev.after}で退場です`, 'warn'))
      }
      if (player && ev.after >= 10) {
        quips.push(toast(`${player.name}、毒10。静かに手が止まりました`, 'lethal'))
      }
    }

    if (ev.kind === 'elimination' && ev.playerName) {
      quips.push(toast(`${ev.playerName} が席を立ちました。ヤジの準備はいいですか`))
    }
  }

  const loggedElimination = events.some((ev) => ev.kind === 'elimination')
  if (!loggedElimination) {
    for (const player of after.players) {
      const prev = before.players.find((p) => p.id === player.id)
      if (prev && !prev.eliminated && player.eliminated) {
        quips.push(toast(`${player.name} が席を立ちました。ヤジの準備はいいですか`))
      }
    }
  }

  return quips.slice(0, 2)
}

export function longTurnQuip(player: Player, seconds: number): ToastItem | null {
  if (seconds < 90) return null
  if (seconds < 150) return toast(`${player.name}、長考中… お茶でも淹れますか`)
  return toast(`${player.name} のターン、季節がひとつ過ぎそうです`)
}

export function heckleReaction(text: string): string {
  if (text.includes('マスト')) return 'カウンター構えました（気持ちだけ）'
  if (text.includes('ヘイト')) return 'ヘイト、買った覚えはあります'
  if (text.includes('長考')) return '考えてるんじゃない、味わってるんだ'
  if (text.includes('まだ')) return 'まだいける、たぶん'
  return 'ヤジ、確かに受け取った'
}
