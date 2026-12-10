import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, DeviceMobile, DownloadSimple, LockSimple, X } from '@phosphor-icons/react'
import { useSettings } from '../hooks/useSettings'
import { Button } from './ui/Button'

const CARDS = [
  {
    title: 'Data sirf is device me',
    body: 'Tera data sirf is device me rehta hai. Koi login nahi, koi server nahi.',
    Icon: LockSimple
  },
  {
    title: 'Backup lena mat bhoolo',
    body: 'Device badle ya browser data clear ho to data jata hai. Isliye Export/Import backup lena.',
    Icon: DownloadSimple
  },
  {
    title: 'Phone me install karo',
    body: 'Phone me install karo (Add to Home Screen) taaki offline bhi chale.',
    Icon: DeviceMobile
  }
]

export function Onboarding({ onDone }: { onDone?: () => void }) {
  const { settings, updateSettings, ready } = useSettings()
  const [step, setStep] = useState(0)
  // A synchronous hint lets the first-run card paint before IndexedDB opens.
  // Settings still owns the truth; the hint only avoids a blank delay/flash.
  const [hintDone] = useState(() => {
    try {
      return localStorage.getItem('tarteeb.onboardingDone') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (ready && !settings.onboardingDone) setStep(0)
  }, [ready, settings.onboardingDone])

  useEffect(() => {
    if (ready && settings.onboardingDone) onDone?.()
  }, [ready, settings.onboardingDone, onDone])

  if (ready && settings.onboardingDone) return null
  if (hintDone && !ready) return null

  const card = CARDS[step]
  const last = step === CARDS.length - 1
  const finish = () => {
    try {
      localStorage.setItem('tarteeb.onboardingDone', '1')
    } catch {
      // localStorage may be blocked; the settings flag still persists.
    }
    onDone?.()
    void updateSettings({ onboardingDone: true })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-scrim/45 px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-16 sm:items-center sm:pb-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tarteeb tutorial"
    >
      <div className="w-full max-w-md rounded-[6px] border border-line bg-surface p-5 shadow-paper">
        <div className="flex items-start justify-between gap-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ink">
            Tarteeb · {step + 1}/{CARDS.length}
          </p>
          <button
            type="button"
            onClick={finish}
            aria-label="Tutorial skip karo"
            className="focus-ring -mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-3 grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent">
          <card.Icon size={24} weight="bold" />
        </p>
        <h2 className="mt-4 font-display text-[24px] leading-tight">{card.title}</h2>
        <p className="mt-2 min-h-[72px] text-sm leading-relaxed text-muted">{card.body}</p>

        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {CARDS.map((_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all ${index === step ? 'w-6 bg-accent' : 'w-1.5 bg-line'}`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={finish}>
            Skip
          </Button>
          <Button
            size="sm"
            onClick={() => (last ? finish() : setStep((current) => current + 1))}
            className="min-w-[120px]"
          >
            {last ? 'Samajh gaya' : 'Aage'} <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </div>,
    document.body
  )
}
