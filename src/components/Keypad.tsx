import { useEffect, useState } from 'react'

interface KeypadProps {
  playerName: string
  currentLife: number
  onCancel: () => void
  onSet: (value: number) => void
  onDelta: (delta: number) => void
}

export function Keypad({ playerName, currentLife, onCancel, onSet, onDelta }: KeypadProps) {
  const [mode, setMode] = useState<'set' | 'delta'>('set')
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
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label="ライフ直接入力">
      <button type="button" className="sheet-backdrop" aria-label="閉じる" onClick={onCancel} />
      <div className="sheet-panel keypad-panel">
        <header className="sheet-head">
          <h2>{playerName} のライフ</h2>
          <button type="button" className="ghost-btn" onClick={onCancel}>
            閉じる
          </button>
        </header>
        <div className="sheet-body">
          <div className="seg">
            <button type="button" className={mode === 'set' ? 'on' : ''} onClick={() => setMode('set')}>
              直接セット
            </button>
            <button
              type="button"
              className={mode === 'delta' ? 'on' : ''}
              onClick={() => setMode('delta')}
            >
              大きな差分
            </button>
          </div>
          <div className="keypad-readout">
            <span>いま {currentLife}</span>
            <strong>
              {mode === 'delta' ? (sign < 0 ? '−' : '+') : ''}
              {raw || '—'}
            </strong>
            <span>結果 {preview}</span>
          </div>
          <div className="keypad-grid">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button key={digit} type="button" onClick={() => push(digit)}>
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSign((s) => (s === 1 ? -1 : 1))}
              disabled={mode !== 'delta'}
            >
              ±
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
