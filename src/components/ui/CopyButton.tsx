import { useState } from 'react'
import { Check, Copy } from '@phosphor-icons/react'

interface CopyButtonProps {
  text: string
  label?: string
  className?: string
}

export function CopyButton({ text, label = 'Copy', className = '' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition active:scale-95 ${className}`}
    >
      {copied ? <Check size={14} weight="bold" className="text-accent-text" /> : <Copy size={14} />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  )
}
