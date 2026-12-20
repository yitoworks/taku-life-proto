import { useEffect, type ReactNode } from 'react'

interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}

export function Sheet({ title, onClose, children, wide }: SheetProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-backdrop" aria-label="閉じる" onClick={onClose} />
      <div className={`sheet-panel ${wide ? 'wide' : ''}`}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            閉じる
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
