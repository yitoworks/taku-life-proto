import { useState } from 'react'
import { AwardsScreen } from './components/AwardsScreen'
import { SettingsPanel } from './components/SettingsPanel'
import { SetupScreen } from './components/SetupScreen'
import { TableScreen } from './components/TableScreen'
import { useGame } from './hooks/useGame'
import { useWakeLock } from './hooks/useWakeLock'

export default function App() {
  const game = useGame()
  const [setupSettings, setSetupSettings] = useState(false)
  const wakeStatus = useWakeLock(game.settings.wakeLock && !game.record)

  if (game.record?.finished && game.record.frames.length > 0) {
    const frames = game.record.frames.slice(0, game.record.cursor + 1)
    return (
      <AwardsScreen
        frames={frames}
        awards={game.awards}
        humor={game.settings.humor}
        onBack={() => game.rewindTo(game.record!.cursor)}
        onNewGame={game.abandon}
      />
    )
  }

  if (!game.record || !game.snap) {
    return (
      <>
        <SetupScreen
          saved={game.record}
          settings={game.settings}
          onStart={game.start}
          onResume={() => undefined}
          onOpenSettings={() => setSetupSettings(true)}
        />
        {setupSettings ? (
          <SettingsPanel game={game} wakeStatus={wakeStatus} onClose={() => setSetupSettings(false)} />
        ) : null}
      </>
    )
  }

  return <TableScreen game={game} />
}
