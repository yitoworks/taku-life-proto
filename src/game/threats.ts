import type { GameMode, Player } from '../types'
import { SOLO_OPPONENT_ID } from './mechanics'

export interface CommanderThreat {
  attackerId: string
  attackerName: string
  themeId: string
  slot: 'primary' | 'partner'
  value: number
}

export interface ThreatAttacker {
  id: string
  name: string
  themeId: string
  partners: boolean
}

export function threatAttackers(
  player: Player,
  tablePlayers: Player[],
  mode: GameMode,
): ThreatAttacker[] {
  if (mode === 'solo') {
    return [
      {
        id: SOLO_OPPONENT_ID,
        name: '対戦相手',
        themeId: 'silver',
        partners: player.soloOpponentPartners,
      },
    ]
  }
  return tablePlayers
    .filter((other) => other.id !== player.id)
    .map((other) => ({
      id: other.id,
      name: other.name,
      themeId: other.themeId,
      partners: other.partners,
    }))
}

export function commanderThreats(
  player: Player,
  tablePlayers: Player[],
  mode: GameMode,
): CommanderThreat[] {
  const threats: CommanderThreat[] = []
  for (const attacker of threatAttackers(player, tablePlayers, mode)) {
    const track = player.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 }
    if (track.primary > 0) {
      threats.push({
        attackerId: attacker.id,
        attackerName: attacker.name,
        themeId: attacker.themeId,
        slot: 'primary',
        value: track.primary,
      })
    }
    if (track.partner > 0) {
      threats.push({
        attackerId: attacker.id,
        attackerName: attacker.name,
        themeId: attacker.themeId,
        slot: 'partner',
        value: track.partner,
      })
    }
  }
  return threats
}

export function commanderChipValue(value: number): string {
  return value >= 18 ? `${value}/21` : String(value)
}

export function poisonChipValue(value: number): string {
  return `${value}/10`
}
