import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../src/App'
import { DEFAULT_SETTINGS, defaultSetup } from '../src/game/defaults'
import { startGame } from '../src/game/engine'
import type { GameRecord, Player } from '../src/types'

function seedFourPlayerGame(mutate?: (players: Player[]) => void) {
  const setup = defaultSetup('commander', 4)
  const frame = startGame(setup)
  mutate?.(frame.snap.players)
  const record: GameRecord = {
    version: 1,
    setup,
    settings: {
      ...DEFAULT_SETTINGS,
      sound: false,
      idleDim: false,
      wakeLock: false,
      humor: false,
    },
    frames: [frame],
    cursor: 0,
    finished: false,
  }
  localStorage.setItem('taku-life:settings:v1', JSON.stringify(record.settings))
  localStorage.setItem('taku-life:game:v1', JSON.stringify(record))
  return frame.snap.players
}

function tileByPlayerId(playerId: string) {
  const tile = document.querySelector(`[data-player-id="${playerId}"] .tile`)
  if (!(tile instanceof HTMLElement)) {
    throw new Error(`missing tile ${playerId}`)
  }
  return tile
}

function tap(element: HTMLElement) {
  fireEvent.pointerDown(element, {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: 12,
    clientY: 12,
  })
}

function tapAttack(playerName: string) {
  const handle = screen.getByRole('button', {
    name: `${playerName} の攻撃。ドラッグするかタップして対象を選ぶ`,
  })
  fireEvent.pointerDown(handle, {
    pointerId: 7,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: 20,
    clientY: 20,
  })
  fireEvent.pointerUp(window, {
    pointerId: 7,
    pointerType: 'touch',
    isPrimary: true,
    clientX: 20,
    clientY: 20,
  })
}

