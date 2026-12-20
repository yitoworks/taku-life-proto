import type { ToastItem } from '../types'

export function ToastHost({
  toasts,
  reaction,
}: {
  toasts: ToastItem[]
  reaction: string | null
}) {
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast tone-${toast.tone}`}>
          {toast.text}
        </div>
      ))}
      {reaction ? <div className="toast tone-fun">{reaction}</div> : null}
    </div>
  )
}
