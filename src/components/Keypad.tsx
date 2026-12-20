import { useEffect, useState } from 'react'

type KeypadMode = 'set' | 'minus' | 'plus'

interface KeypadProps {
  playerName: string
  currentLife: number
  onCancel: () => void
  onSet: (value: number) => void
  onDelta: (delta: number) => void
}

const MODES: { id: KeypadMode; label: string }[] = [
  { id: 'set', label: '＝ 直接セット' },
  { id: 'minus', label: '− 減らす' },
  { id: 'plus', label: '+ 増やす' },
]

export function Keypad({ playerName, currentLife, onCancel, onSet, onDelta }: KeypadProps) {
  const [mode, setMode] = useState<KeypadMode>('set')
  const [raw, setRaw] = useState('')

  const parsed = raw === '' ? null : Number(raw)
  const sign = mode === 'plus' ? 1 : mode === 'minus' ? -1 : 0
  const preview =
    parsed === null ? currentLife : mode === 'set' ? parsed : currentLife + sign * parsed
  const emptySet = mode === 'set' && raw === ''
  const signGlyph = mode === 'minus' ? '−' : mode === 'plus' ? '+' : ''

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
            <div className={`keypad-entry ${emptySet ? 'awaiting' : ''}`}>
              {emptySet ? (
                <>
                  <span className="keypad-from">{currentLife}</span>
                  <span className="keypad-arrow" aria-hidden="true">
                    →
                  </span>
                </>
              ) : null}
              <div
                className={`keypad-input ${mode}`}
                role="textbox"
                aria-readonly="true"
                aria-label={
                  mode === 'set'
                    ? raw
                      ? `入力中のライフ ${raw}`
                      : `新しいライフを入力`
                    : raw
                      ? `入力中 ${signGlyph}${raw}`
                      : `${mode === 'minus' ? '減らす' : '増やす'}量を入力`
                }
              >
                {signGlyph ? <span className="keypad-sign">{signGlyph}</span> : null}
                {raw ? <strong className="keypad-hero-value">{raw}</strong> : null}
                <span className="keypad-caret" aria-hidden="true" />
              </div>
            </div>
            <div className="keypad-subreadout">
              <span>
                {playerName}：{currentLife} → {preview}
              </span>
            </div>
          </div>
          <div className="keypad-mode" role="tablist" aria-label="入力モード">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={mode === item.id}
                className={`${mode === item.id ? 'on' : ''} ${item.id}`}
                onClick={() => setMode(item.id)}
              >
                {item.label}
              </button>
            ))}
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
          <button type="button" className="primary-btn" disabled={parsed === null} onClick={confirm}>
            ログに残して確定
          </button>
        </div>
      </div>
    </div>
  )
}
