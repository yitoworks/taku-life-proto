import { useEffect, useMemo, useState } from 'react'
import { isSidewaysRotation } from '../game/layout'
import type { Rotation } from '../types'

type Op = '+' | '−' | '×' | '÷'
type Token = { kind: 'num'; value: string } | { kind: 'op'; value: Op }

interface KeypadProps {
  playerName: string
  currentLife: number
  rotation?: Rotation
  onCancel: () => void
  onSet: (value: number) => void
  onDelta: (delta: number) => void
}

interface EvalResult {
  value: number | null
  invalid: boolean
}

const MAX_DIGITS = 6
const MAX_TOKENS = 16

function isOp(token: Token | undefined): token is { kind: 'op'; value: Op } {
  return token?.kind === 'op'
}

function isNum(token: Token | undefined): token is { kind: 'num'; value: string } {
  return token?.kind === 'num'
}

function applyOp(left: number, op: Op, right: number): number | null {
  if (op === '+') return left + right
  if (op === '−') return left - right
  if (op === '×') return left * right
  if (right === 0) return null
  return Math.trunc(left / right)
}

function evaluate(tokens: Token[]): EvalResult {
  if (tokens.length === 0) return { value: null, invalid: false }

  const usable = isOp(tokens[tokens.length - 1]) ? tokens.slice(0, -1) : tokens
  if (usable.length === 0 || usable.length % 2 === 0) return { value: null, invalid: false }

  const values: number[] = []
  const ops: Op[] = []
  for (let i = 0; i < usable.length; i += 1) {
    const token = usable[i]
    if (i % 2 === 0) {
      if (!isNum(token) || token.value === '') return { value: null, invalid: true }
      values.push(Number(token.value))
    } else if (isOp(token)) {
      ops.push(token.value)
    } else {
      return { value: null, invalid: true }
    }
  }

  const reducedValues = [values[0]]
  const reducedOps: Op[] = []
  for (let i = 0; i < ops.length; i += 1) {
    const op = ops[i]
    const right = values[i + 1]
    if (op === '×' || op === '÷') {
      const next = applyOp(reducedValues[reducedValues.length - 1], op, right)
      if (next === null) return { value: null, invalid: true }
      reducedValues[reducedValues.length - 1] = next
    } else {
      reducedOps.push(op)
      reducedValues.push(right)
    }
  }

  let result = reducedValues[0]
  for (let i = 0; i < reducedOps.length; i += 1) {
    const next = applyOp(result, reducedOps[i], reducedValues[i + 1])
    if (next === null) return { value: null, invalid: true }
    result = next
  }
  return { value: result, invalid: false }
}

function formatExpr(tokens: Token[]): string {
  return tokens.map((token) => (token.kind === 'op' ? ` ${token.value} ` : token.value)).join('')
}

function appendDigit(tokens: Token[], digit: string): Token[] {
  const last = tokens[tokens.length - 1]
  if (isNum(last)) {
    const next = `${last.value}${digit}`.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS)
    return [...tokens.slice(0, -1), { kind: 'num', value: next }]
  }
  if (tokens.length >= MAX_TOKENS) return tokens
  return [...tokens, { kind: 'num', value: digit }]
}