describe('temporary full-tile counter mode', () => {
  it('opens poison as a full-tile counter and stays open at 0 until returning to life', () => {
    const players = seedFourPlayerGame((table) => {
      table[2].poison = 1
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー3 の毒 1' }))

    const tile = tileByPlayerId(players[2].id)
    expect(tile).toHaveAttribute('data-temp-mode', 'poison')
    expect(within(tile).getByText('毒')).toBeInTheDocument()
    expect(within(tile).getByText('/ 10')).toBeInTheDocument()
    expect(within(tile).getByRole('button', { name: 'ライフに戻る' })).toBeInTheDocument()
    expect(within(tile).queryByRole('button', { name: 'プレイヤー3 のライフを減らす' })).not.toBeInTheDocument()
    expect(document.querySelector('.threat-stepper')).toBeNull()

    tap(within(tile).getByRole('button', { name: 'プレイヤー3 のカウンターを減らす' }))
    expect(within(tile).getByText('0')).toBeInTheDocument()
    expect(tile).toHaveAttribute('data-temp-mode', 'poison')
    expect(within(tile).getByRole('button', { name: 'ライフに戻る' })).toBeInTheDocument()

    tap(within(tile).getByRole('button', { name: 'プレイヤー3 のカウンターを増やす' }))
    expect(within(tile).getByText('1')).toBeInTheDocument()

    tap(within(tile).getByRole('button', { name: 'プレイヤー3 のカウンターを減らす' }))
    fireEvent.click(within(tile).getByRole('button', { name: 'ライフに戻る' }))

    expect(tile).not.toHaveAttribute('data-temp-mode')
    expect(screen.queryByRole('button', { name: 'プレイヤー3 の毒 0' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'プレイヤー3 のライフを減らす' })).toBeInTheDocument()
  })

  it('opens commander damage as a full-tile counter with attacker identity', () => {
    const players = seedFourPlayerGame((table) => {
      table[2].commanderDamage[table[0].id] = { primary: 7, partner: 0 }
    })
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: 'プレイヤー1 からの統率者ダメージ 7' }),
    )

    const tile = tileByPlayerId(players[2].id)
    expect(tile).toHaveAttribute('data-temp-mode', 'commander')
    expect(within(tile).getByText('プレイヤー1')).toBeInTheDocument()
    expect(within(tile).getByText('7')).toBeInTheDocument()
    expect(within(tile).getByText('/ 21')).toBeInTheDocument()

    tap(within(tile).getByRole('button', { name: 'プレイヤー3 のカウンターを増やす' }))
    expect(within(tile).getByText('8')).toBeInTheDocument()

    fireEvent.click(within(tile).getByRole('button', { name: 'ライフに戻る' }))
    expect(tile).not.toHaveAttribute('data-temp-mode')
    expect(
      screen.getByRole('button', { name: 'プレイヤー1 からの統率者ダメージ 8' }),
    ).toBeInTheDocument()
  })

  it('keeps other seats interactive while one tile is in counter mode', () => {
    const players = seedFourPlayerGame((table) => {
      table[0].poison = 3
      table[1].energy = 2
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー1 の毒 3' }))
    expect(tileByPlayerId(players[0].id)).toHaveAttribute('data-temp-mode', 'poison')

    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー2 のエネルギー 2' }))
    expect(tileByPlayerId(players[1].id)).toHaveAttribute('data-temp-mode', 'energy')
    expect(tileByPlayerId(players[0].id)).toHaveAttribute('data-temp-mode', 'poison')

    const other = tileByPlayerId(players[3].id)
    tap(within(other).getByRole('button', { name: 'プレイヤー4 のライフを減らす' }))
    expect(within(other).getByRole('button', { name: 'プレイヤー4 のライフを数字で入力' })).toHaveTextContent(
      '39',
    )
  })

  it('opens the same full-tile mode for commander tax and energy', () => {
    const players = seedFourPlayerGame((table) => {
      table[1].commanderTax = 2
      table[1].energy = 4
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー2 の統率者税 2' }))
    const tile = tileByPlayerId(players[1].id)
    expect(tile).toHaveAttribute('data-temp-mode', 'commanderTax')
    expect(within(tile).getByText('税')).toBeInTheDocument()
    expect(within(tile).getByText('2')).toBeInTheDocument()

    tap(within(tile).getByRole('button', { name: 'プレイヤー2 のカウンターを増やす' }))
    expect(within(tile).getByText('3')).toBeInTheDocument()

    fireEvent.click(within(tile).getByRole('button', { name: 'ライフに戻る' }))
    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー2 のエネルギー 4' }))
    expect(tile).toHaveAttribute('data-temp-mode', 'energy')
    expect(within(tile).getByText('EN')).toBeInTheDocument()
    expect(within(tile).getByText('4')).toBeInTheDocument()
  })

  it('shows 最高速度 in speed counter mode and clamps at 4', () => {
    const players = seedFourPlayerGame((table) => {
      table[0].speed = 4
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー1 のスピード 4' }))
    const tile = tileByPlayerId(players[0].id)
    expect(tile).toHaveAttribute('data-temp-mode', 'speed')
    expect(within(tile).getByText('最高速度')).toBeInTheDocument()

    tap(within(tile).getByRole('button', { name: 'プレイヤー1 のカウンターを増やす' }))
    expect(within(tile).getByText('4')).toBeInTheDocument()
    expect(within(tile).getByText('最高速度')).toBeInTheDocument()
  })
})

describe('attacker tile target selection', () => {
  it('switches the attacker tile into pick mode and cancels without a floating banner', () => {
    const players = seedFourPlayerGame()
    render(<App />)

    tapAttack('プレイヤー1')

    expect(document.querySelector('.target-banner')).toBeNull()
    const attacker = tileByPlayerId(players[0].id)
    expect(attacker).toHaveAttribute('data-temp-mode', 'attack-pick')
    expect(within(attacker).getByText('攻撃先をタップ')).toBeInTheDocument()
    expect(within(attacker).getByRole('button', { name: '攻撃先選択をキャンセル' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'プレイヤー2 を攻撃対象にする' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'プレイヤー3 を攻撃対象にする' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'プレイヤー4 を攻撃対象にする' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'プレイヤー1 を攻撃対象にする' })).not.toBeInTheDocument()

    fireEvent.click(within(attacker).getByRole('button', { name: '攻撃先選択をキャンセル' }))

    expect(attacker).not.toHaveAttribute('data-temp-mode')
    expect(screen.getByRole('button', { name: 'プレイヤー1 のライフを減らす' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'プレイヤー2 を攻撃対象にする' })).not.toBeInTheDocument()
  })

  it('exits an open counter screen when attack target selection starts', () => {
    const players = seedFourPlayerGame((table) => {
      table[2].poison = 2
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー3 の毒 2' }))
    expect(tileByPlayerId(players[2].id)).toHaveAttribute('data-temp-mode', 'poison')

    tapAttack('プレイヤー1')
    expect(tileByPlayerId(players[2].id)).not.toHaveAttribute('data-temp-mode')
    expect(tileByPlayerId(players[0].id)).toHaveAttribute('data-temp-mode', 'attack-pick')
    expect(screen.getByRole('button', { name: 'プレイヤー3 を攻撃対象にする' })).toBeInTheDocument()
  })

  it('opens the attack keypad after choosing a target from pick mode', () => {
    seedFourPlayerGame()
    render(<App />)

    tapAttack('プレイヤー1')
    fireEvent.click(screen.getByRole('button', { name: 'プレイヤー3 を攻撃対象にする' }))

    expect(screen.getByRole('heading', { name: /プレイヤー1/ })).toBeInTheDocument()
    expect(document.querySelector('.target-banner')).toBeNull()
  })
})
