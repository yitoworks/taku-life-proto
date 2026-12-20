import { useEffect, useState } from 'react'

export type WakeLockStatus = 'off' | 'on' | 'unsupported' | 'denied'

export function useWakeLock(enabled: boolean): WakeLockStatus {
  const [status, setStatus] = useState<WakeLockStatus>('off')

  useEffect(() => {
    if (!enabled) {
      setStatus('off')
      return
    }
    if (!('wakeLock' in navigator)) {
      setStatus('unsupported')
      return
    }

    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const request = async () => {
      try {
        sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) {
          await sentinel.release()
          return
        }
        setStatus('on')
        sentinel.addEventListener('release', () => {
          if (!cancelled) setStatus('off')
        })
      } catch {
        if (!cancelled) setStatus('denied')
      }
    }

    void request()

    const onVisible = () => {
      if (document.visibilityState === 'visible') void request()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release()
    }
  }, [enabled])

  return status
}