export function Keypad({
  playerName,
  currentLife,
  rotation = 0,
  onCancel,
  onSet,
  onDelta,
}: KeypadProps) {
  const [tokens, setTokens] = useState<Token[]>([])
  const [fromCurrent, setFromCurrent] = useState(false)

  const empty = tokens.length === 0
  const endsWithOp = isOp(tokens[tokens.length - 1])
  const evaluated = useMemo(() => evaluate(tokens), [tokens])
  const complete = !empty && !endsWithOp && !evaluated.invalid && evaluated.value !== null
  const preview = complete && evaluated.value !== null ? evaluated.value : currentLife
  const expr = formatExpr(tokens)
  const singleNumber = tokens.length === 1 && isNum(tokens[0])

  const reset = () => {
    setTokens([])
    setFromCurrent(false)
  }

  const pushDigit = (digit: string) => {
    setTokens((prev) => appendDigit(prev, digit))
  }

  const pushOp = (op: Op) => {
    if (tokens.length === 0) {
      setFromCurrent(true)
      setTokens([
        { kind: 'num', value: String(currentLife) },
        { kind: 'op', value: op },
      ])
      return
    }
    setTokens((prev) => {
      if (isOp(prev[prev.length - 1])) {
        return [...prev.slice(0, -1), { kind: 'op', value: op }]
      }
      if (prev.length >= MAX_TOKENS) return prev
      return [...prev, { kind: 'op', value: op }]
    })
  }

  const backspace = () => {
    if (tokens.length === 0) return
    const last = tokens[tokens.length - 1]
    let next = tokens
    if (isOp(last)) next = tokens.slice(0, -1)
    else if (last.value.length > 1) {
      next = [...tokens.slice(0, -1), { kind: 'num', value: last.value.slice(0, -1) }]
    } else next = tokens.slice(0, -1)

    if ((fromCurrent && next.length <= 1) || next.length === 0) {
      reset()
      return
    }
    setTokens(next)
  }

  const confirm = () => {
    if (!complete || evaluated.value === null) return
    if (fromCurrent) onDelta(evaluated.value - currentLife)
    else onSet(evaluated.value)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel()
        return
      }
      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault()
        pushDigit(event.key)
        return
      }
      if (event.key === '+') {
        event.preventDefault()
        pushOp('+')
        return
      }
      if (event.key === '-' || event.key === '−') {
        event.preventDefault()
        pushOp('−')
        return
      }
      if (event.key === '*' || event.key === 'x' || event.key === '×') {
        event.preventDefault()
        pushOp('×')
        return
      }
      if (event.key === '/' || event.key === '÷') {
        event.preventDefault()
        pushOp('÷')
        return
      }
      if (event.key === 'Backspace') {
        event.preventDefault()
        backspace()
        return
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        confirm()
        return
      }
      if (event.key === 'c' || event.key === 'C') {
        event.preventDefault()
        reset()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const sideways = isSidewaysRotation(rotation)
  const header = (
    <header className="sheet-head">
      <h2>{playerName} のライフ</h2>
      <button type="button" className="ghost-btn" onClick={onCancel}>
        キャンセル
      </button>
    </header>
  )
  const hero = (
    <div className="keypad-hero" aria-live="polite">
      <div
        className={`keypad-input calc ${empty ? 'awaiting' : ''} ${evaluated.invalid ? 'invalid' : ''}`}
        role="textbox"
        aria-readonly="true"
        aria-label={empty ? `現在のライフ ${currentLife}` : `入力中 ${expr}`}
      >
        {empty ? <span className="keypad-placeholder">{currentLife}</span> : null}
        {!empty ? (
          <strong className={`keypad-hero-value ${singleNumber ? '' : 'expr'}`}>{expr}</strong>
        ) : null}
        <span className="keypad-caret" aria-hidden="true" />
      </div>
      <div className="keypad-subreadout">
        <span>
          {playerName}：{currentLife} → {evaluated.invalid ? '—' : preview}
        </span>
      </div>
    </div>
  )
  const calc = (
    <div className="keypad-calc">
      {['7', '8', '9'].map((digit) => (
        <button key={digit} type="button" onClick={() => pushDigit(digit)}>
          {digit}
        </button>
      ))}
      <button type="button" className="op" onClick={() => pushOp('÷')}>
        ÷
      </button>
      {['4', '5', '6'].map((digit) => (
        <button key={digit} type="button" onClick={() => pushDigit(digit)}>
          {digit}
        </button>
      ))}
      <button type="button" className="op" onClick={() => pushOp('×')}>
        ×
      </button>
      {['1', '2', '3'].map((digit) => (
        <button key={digit} type="button" onClick={() => pushDigit(digit)}>
          {digit}
        </button>
      ))}
      <button type="button" className="op" onClick={() => pushOp('−')}>
        −
      </button>
      <button type="button" onClick={reset}>
        C
      </button>
      <button type="button" onClick={() => pushDigit('0')}>
        0
      </button>
      <button type="button" onClick={backspace}>
        ⌫
      </button>
      <button type="button" className="op" onClick={() => pushOp('+')}>
        +
      </button>
    </div>
  )
  const confirmBtn = (
    <button type="button" className="primary-btn" disabled={!complete} onClick={confirm}>
      ログに残して確定
    </button>
  )

  return (
    <div className="sheet-root keypad-root" role="dialog" aria-modal="true" aria-label="ライフ入力">
      <button type="button" className="sheet-backdrop" aria-label="閉じる" onClick={onCancel} />
      <div
        className={`sheet-panel keypad-panel r${rotation} ${sideways ? 'sideways' : 'portrait'}`}
        data-rotation={rotation}
        style={{ transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
      >
        {sideways ? (
          <div className="keypad-landscape">
            <div className="keypad-landscape-main">
              {header}
              {hero}
              {confirmBtn}
            </div>
            {calc}
          </div>
        ) : (
          <>
            {header}
            <div className="sheet-body">
              {hero}
              {calc}
              {confirmBtn}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
