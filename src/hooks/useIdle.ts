import { useEffect, useRef, useState } from 'react'

export function useIdle(enabled: boolean, timeoutMs = 50000): [boolean, () => void] {
  const [idle, setIdle] = useState(false)
  const idleRef = useRef(false)
  idleRef.current = idle

  useEffect(() => {
    if (!enabled) {
      setIdle(false)
      return
    }

    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), timeoutMs)
    }
    const onActivity = () => {
      if (idleRef.current) return
      arm()
    }

    arm()
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart']
    for (const event of events) window.addEventListener(event, onActivity, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const event of events) window.removeEventListener(event, onActivity)
    }
  }, [enabled, timeoutMs])

  const dismiss = () => setIdle(false)
  return [idle, dismiss]
}
