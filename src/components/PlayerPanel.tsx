import { RING_LEVELS, roomById, SOLO_OPPONENT_ID, SPEED_HINTS, UNDERCITY_ROOMS } from '../game/mechanics'
import type { GameApi } from '../hooks/useGame'
import type { GameMode, NumericCounter, Player, Rotation } from '../types'
import { COUNTER_LABEL, FLAG_LABEL, MANA_COLORS, MANA_LABEL, SEAT_THEMES } from '../types'
import { Sheet } from './Sheet'

const COUNTERS: NumericCounter[] = [
  'poison',
  'energy',
  'experience',
  'rad',
  'commanderTax',
  'storm',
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

export function PlayerPanel({ game, player, mode, onClose, onKeypad }: PlayerPanelProps) {
  const others = game.snap?.players.filter((p) => p.id !== player.id) ?? []
  const currentRoom = roomById(player.undercityRoom)
  const nextRooms = currentRoom
    ? UNDERCITY_ROOMS.filter((room) => currentRoom.next.includes(room.id))
    : UNDERCITY_ROOMS.filter((room) => room.id === 'entrance')

  return (
    <Sheet title={`${player.name} の詳細`} onClose={onClose} wide>
      <section className="panel-block">
        <div className="life-edit">
          <div>
            <small>ライフ</small>
            <strong>{player.life}</strong>
          </div>
          <button type="button" className="primary-btn" onClick={onKeypad}>
            数字キーで入力
          </button>
        </div>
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
        {mode !== 'solo' ? (
          <div className="rot-row">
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
        ) : null}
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
        {mode !== 'solo' ? (
          <label className="toggle">
            <input
              type="checkbox"
              checked={player.partners}
              onChange={(event) => game.changePartners(player.id, event.target.checked)}
            />
            この席の統率者はパートナー
          </label>
        ) : null}
        {(mode === 'solo'
          ? [{ id: SOLO_OPPONENT_ID, name: '対戦相手' }]
          : others
        ).map((attacker) => {
          const track = player.commanderDamage[attacker.id] ?? { primary: 0, partner: 0 }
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
              <Stepper
                label="パートナー"
                value={track.partner}
                hot={track.partner >= 18}
                onMinus={() => game.changeCommanderDamage(player.id, attacker.id, 'partner', -1)}
                onPlus={() => game.changeCommanderDamage(player.id, attacker.id, 'partner', 1)}
              />
            </div>
          )
        })}
      </section>

      <section className="panel-block">
        <h3>カウンター</h3>
        {COUNTERS.map((key) => (
          <Stepper
            key={key}
            label={COUNTER_LABEL[key]}
            value={player[key]}
            hot={key === 'poison' && player.poison >= 8}
            onMinus={() => game.changeCounter(player.id, key, -1)}
            onPlus={() => game.changeCounter(player.id, key, 1)}
          />
        ))}
      </section>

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

      <section className="panel-block">
        <h3>卓上の称号</h3>
        {(Object.keys(FLAG_LABEL) as Array<keyof typeof FLAG_LABEL>).map((key) => (
          <label key={key} className="toggle">
            <input
              type="checkbox"
              checked={player[key]}
              onChange={(event) => game.changeFlag(player.id, key, event.target.checked)}
            />
            {FLAG_LABEL[key]}
          </label>
        ))}
      </section>

      {player.initiative || player.undercityRoom || player.undercityCompleted > 0 ? (
        <section className="panel-block">
          <h3>イニシアチブ / 地下街</h3>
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

      <section className="panel-block">
        <h3>安全装置</h3>
        <label className="toggle">
          <input
            type="checkbox"
            checked={player.cantLose}
            onChange={(event) => game.changeCantLose(player.id, event.target.checked)}
          />
          敗北しない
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
    </Sheet>
  )
}
