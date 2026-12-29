import { useState } from 'react'
import { Check, DownloadSimple } from '@phosphor-icons/react'

interface DownloadButtonProps {
  label?: string
  onDownload: () => Promise<void> | void
}

export function DownloadButton({ label = 'Download', onDownload }: DownloadButtonProps) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')

  const handleClick = async () => {
    if (state === 'loading') return
    setState('loading')
    try {
      await onDownload()
      setState('done')
      window.setTimeout(() => setState('idle'), 1800)
    } catch {
      setState('idle')
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink shadow-sm active:scale-95"
    >
      {state === 'loading' ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      ) : state === 'done' ? (
        <Check size={14} weight="bold" className="text-accent-text" />
      ) : (
        <DownloadSimple size={14} />
      )}
      <span>{state === 'done' ? 'Done' : label}</span>
    </button>
  )
}
