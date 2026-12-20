import { useMemo, useState } from 'react'
import { cantLoseLabel } from '../game/labels'
import { nextRotation } from '../game/layout'
import { RING_LEVELS, roomById, SOLO_OPPONENT_ID, SPEED_HINTS, UNDERCITY_ROOMS } from '../game/mechanics'
import type { GameApi } from '../hooks/useGame'
import type { GameMode, Player, Rotation } from '../types'
import { MANA_COLORS, MANA_LABEL, SEAT_THEMES } from '../types'

type DetailTab = 'combat' | 'gimmick' | 'seat'
type GimmickId =
  | 'energy'
  | 'experience'
  | 'rad'
  | 'storm'
  | 'mana'
  | 'speed'
  | 'ring'
  | 'monarch'
  | 'initiative'
  | 'citysBlessing'

const GIMMICKS: { id: GimmickId; label: string }[] = [
  { id: 'energy', label: 'エネルギー' },
  { id: 'experience', label: '経験' },
  { id: 'rad', label: 'ラド' },
  { id: 'storm', label: 'ストーム' },
  { id: 'mana', label: '浮きマナ' },
  { id: 'speed', label: 'スピード/最高速度' },
  { id: 'ring', label: '指輪の誘惑' },
  { id: 'monarch', label: '統治者' },
  { id: 'initiative', label: 'イニシアチブ/地下街' },
  { id: 'citysBlessing', label: '都市の祝福' },
]

interface PlayerPanelProps {
  game: GameApi
  player: Player
  mode: GameMode
  onClose: () => void
  onKeypad: () => void
}

function Stepper({
  label,
  value,
  onMinus,
  onPlus,
  hot,
}: {
  label: string
  value: number
  onMinus: () => void
  onPlus: () => void
  hot?: boolean
}) {
  return (
    <div className={`step-row ${hot ? 'hot' : ''}`}>
      <span>{label}</span>
      <div>
        <button type="button" onClick={onMinus}>
          −
        </button>
        <strong>{value}</strong>
        <button type="button" onClick={onPlus}>
          +
        </button>
      </div>
    </div>
  )
}

function manaActive(player: Player): boolean {
  return MANA_COLORS.some((color) => player.mana[color] > 0)
}

function gimmickLive(player: Player, id: GimmickId): boolean {
  if (id === 'mana') return manaActive(player)
  if (id === 'monarch') return player.monarch
  if (id === 'initiative') {
    return player.initiative || !!player.undercityRoom || player.undercityCompleted > 0
  }
  if (id === 'citysBlessing') return player.citysBlessing
  if (id === 'ring') return player.ring > 0 || player.ringBearer.trim().length > 0
  return player[id] > 0
}

