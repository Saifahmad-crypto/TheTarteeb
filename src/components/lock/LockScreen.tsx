import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LockSimple } from '@phosphor-icons/react'
import { deleteAllData } from '../../db/actions'
import { useSettings } from '../../hooks/useSettings'
import {
  backoffDelayMs,
  buildLockConfig,
  clearLockConfig,
  generateRecoveryCode,
  hashPin,
  hashRecoveryCode,
  lockRemainingMs,
  readLockConfig,
  verifyPin,
  verifyRecoveryCode,
  writeLockConfig,
  type LockConfig
} from '../../lib/lock'
import { PinPad } from './PinPad'
import { SaveCodeScreen } from './SaveCodeScreen'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

type Screen = 'pin' | 'recovery' | 'newpin' | 'savecode' | 'erase'

function formatWait(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [config, setConfig] = useState<LockConfig | null>(() => readLockConfig())
  const [screen, setScreen] = useState<Screen>('pin')
  const [error, setError] = useState('')
  const [resetSignal, setResetSignal] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [recoveryInput, setRecoveryInput] = useState('')
  const [firstPin, setFirstPin] = useState<string | null>(null)
  const [newRecoveryCode, setNewRecoveryCode] = useState('')
  const [eraseInput, setEraseInput] = useState('')
  const [busy, setBusy] = useState(false)

  const remaining = config ? lockRemainingMs(config, now) : 0
  const backedOff = remaining > 0

  useEffect(() => {
    if (!backedOff) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [backedOff])

  function persist(next: LockConfig) {
    setConfig(next)
    writeLockConfig(next)
  }

  function registerFailure(current: LockConfig): LockConfig {
    const attempts = current.failedAttempts + 1
    const delay = backoffDelayMs(attempts)
    const next: LockConfig = {
      ...current,
      failedAttempts: attempts,
      lockedUntil: delay > 0 ? Date.now() + delay : 0
    }
    persist(next)
    setResetSignal((n) => n + 1)
    setError(
      delay > 0
        ? `${t('lock.tooMany')} ${t('lock.waitMsg', { time: formatWait(delay) })}`
        : t('lock.wrongPin')
    )
    return next
  }

  async function submitPin(pin: string) {
    if (!config || backedOff || busy) return
    setBusy(true)
    try {
      const ok = await verifyPin(pin, config)
      if (ok) {
        persist({ ...config, failedAttempts: 0, lockedUntil: 0, hiddenAt: null })
        onUnlock()
        return
      }
      registerFailure(config)
    } finally {
      setBusy(false)
    }
  }

  async function submitRecovery() {
    if (!config || backedOff || busy) return
    setBusy(true)
    try {
      const ok = await verifyRecoveryCode(recoveryInput, config)
      if (!ok) {
        registerFailure(config)
        setError(t('lock.recoveryWrong'))
        return
      }
      setError('')
      setFirstPin(null)
      setScreen('newpin')
    } finally {
      setBusy(false)
    }
  }

  async function submitNewPin(pin: string) {
    if (!config || busy) return
    if (firstPin === null) {
      setFirstPin(pin)
      setResetSignal((n) => n + 1)
      setError('')
      return
    }
    if (pin !== firstPin) {
      setFirstPin(null)
      setResetSignal((n) => n + 1)
      setError(t('lock.pinMismatch'))
      return
    }
    setBusy(true)
    try {
      const pinHash = await hashPin(pin)
      const code = generateRecoveryCode()
      const recoveryHash = await hashRecoveryCode(code)
      persist(buildLockConfig(pin, pinHash, recoveryHash, config.idleMinutes))
      setNewRecoveryCode(code)
      setScreen('savecode')
    } finally {
      setBusy(false)
    }
  }

  async function eraseAll() {
    setBusy(true)
    try {
      await deleteAllData()
      clearLockConfig()
      window.location.reload()
    } finally {
      setBusy(false)
    }
  }

  if (!config) return null

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center px-5 py-10">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent-text" aria-hidden="true">
        <LockSimple size={26} />
      </span>

      {screen === 'savecode' ? (
        <div className="mt-8 w-full">
          <SaveCodeScreen
            code={newRecoveryCode}
            onDone={() => {
              setConfig(readLockConfig())
              onUnlock()
            }}
          />
        </div>
      ) : screen === 'erase' ? (
        <div className="mt-8 w-full max-w-sm space-y-4">
          <div>
            <h2 className="font-display text-[1.375rem] leading-tight text-ink">{t('lock.eraseTitle')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('lock.eraseBody')}</p>
          </div>
          <label className="block">
            <span className="label-text uppercase tracking-label text-label">
              {t('lock.eraseWordLabel', { word: t('lock.eraseWord') })}
            </span>
            <Input
              value={eraseInput}
              onChange={(event) => setEraseInput(event.target.value)}
              className="mt-1.5"
              autoComplete="off"
            />
          </label>
          <Button
            variant="danger"
            className="w-full"
            disabled={busy || eraseInput.trim().toUpperCase() !== t('lock.eraseWord').toUpperCase()}
            onClick={() => void eraseAll()}
          >
            {t('lock.eraseButton')}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => { setScreen('pin'); setError('') }}>
            {t('lock.back')}
          </Button>
        </div>
      ) : screen === 'recovery' ? (
        <div className="mt-8 w-full max-w-sm space-y-4">
          <div>
            <h2 className="font-display text-[1.375rem] leading-tight text-ink">{t('lock.recoveryTitle')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('lock.recoveryHint')}</p>
          </div>
          {error && (
            <p role="alert" className="rounded-[2px] border border-danger/35 bg-danger/[0.07] px-3 py-2.5 text-xs text-ink">
              {error}
            </p>
          )}
          <label className="block">
            <span className="label-text uppercase tracking-label text-label">{t('lock.recoveryTitle')}</span>
            <Input
              value={recoveryInput}
              onChange={(event) => setRecoveryInput(event.target.value)}
              className="mt-1.5 uppercase tracking-widest"
              autoComplete="off"
              disabled={backedOff}
            />
          </label>
          {backedOff && (
            <p role="status" className="label-text text-muted">
              {t('lock.waitMsg', { time: formatWait(remaining) })}
            </p>
          )}
          <Button className="w-full" disabled={busy || backedOff || recoveryInput.trim().length < 8} onClick={() => void submitRecovery()}>
            {t('lock.continue')}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => { setScreen('pin'); setError('') }}>
            {t('lock.back')}
          </Button>
        </div>
      ) : (
        <div className="mt-8 flex w-full flex-col items-center">
          <h2 className="font-display text-[1.375rem] leading-tight text-ink">
            {screen === 'newpin' ? t('lock.newPinTitle') : t('lock.title')}
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            {screen === 'newpin'
              ? firstPin === null
                ? t('lock.enterPin')
                : t('lock.confirmPin')
              : t('lock.enterPin')}
          </p>
          {error && (
            <p role="alert" className="mt-4 w-full max-w-xs rounded-[2px] border border-danger/35 bg-danger/[0.07] px-3 py-2.5 text-center text-xs text-ink">
              {error}
            </p>
          )}
          {backedOff && screen === 'pin' && (
            <p role="status" className="mt-4 label-text text-muted">
              {t('lock.waitMsg', { time: formatWait(remaining) })}
            </p>
          )}
          <div className="mt-6">
            <PinPad
              expectedLength={
                screen === 'newpin'
                  ? firstPin !== null
                    ? firstPin.length
                    : undefined
                  : config.pinLength
              }
              disabled={backedOff || busy}
              haptics={settings.swipe.haptics}
              resetSignal={resetSignal}
              onSubmit={(pin) => void (screen === 'newpin' ? submitNewPin(pin) : submitPin(pin))}
            />
          </div>
          {screen === 'pin' && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => { setScreen('recovery'); setError('') }}
                className="focus-ring inline-flex min-h-[44px] items-center label-text font-medium text-accent-text"
              >
                {t('lock.forgot')}
              </button>
              <button
                type="button"
                onClick={() => { setScreen('erase'); setError('') }}
                className="focus-ring inline-flex min-h-[44px] items-center label-text text-muted"
              >
                {t('lock.eraseButton')}
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  )
}
