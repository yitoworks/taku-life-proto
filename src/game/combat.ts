import type { CombatMods } from '../types'
import { EMPTY_COMBAT_MODS } from '../types'

export type AttackTone = 'none' | 'commander' | 'lifelink' | 'infect'

const CYCLE: Array<keyof CombatMods | null> = [null, 'commander', 'lifelink', 'infect']

export function attackToneOf(mods: CombatMods): AttackTone {
  if (mods.infect) return 'infect'
  if (mods.lifelink) return 'lifelink'
  if (mods.commander) return 'commander'
  return 'none'
}

export function combatEffectLabel(mods: CombatMods): string {
  const tone = attackToneOf(mods)
  if (tone === 'commander') return '👑 統率'
  if (tone === 'lifelink') return '❤️ 絆魂'
  if (tone === 'infect') return '☠️ 毒'
  return 'なし'
}

export function cycleCombatMods(current: CombatMods): CombatMods {
  const tone = attackToneOf(current)
  const index = tone === 'none' ? 0 : CYCLE.indexOf(tone)
  const next = CYCLE[(index + 1) % CYCLE.length]
  if (!next) return { ...EMPTY_COMBAT_MODS }
  return {
    commander: next === 'commander',
    lifelink: next === 'lifelink',
    infect: next === 'infect',
  }
}