export function PlayerPanel({ game, player, mode, onClose, onKeypad }: PlayerPanelProps) {
  const [tab, setTab] = useState<DetailTab>('combat')
  const [added, setAdded] = useState<GimmickId[]>([])
  const others = game.snap?.players.filter((p) => p.id !== player.id) ?? []
  const currentRoom = roomById(player.undercityRoom)
  const nextRooms = currentRoom
    ? UNDERCITY_ROOMS.filter((room) => currentRoom.next.includes(room.id))
    : UNDERCITY_ROOMS.filter((room) => room.id === 'entrance')

  const enabled = useMemo(() => {
    const set = new Set<GimmickId>(added)
    for (const gimmick of GIMMICKS) {
      if (gimmickLive(player, gimmick.id)) set.add(gimmick.id)
    }
    return set
  }, [added, player])

  const addGimmick = (id: GimmickId) => {
    setAdded((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  return (
    <div
      className="tile-detail"
      role="dialog"
      aria-label={`${player.name} の詳細`}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <header className="tile-detail-head">
        <strong>{player.name}</strong>
        <button type="button" className="ghost-btn" onClick={onClose}>
          閉じる
        </button>
      </header>
      <div className="seg detail-tabs" role="tablist" aria-label="詳細の切り替え">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'combat'}
          className={tab === 'combat' ? 'on' : ''}
          onClick={() => setTab('combat')}
        >
          戦闘・毒
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'gimmick'}
          className={tab === 'gimmick' ? 'on' : ''}
          onClick={() => setTab('gimmick')}
        >
          ギミック
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'seat'}
          className={tab === 'seat' ? 'on' : ''}
          onClick={() => setTab('seat')}
        >
          席
        </button>
      </div>

      <div className="tile-detail-body">
        {tab === 'combat' ? (
          <>
            <section className="panel-block">
              <div className="life-edit">
                <div>
                  <small>ライフ</small>
                  <strong>{player.life}</strong>
                </div>
                <button type="button" className="primary-btn" onClick={onKeypad}>
                  数字で入力
                </button>
              </div>
            </section>
            <section className="panel-block">
              <h3>毒 / 統率者税</h3>
              <Stepper
                label="毒"
                value={player.poison}
                hot={player.poison >= 8}
                onMinus={() => game.changeCounter(player.id, 'poison', -1)}
                onPlus={() => game.changeCounter(player.id, 'poison', 1)}
              />
              <Stepper
                label="統率者税"
                value={player.commanderTax}
                onMinus={() => game.changeCounter(player.id, 'commanderTax', -1)}
                onPlus={() => game.changeCounter(player.id, 'commanderTax', 1)}
              />
            </section>
            <section className="panel-block">
              <h3>統率者ダメージ</h3>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={game.settings.syncCommanderDamage}
                  onChange={(event) => game.setSettings({ syncCommanderDamage: event.target.checked })}
                />
                ライフと同期
              </label>
              {(mode === 'solo' ? [{ id: SOLO_OPPONENT_ID, name: '対戦相手' }] : others).map((attacker) => {
                const track = player.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 }
                const attackerPlayer = game.snap?.players.find((p) => p.id === attacker.id)
                const showPartner =
                  mode === 'solo' ? player.soloOpponentPartners : !!attackerPlayer?.partners
                return (
                  <div key={attacker.id} className="cmdr-block">
                    <h4>{attacker.name}</h4>
                    <Stepper
                      label="統率者"
                      value={track.primary}
                      hot={track.primary >= 18}
                      onMinus={() => game.changeCommanderDamage(player.id, attacker.id, 'primary', -1)}
                      onPlus={() => game.changeCommanderDamage(player.id, attacker.id, 'primary', 1)}
                    />
                    {showPartner ? (
                      <Stepper
                        label="パートナー"
                        value={track.partner}
                        hot={track.partner >= 18}
                        onMinus={() => game.changeCommanderDamage(player.id, attacker.id, 'partner', -1)}
                        onPlus={() => game.changeCommanderDamage(player.id, attacker.id, 'partner', 1)}
                      />
                    ) : null}
                  </div>
                )
              })}
            </section>
          </>
        ) : null}

        {tab === 'gimmick' ? (
          <>
            {enabled.size === 0 ? (
              <p className="hint">いま使っているギミックはありません。下から追加できます。</p>
            ) : null}

            {enabled.has('energy') ? (
              <section className="panel-block">
                <h3>エネルギー</h3>
                <Stepper
                  label="エネルギー"
                  value={player.energy}
                  onMinus={() => game.changeCounter(player.id, 'energy', -1)}
                  onPlus={() => game.changeCounter(player.id, 'energy', 1)}
                />
              </section>
            ) : null}
            {enabled.has('experience') ? (
              <section className="panel-block">
                <h3>経験</h3>
                <Stepper
                  label="経験"
                  value={player.experience}
                  onMinus={() => game.changeCounter(player.id, 'experience', -1)}
                  onPlus={() => game.changeCounter(player.id, 'experience', 1)}
                />
              </section>
            ) : null}
            {enabled.has('rad') ? (
              <section className="panel-block">
                <h3>ラド</h3>
                <Stepper
                  label="ラド"
                  value={player.rad}
                  onMinus={() => game.changeCounter(player.id, 'rad', -1)}
                  onPlus={() => game.changeCounter(player.id, 'rad', 1)}
                />
              </section>
            ) : null}
            {enabled.has('storm') ? (
              <section className="panel-block">
                <h3>ストーム</h3>
                <Stepper
                  label="ストーム"
                  value={player.storm}
                  onMinus={() => game.changeCounter(player.id, 'storm', -1)}
                  onPlus={() => game.changeCounter(player.id, 'storm', 1)}
                />
              </section>
            ) : null}
            {enabled.has('mana') ? (
              <section className="panel-block">
                <h3>浮きマナ</h3>
                <div className="mana-grid">
                  {MANA_COLORS.map((color) => (
                    <Stepper
                      key={color}
                      label={MANA_LABEL[color]}
                      value={player.mana[color]}
                      onMinus={() => game.changeMana(player.id, color, -1)}
                      onPlus={() => game.changeMana(player.id, color, 1)}
                    />
                  ))}
                </div>
              </section>
            ) : null}
            {enabled.has('speed') ? (
              <section className="panel-block">
                <h3>スピード / 最高速度</h3>
                <Stepper
                  label="スピード"
                  value={player.speed}
                  onMinus={() => game.changeCounter(player.id, 'speed', -1)}
                  onPlus={() => game.changeCounter(player.id, 'speed', 1)}
                />
                {player.speed >= 4 ? (
                  <div className="max-badge">最高速度</div>
                ) : (
                  <p className="hint">{SPEED_HINTS[player.speed] ?? SPEED_HINTS[0]}</p>
                )}
              </section>
            ) : null}
            {enabled.has('ring') ? (
              <section className="panel-block">
                <h3>指輪の誘惑</h3>
                <Stepper
                  label="誘惑された回数"
                  value={player.ring}
                  onMinus={() => game.changeCounter(player.id, 'ring', -1)}
                  onPlus={() => game.changeCounter(player.id, 'ring', 1)}
                />
                <label className="field">
                  指輪所持者
                  <input
                    defaultValue={player.ringBearer}
                    placeholder="クリーチャー名"
                    onBlur={(event) => game.changeRingBearer(player.id, event.target.value)}
                  />
                </label>
                <ol className="reminder-list">
                  {RING_LEVELS.map((level) => (
                    <li key={level.level} className={player.ring >= level.level ? 'on' : ''}>
                      <strong>{level.title}</strong>
                      <span>{level.text}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            {enabled.has('monarch') ? (
              <section className="panel-block">
                <h3>統治者</h3>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={player.monarch}
                    onChange={(event) => game.changeFlag(player.id, 'monarch', event.target.checked)}
                  />
                  統治者
                </label>
              </section>
            ) : null}
            {enabled.has('initiative') ? (
              <section className="panel-block">
                <h3>イニシアチブ / 地下街</h3>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={player.initiative}
                    onChange={(event) => game.changeFlag(player.id, 'initiative', event.target.checked)}
                  />
                  イニシアチブ
                </label>
                <p className="hint">
                  {player.initiative ? 'いまイニシアチブを持っています。' : 'イニシアチブは他の席にあります。'}
                  {player.undercityCompleted > 0 ? ` 踏破 ${player.undercityCompleted} 回。` : ''}
                </p>
                {currentRoom ? (
                  <div className="room-now">
                    <strong>{currentRoom.name}</strong>
                    <span>{currentRoom.effect}</span>
                  </div>
                ) : (
                  <p className="hint">まだ地下街に入っていません。</p>
                )}
                <div className="room-actions">
                  {nextRooms.map((room) => (
                    <button key={room.id} type="button" onClick={() => game.setUndercityRoom(player.id, room.id)}>
                      {currentRoom ? `${room.name}へ` : '秘密の入り口に入る'}
                    </button>
                  ))}
                  {currentRoom?.id === 'throne' ? (
                    <button type="button" className="primary-btn" onClick={() => game.completeUndercity(player.id)}>
                      地下街を踏破
                    </button>
                  ) : null}
                  {player.undercityRoom ? (
                    <button type="button" className="ghost-btn" onClick={() => game.setUndercityRoom(player.id, null)}>
                      進行をリセット
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}
            {enabled.has('citysBlessing') ? (
              <section className="panel-block">
                <h3>都市の祝福</h3>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={player.citysBlessing}
                    onChange={(event) => game.changeFlag(player.id, 'citysBlessing', event.target.checked)}
                  />
                  都市の祝福
                </label>
              </section>
            ) : null}

            <section className="panel-block">
              <h3>＋ ギミックを追加</h3>
              <div className="gimmick-chips">
                {GIMMICKS.map((gimmick) => (
                  <button
                    key={gimmick.id}
                    type="button"
                    className={enabled.has(gimmick.id) ? 'on' : ''}
                    onClick={() => addGimmick(gimmick.id)}
                  >
                    {gimmick.label}
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {tab === 'seat' ? (
          <section className="panel-block">
            {mode !== 'solo' ? (
              <div className="seat-rotate">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => game.changePlayerMeta(player.id, { rotation: nextRotation(player.rotation) })}
                >
                  ↻ 90°回転
                </button>
                <div className="rot-row" role="group" aria-label="席の向き">
                  {([0, 90, 180, 270] as Rotation[]).map((rotation) => (
                    <button
                      key={rotation}
                      type="button"
                      className={player.rotation === rotation ? 'on' : ''}
                      onClick={() => game.changePlayerMeta(player.id, { rotation })}
                    >
                      {rotation}°
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <label className="field">
              名前
              <input
                defaultValue={player.name}
                onBlur={(event) => game.changePlayerMeta(player.id, { name: event.target.value })}
              />
            </label>
            <div className="theme-row">
              {SEAT_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={player.themeId === theme.id ? 'on' : ''}
                  style={{ background: theme.bg, color: theme.accent }}
                  onClick={() => game.changePlayerMeta(player.id, { themeId: theme.id })}
                >
                  {theme.name}
                </button>
              ))}
            </div>
            {mode === 'solo' ? (
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={player.soloOpponentPartners}
                  onChange={(event) => game.changeSoloOpponentPartners(player.id, event.target.checked)}
                />
                相手の統率者はパートナー
              </label>
            ) : (
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={player.partners}
                  onChange={(event) => game.changePartners(player.id, event.target.checked)}
                />
                この席の統率者はパートナー
              </label>
            )}
            <label className="toggle">
              <input
                type="checkbox"
                checked={player.cantLose}
                onChange={(event) => game.changeCantLose(player.id, event.target.checked)}
              />
              {cantLoseLabel(game.settings.humor)}
            </label>
            <label className="field">
              敗北メッセージ
              <input
                defaultValue={player.defeatMessage}
                onBlur={(event) => game.changePlayerMeta(player.id, { defeatMessage: event.target.value })}
              />
            </label>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => game.setEliminated(player.id, !player.eliminated)}
            >
              {player.eliminated ? '復帰させる' : '手動で脱落にする'}
            </button>
          </section>
        ) : null}
      </div>
    </div>
  )
}
