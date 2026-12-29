import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Fingerprint, Moon, Sun } from '@phosphor-icons/react'

interface SoftLoginCardProps {
  onSuccess?: (email: string, mode: 'signin' | 'join') => void
}

export function SoftLoginCard({ onSuccess }: SoftLoginCardProps) {
  const [mode, setMode] = useState<'signin' | 'join'>('signin')
  const [step, setStep] = useState<1 | 2>(1)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')

  const progress = done ? 1 : step === 1 ? 0.35 : 0.75
  const r = 24
  const c = 2 * Math.PI * r

  const handleNext = (e: FormEvent) => {
    e.preventDefault()
    if (step === 1 && email.trim()) {
      setStep(2)
      return
    }
    if (step === 2 && password.length >= 6) {
      setDone(true)
      onSuccess?.(email.trim(), mode)
    }
  }

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
  }

  return (
    <div className="relative mx-auto w-full max-w-sm rounded-3xl border border-line bg-surface p-6 shadow-[8px_8px_24px_rgba(0,0,0,0.06),-8px_-8px_24px_rgba(255,255,255,0.65)]">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-line bg-surface-2 text-ink"
      >
        {dark ? <Sun size={16} /> : <Moon size={16} />}
      </button>

      {/* Fingerprint / Check with green progress ring */}
      <div className="flex flex-col items-center text-center">
        <div className="relative grid h-14 w-14 place-items-center">
          <svg width="56" height="56" viewBox="0 0 56 56" className="-rotate-90">
            <circle cx="28" cy="28" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="3.5" />
            <circle
              cx="28"
              cy="28"
              r={r}
              fill="none"
              stroke="#22C55E"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - progress)}
              className="transition-all duration-300"
            />
          </svg>
          <span className="absolute text-[#22C55E]">
            {done ? <Check size={24} weight="bold" /> : <Fingerprint size={26} />}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-ink">
          {done ? "You're in" : mode === 'signin' ? 'Welcome back' : 'Create account'}
        </h3>
      </div>

      {!done && (
        <>
          {/* Sign in / Join sliding pill */}
          <div className="mt-4 flex rounded-full border border-line bg-surface-2 p-1">
            {(['signin', 'join'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m)
                  setStep(1)
                }}
                className="relative flex-1 rounded-full py-1.5 text-xs font-semibold"
              >
                {mode === m && (
                  <motion.span
                    layoutId="soft-login-pill"
                    className="absolute inset-0 rounded-full bg-[#22C55E] shadow-sm"
                  />
                )}
                <span className={`relative z-10 ${mode === m ? 'text-white' : 'text-muted'}`}>
                  {m === 'signin' ? 'Sign in' : 'Join'}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleNext} className="mt-4 flex items-center gap-2">
            {step === 1 ? (
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[44px] flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-sm text-ink outline-none focus:border-[#22C55E]"
              />
            ) : (
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="min-h-[44px] flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-sm text-ink outline-none focus:border-[#22C55E]"
              />
            )}
            <button
              type="submit"
              aria-label={step === 1 ? 'Next' : 'Submit'}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#22C55E] text-white shadow-sm active:scale-95"
            >
              <ArrowRight size={18} weight="bold" />
            </button>
          </form>

          {/* Step dots */}
          <div className="mt-3 flex justify-center gap-1.5">
            {[1, 2].map((s) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  step === s ? 'w-4 bg-[#22C55E]' : 'w-1.5 bg-line'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
