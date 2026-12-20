import type { GameApi } from '../hooks/useGame'
import type { WakeLockStatus } from '../hooks/useWakeLock'
import { Sheet } from './Sheet'

export function SettingsPanel({
  game,
  wakeStatus,
  onClose,
}: {
  game: GameApi
  wakeStatus: WakeLockStatus
  onClose: () => void
}) {
  const wakeLabel =
    wakeStatus === 'on'
      ? '画面スリープ防止: 有効'
      : wakeStatus === 'unsupported'
        ? 'このブラウザはスリープ防止に未対応です'
        : wakeStatus === 'denied'
          ? 'スリープ防止が許可されませんでした'
          : '画面スリープ防止: オフ'

  return (
    <Sheet title="設定" onClose={onClose}>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.humor}
          onChange={(event) => game.setSettings({ humor: event.target.checked })}
        />
        ユーモア演出
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.sound}
          onChange={(event) => game.setSettings({ sound: event.target.checked })}
        />
        効果音
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.dim}
          onChange={(event) => game.setSettings({ dim: event.target.checked })}
        />
        低電力の暗め表示
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.idleDim}
          onChange={(event) => game.setSettings({ idleDim: event.target.checked })}
        />
        省電力ディミング（約50秒操作なし）
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.wakeLock}
          onChange={(event) => game.setSettings({ wakeLock: event.target.checked })}
        />
        画面スリープ防止
      </label>
      <p className="hint">{wakeLabel}</p>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.syncCommanderDamage}
          onChange={(event) => game.setSettings({ syncCommanderDamage: event.target.checked })}
        />
        統率者ダメージをライフに同期
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={game.settings.turnTracking}
          onChange={(event) => game.setSettings({ turnTracking: event.target.checked })}
        />
        ターン管理（主に1v1向け）
      </label>
    </Sheet>
  )
}
