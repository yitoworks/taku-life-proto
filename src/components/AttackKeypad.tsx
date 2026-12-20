import { useEffect, useMemo, useState } from 'react'
import type { CombatMods, Player } from '../types'

export interface AttackDraft {
  amount: number
  commander: boolean
  lifelink: boolean
  infect: boolean
  partnerSlot: 'primary' | 'partner'
  stealMonarch: boolean
  stealInitiative: boolean
}

interface AttackKeypadProps {
  attacker: Player
  defender: Player
  initialMods: CombatMods
  onCancel: () => void
  onConfirm: (draft: AttackDraft) => void
}

export function AttackKeypad({
  attacker,
  defender,
  initialMods,
  onCancel,
  onConfirm,
}: AttackKeypadProps) {
  const [raw, setRaw] = useState('')
  const [commander, setCommander] = useState(initialMods.commander)
  const [lifelink, setLifelink] = useState(initialMods.lifelink)
  const [infect, setInfect] = useState(initialMods.infect)
  const [partnerSlot, setPartnerSlot] = useState<'primary' | 'partner'>('primary')
  const [stealMonarch, setStealMonarch] = useState(defender.monarch)
  const [stealInitiative, setStealInitiative] = useState(defender.initiative)

  const amount = raw === '' ? null : Number(raw)
  const n = amount ?? 0

  const preview = useMemo(() => {
    const defenderLife = infect ? defender.life : defender.life - n
    const attackerLife = lifelink ? attacker.life + n : attacker.life
    const track = defender.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 }
    const slot: 'primary' | 'partner' =
      partnerSlot === 'partner' && attacker.partners ? 'partner' : 'primary'
    const commanderAfter = commander ? track[slot] + n : track[slot]
    const poisonAfter = infect ? defender.poison + n : defender.poison
    return { defenderLife, attackerLife, commanderAfter, poisonAfter, slot }
  }, [attacker, commander, defender, infect, lifelink, n, partnerSlot])

  const push = (digit: string) => {
    setRaw((prev) => {
      const next = `${prev}${digit}`.replace(/^0+(?=\d)/, '')
      return next.slice(0, 4)
    })
  }

  const confirm = () => {
    if (amount === null || amount <= 0) return
    onConfirm({
      amount,
      commander,
      lifelink,
      infect,
      partnerSlot: preview.slot,
      stealMonarch: stealMonarch && defender.monarch && amount > 0,
      stealInitiative: stealInitiative && defender.initiative && amount > 0,
    })
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label="攻撃ダメージ入力">
      <button type="button" className="sheet-backdrop" aria-label="閉じる" onClick={onCancel} />
      <div className="sheet-panel keypad-panel">
        <header className="sheet-head">
          <h2>
            {attacker.name} → {defender.name}
          </h2>
          <button type="button" className="ghost-btn" onClick={onCancel}>
            閉じる
          </button>
        </header>
        <div className="sheet-body">
          <p className="hint">攻撃ダメージを入力します。修飾は確定前に切り替えできます。</p>
          <div className="mod-row">
            <button
              type="button"
              className={`mod-pill ${commander ? 'on' : ''}`}
              aria-pressed={commander}
              onClick={() => setCommander((value) => !value)}
            >
              👑 統率
            </button>
            <button
              type="button"
              className={`mod-pill ${lifelink ? 'on' : ''}`}
              aria-pressed={lifelink}
              onClick={() => setLifelink((value) => !value)}
            >
              ❤️ 絆魂
            </button>
            <button
              type="button"
              className={`mod-pill ${infect ? 'on' : ''}`}
              aria-pressed={infect}
              onClick={() => setInfect((value) => !value)}
            >
              ☠️ 毒
            </button>
          </div>
          {commander && attacker.partners ? (
            <div className="seg">
              <button
                type="button"
                className={partnerSlot === 'primary' ? 'on' : ''}
                onClick={() => setPartnerSlot('primary')}
              >
                統率者
              </button>
              <button
                type="button"
                className={partnerSlot === 'partner' ? 'on' : ''}
                onClick={() => setPartnerSlot('partner')}
              >
                パートナー
              </button>
            </div>
          ) : null}
          {n > 0 && defender.monarch ? (
            <label className="toggle">
              <input
                type="checkbox"
                checked={stealMonarch}
                onChange={(event) => setStealMonarch(event.target.checked)}
              />
              統治者を奪う
            </label>
          ) : null}
          {n > 0 && defender.initiative ? (
            <label className="toggle">
              <input
                type="checkbox"
                checked={stealInitiative}
                onChange={(event) => setStealInitiative(event.target.checked)}
              />
              イニシアチブを奪う
            </label>
          ) : null}
          <div className="attack-preview">
            <div>
              <small>防御 {defender.name}</small>
              <strong>
                ライフ {defender.life} → {preview.defenderLife}
              </strong>
              {commander ? (
                <span>
                  統率{' '}
                  {(defender.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 })[preview.slot]} →{' '}
                  {preview.commanderAfter}
                </span>
              ) : null}
              {infect ? (
                <span>
                  毒 {defender.poison} → {preview.poisonAfter}
                </span>
              ) : null}
            </div>
            <div>
              <small>攻撃 {attacker.name}</small>
              <strong>
                ライフ {attacker.life} → {preview.attackerLife}
              </strong>
              {stealMonarch && defender.monarch && n > 0 ? <span>統治者を得る</span> : null}
              {stealInitiative && defender.initiative && n > 0 ? <span>イニシアチブを得る</span> : null}
            </div>
          </div>
          <div className="keypad-readout">
            <strong>{raw || '—'}</strong>
          </div>
          <div className="keypad-grid">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button key={digit} type="button" onClick={() => push(digit)}>
                {digit}
              </button>
            ))}
            <button type="button" onClick={() => setRaw('')}>
              C
            </button>
            <button type="button" onClick={() => push('0')}>
              0
            </button>
            <button type="button" onClick={() => setRaw((prev) => prev.slice(0, -1))}>
              ⌫
            </button>
          </div>
          <button
            type="button"
            className="primary-btn"
            disabled={amount === null || amount <= 0}
            onClick={confirm}
          >
            攻撃を確定
          </button>
        </div>
      </div>
    </div>
  )
}
