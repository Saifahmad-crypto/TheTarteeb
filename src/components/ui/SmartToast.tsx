import { useEffect, useState } from 'react'
import { X } from '@phosphor-icons/react'

export interface ToastItem {
  id: string
  message: string
  type?: 'info' | 'success' | 'error'
  count?: number
}

interface SmartToastProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

export function SmartToast({ toasts, onDismiss }: SmartToastProps) {
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    if (hovered || toasts.length === 0) return
    const timers = toasts
      .filter((t) => t.type !== 'error')
      .map((t) => {
        const ms = Math.min(8000, 2200 + t.message.length * 45)
        return window.setTimeout(() => onDismiss(t.id), ms)
      })
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [toasts, hovered, onDismiss])

  if (toasts.length === 0) return null

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => setHovered(true)}
      onTouchEnd={() => setHovered(false)}
      onClick={() => setHovered((v) => !v)}
      className="fixed bottom-24 right-4 z-50 flex w-72 flex-col gap-2"
    >
      {toasts.map((t, idx) => (
        <div
          key={t.id}
          style={{
            transform: hovered ? 'translateY(0) scale(1)' : `translateY(${(toasts.length - 1 - idx) * 6}px) scale(${1 - (toasts.length - 1 - idx) * 0.03})`
          }}
          className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-medium shadow-lg transition-transform ${
            t.type === 'error'
              ? 'border-danger/40 bg-surface text-danger'
              : 'border-line bg-surface text-ink'
          }`}
        >
          <span className="min-w-0 flex-1 truncate">
            {t.message}
            {(t.count ?? 1) > 1 && (
              <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold">
                ×{t.count}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  )
}
