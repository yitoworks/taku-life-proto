export function IdleDim({ onWake }: { onWake: () => void }) {
  return (
    <div
      className="idle-dim"
      role="button"
      tabIndex={0}
      aria-label="画面を起こす"
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
      onPointerUp={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onWake()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onWake()
      }}
    >
      <p>タップで再開</p>
      <span>省電力ディミング中 · ライフは変わりません</span>
    </div>
  )
}
