import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { Check } from '@phosphor-icons/react'

interface OtpInputProps {
  expectedCode?: string
  targetLabel?: string
  onVerified?: (code: string) => void
}

export function OtpInput({ expectedCode = '123456', targetLabel = 'Enter 6-digit code', onVerified }: OtpInputProps) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [status, setStatus] = useState<'idle' | 'error' | 'verified'>('idle')
  const refs = useRef<Array<HTMLInputElement | null>>([])

  const verify = (next: string[]) => {
    const code = next.join('')
    if (code.length < 6) {
      setStatus('idle')
      return
    }
    if (code === expectedCode) {
      setStatus('verified')
      onVerified?.(code)
    } else {
      setStatus('error')
    }
  }

  const handleChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = clean
    setDigits(next)
    if (clean && idx < 5) refs.current[idx + 1]?.focus()
    verify(next)
  }

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus()
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    e.preventDefault()
    const next = ['', '', '', '', '', '']
    pasted.split('').forEach((ch, i) => {
      next[i] = ch
    })
    setDigits(next)
    refs.current[Math.min(5, pasted.length - 1)]?.focus()
    verify(next)
  }

  if (status === 'verified') {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex flex-col items-center gap-2 py-4"
      >
        <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-on-accent">
          <Check size={24} weight="bold" />
        </span>
        <p className="text-sm font-semibold text-ink">Verified</p>
      </motion.div>
    )
  }

  return (
    <div className="space-y-3 text-center">
      <p className="text-xs font-medium text-muted">{targetLabel}</p>
      <div className="flex items-center justify-center gap-2">
        {[0, 1, 2].map((i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={digits[i]}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            aria-label={`Digit ${i + 1}`}
            className={`h-12 w-10 rounded-xl border bg-surface text-center text-lg font-bold tabular-nums outline-none transition ${
              status === 'error' ? 'border-danger text-danger' : 'border-line text-ink focus:border-accent'
            }`}
          />
        ))}
        <span className="px-1 text-muted">-</span>
        {[3, 4, 5].map((i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digits[i]}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            aria-label={`Digit ${i + 1}`}
            className={`h-12 w-10 rounded-xl border bg-surface text-center text-lg font-bold tabular-nums outline-none transition ${
              status === 'error' ? 'border-danger text-danger' : 'border-line text-ink focus:border-accent'
            }`}
          />
        ))}
      </div>
      {status === 'error' && <p className="text-xs font-medium text-danger">Wrong code</p>}
    </div>
  )
}
