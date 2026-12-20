import { useEffect, useState } from 'react'

interface KeypadProps {
  playerName: string
  currentLife: number
  onCancel: () => void
  onSet: (value: number) => void
  onDelta: (delta: number) => void
}

export function Keypad({ playerName, currentLife, onCancel, onSet, onDelta }: KeypadProps) {
  const [mode, setMode] = useState<'set' | 'delta'>('delta')
  const [raw, setRaw] = useState('')
  const [sign, setSign] = useState<1 | -1>(-1)

  const parsed = raw === '' ? null : Number(raw)
  const preview =
    parsed === null
      ? currentLife
      : mode === 'set'
        ? parsed
        : currentLife + sign * parsed

  const push = (digit: string) => {
    setRaw((prev) => {
      const next = `${prev}${digit}`.replace(/^0+(?=\d)/, '')
      return next.slice(0, 6)
    })
  }

  const confirm = () => {
    if (parsed === null) return
    if (mode === 'set') onSet(parsed)
    else onDelta(sign * parsed)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label="ライフ入力">
      <button type="button" className="sheet-backdrop" aria-label="閉じる" onClick={onCancel} />
      <div className="sheet-panel keypad-panel">
        <header className="sheet-head">
          <h2>{playerName} のライフ</h2>
          <button type="button" className="ghost-btn" onClick={onCancel}>
            キャンセル
          </button>
        </header>
        <div className="sheet-body">
          <div className="keypad-hero" aria-live="polite">
            <strong className="keypad-hero-value">
              {mode === 'delta' ? (sign < 0 ? '−' : '+') : ''}
              {raw || '—'}
            </strong>
            <div className="keypad-subreadout">
              <span>
                {playerName}：{currentLife} → {preview}
              </span>
            </div>
          </div>
          <div className="seg">
            <button
              type="button"
              className={mode === 'delta' ? 'on' : ''}
              onClick={() => setMode('delta')}
            >
              差分
            </button>
            <button type="button" className={mode === 'set' ? 'on' : ''} onClick={() => setMode('set')}>
              現在ライフを直接セット
            </button>
          </div>
          {mode === 'delta' ? (
            <div className="sign-switch" role="group" aria-label="差分の符号">
              <button
                type="button"
                className={sign < 0 ? 'on minus' : ''}
                onClick={() => setSign(-1)}
              >
                − 減らす
              </button>
              <button
                type="button"
                className={sign > 0 ? 'on plus' : ''}
                onClick={() => setSign(1)}
              >
                + 増やす
              </button>
            </div>
          ) : null}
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
          <button type="button" className="primary-btn" disabled={parsed === null} onClick={confirm}>
            ログに残して確定
          </button>
        </div>
      </div>
    </div>
  )
}
