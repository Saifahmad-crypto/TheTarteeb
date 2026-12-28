import { useState } from 'react'

interface NotFoundViewProps {
  onHome: () => void
}

export function NotFoundView({ onHome }: NotFoundViewProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const handleMove = (clientX: number, clientY: number, rect: DOMRect) => {
    const dx = ((clientX - (rect.left + rect.width / 2)) / rect.width) * 6
    const dy = ((clientY - (rect.top + rect.height / 2)) / rect.height) * 6
    setOffset({
      x: Math.max(-4, Math.min(4, dx)),
      y: Math.max(-4, Math.min(4, dy))
    })
  }

  return (
    <div
      className="flex min-h-[60svh] flex-col items-center justify-center px-6 text-center"
      onPointerMove={(e) => handleMove(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())}
    >
      <div className="rounded-3xl border border-line bg-surface px-8 py-10 shadow-sm">
        <div className="flex items-center justify-center gap-1 font-display text-6xl font-bold tracking-tight text-ink">
          <span>4</span>
          <span className="relative inline-flex h-12 w-10 items-center justify-center rounded-full border-4 border-ink">
            <span
              className="h-3 w-3 rounded-full bg-ink transition-transform duration-75"
              style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
            />
          </span>
          <span>4</span>
        </div>
        <p className="mt-3 text-base font-semibold text-ink underline decoration-accent decoration-wavy underline-offset-4">
          Page not found
        </p>
        <p className="mt-2 max-w-xs text-xs text-muted">
          Looks like this page wandered off. Let’s get you back to your workspace.
        </p>
        <button
          type="button"
          onClick={onHome}
          className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition hover:opacity-90"
        >
          Back to Home
        </button>
      </div>
    </div>
  )
}
