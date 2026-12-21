import { useEffect, useMemo, useState } from 'react'
import { isSidewaysRotation } from '../game/layout'
import type { Player, Rotation } from '../types'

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
  rotation?: Rotation
  onCancel: () => void
  onConfirm: (draft: AttackDraft) => void
}

export function AttackKeypad({
  attacker,
  defender,
  rotation = attacker.rotation,
  onCancel,
  onConfirm,
}: AttackKeypadProps) {
  const [raw, setRaw] = useState('')
  const [commander, setCommander] = useState(false)
  const [lifelink, setLifelink] = useState(false)
  const [infect, setInfect] = useState(false)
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

  const sideways = isSidewaysRotation(rotation)
  const header = (
    <header className="sheet-head">
      <h2>
        {attacker.name} → {defender.name}
      </h2>
      <button type="button" className="ghost-btn" onClick={onCancel}>
        キャンセル
      </button>
    </header>
  )
  const hero = (
    <div className="keypad-hero" aria-live="polite">
      <strong className="keypad-hero-value">{raw ? `${raw}点` : '—'}</strong>
      <div className="keypad-subreadout">
        <span>
          {defender.name}：{defender.life} → {preview.defenderLife}
        </span>
        {lifelink ? (
          <span>
            {attacker.name}：{attacker.life} → {preview.attackerLife}
          </span>
        ) : null}
        {commander ? (
          <span>
            統率：
            {(defender.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 })[preview.slot]} →{' '}
            {preview.commanderAfter}
          </span>
        ) : null}
        {infect ? (
          <span>
            毒：{defender.poison} → {preview.poisonAfter}
          </span>
        ) : null}
        {stealMonarch && defender.monarch && n > 0 ? <span>統治者を得る</span> : null}
        {stealInitiative && defender.initiative && n > 0 ? <span>イニシアチブを得る</span> : null}
      </div>
    </div>
  )
  const effects = (
    <>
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
      {defender.monarch || defender.initiative ? (
        <div className="mod-row steal-row">
          {defender.monarch ? (
            <button
              type="button"
              className={`mod-pill ${stealMonarch ? 'on' : ''}`}
              aria-pressed={stealMonarch}
              onClick={() => setStealMonarch((value) => !value)}
            >
              統治者を奪う
            </button>
          ) : null}
          {defender.initiative ? (
            <button
              type="button"
              className={`mod-pill ${stealInitiative ? 'on' : ''}`}
              aria-pressed={stealInitiative}
              onClick={() => setStealInitiative((value) => !value)}
            >
              イニシアチブを奪う
            </button>
          ) : null}
        </div>
      ) : null}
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
    </>
  )
  const numpad = (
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
  )
  const confirmBtn = (
    <button
      type="button"
      className="primary-btn"
      disabled={amount === null || amount <= 0}
      onClick={confirm}
    >
      攻撃を確定
    </button>
  )

  return (
    <div className="sheet-root keypad-root" role="dialog" aria-modal="true" aria-label="攻撃ダメージ入力">
      <button type="button" className="sheet-backdrop" aria-label="閉じる" onClick={onCancel} />
      <div
        className={`sheet-panel keypad-panel r${rotation} ${sideways ? 'sideways' : 'portrait'}`}
        data-rotation={rotation}
        style={{ transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
      >
        {sideways ? (
          <div className="keypad-landscape attack-landscape">
            <div className="keypad-landscape-main">
              {header}
              {hero}
              {effects}
              {confirmBtn}
            </div>
            {numpad}
          </div>
        ) : (
          <>
            {header}
            <div className="sheet-body">
              {hero}
              {effects}
              {numpad}
              {confirmBtn}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
