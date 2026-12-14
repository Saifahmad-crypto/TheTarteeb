import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  buildLockConfig,
  clearLockConfig,
  generateRecoveryCode,
  hashPin,
  hashRecoveryCode,
  readLockConfig,
  verifyPin,
  writeLockConfig,
  type IdleMinutes,
  type LockConfig
} from '../../lib/lock'
import { useSettings } from '../../hooks/useSettings'
import { isDemoMode } from '../../lib/demo'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'
import { PinPad } from '../lock/PinPad'
import { SaveCodeScreen } from '../lock/SaveCodeScreen'

type Mode =
  | 'idle'
  | 'setup'
  | 'setupConfirm'
  | 'verify'
  | 'changeNew'
  | 'changeConfirm'
  | 'savecode'

type VerifyAction = 'change' | 'off' | 'recovery'

const IDLE_OPTIONS: Array<{ value: IdleMinutes; labelKey: string }> = [
  { value: 0, labelKey: 'settings.lock.idleNow' },
  { value: 1, labelKey: 'settings.lock.idle1' },
  { value: 5, labelKey: 'settings.lock.idle5' },
  { value: 15, labelKey: 'settings.lock.idle15' }
]

export function LockSettingsCard() {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [config, setConfig] = useState<LockConfig | null>(() => readLockConfig())
  const [mode, setMode] = useState<Mode>('idle')
  const [verifyAction, setVerifyAction] = useState<VerifyAction>('change')
  const [firstPin, setFirstPin] = useState<string | null>(null)
  const [newCode, setNewCode] = useState('')
  const [error, setError] = useState('')
  const [resetSignal, setResetSignal] = useState(0)
  const [busy, setBusy] = useState(false)

  function fail(message: string) {
    setError(message)
    setResetSignal((n) => n + 1)
  }

  async function finishSetup(pin: string, idleMinutes: IdleMinutes) {
    const pinHash = await hashPin(pin)
    const code = generateRecoveryCode()
    const recoveryHash = await hashRecoveryCode(code)
    const next = buildLockConfig(pin, pinHash, recoveryHash, idleMinutes)
    writeLockConfig(next)
    setConfig(next)
    setNewCode(code)
    setMode('savecode')
  }

  async function submitSetup(pin: string) {
    if (mode === 'setup') {
      setFirstPin(pin)
      setError('')
      setResetSignal((n) => n + 1)
      setMode('setupConfirm')
      return
    }
    if (firstPin === null) return
    if (pin !== firstPin) {
      setFirstPin(null)
      setMode('setup')
      fail(t('lock.pinMismatch'))
      return
    }
    setBusy(true)
    try {
      await finishSetup(pin, config?.idleMinutes ?? 0)
    } finally {
      setBusy(false)
    }
  }

  async function submitVerify(pin: string) {
    if (!config || busy) return
    setBusy(true)
    try {
      const ok = await verifyPin(pin, config)
      if (!ok) {
        fail(t('lock.wrongPin'))
        return
      }
      setError('')
      setResetSignal((n) => n + 1)
      if (verifyAction === 'off') {
        clearLockConfig()
        setConfig(null)
        setMode('idle')
      } else if (verifyAction === 'recovery') {
        const code = generateRecoveryCode()
        const recoveryHash = await hashRecoveryCode(code)
        const next: LockConfig = {
          ...config,
          recoverySalt: recoveryHash.salt,
          recoveryHash: recoveryHash.hash,
          recoveryIterations: recoveryHash.iterations
        }
        writeLockConfig(next)
        setConfig(next)
        setNewCode(code)
        setMode('savecode')
      } else {
        setFirstPin(null)
        setMode('changeNew')
      }
    } finally {
      setBusy(false)
    }
  }

  async function submitChangeNew(pin: string) {
    if (!config || busy) return
    if (mode === 'changeNew') {
      setFirstPin(pin)
      setError('')
      setResetSignal((n) => n + 1)
      setMode('changeConfirm')
      return
    }
    if (pin !== firstPin) {
      setFirstPin(null)
      setMode('changeNew')
      fail(t('lock.pinMismatch'))
      return
    }
    setBusy(true)
    try {
      const pinHash = await hashPin(pin)
      const next: LockConfig = {
        ...config,
        salt: pinHash.salt,
        hash: pinHash.hash,
        iterations: pinHash.iterations,
        pinLength: pin.length,
        failedAttempts: 0,
        lockedUntil: 0
      }
      writeLockConfig(next)
      setConfig(next)
      setMode('idle')
    } finally {
      setBusy(false)
    }
  }

  function startVerify(action: VerifyAction) {
    setVerifyAction(action)
    setError('')
    setFirstPin(null)
    setResetSignal((n) => n + 1)
    setMode('verify')
  }

  const inFlow = mode !== 'idle'

  // The app lock is not shown or asked in demo mode.
  if (isDemoMode()) {
    return (
      <Card>
        <div className="px-4 pb-4 pt-4">
          <SectionLabel>{t('settings.lock.section')}</SectionLabel>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('demo.disabledBody')}</p>
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('settings.lock.section')}</SectionLabel>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('settings.lock.desc')}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t('settings.lock.honest')}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('settings.lock.backupNote')}</p>
      </div>

      {!config && !inFlow && (
        <div className="px-4 py-4">
          <p className="label-text leading-relaxed text-muted">{t('settings.lock.inactive')}</p>
          <Button
            className="mt-3"
            onClick={() => {
              setError('')
              setFirstPin(null)
              setResetSignal((n) => n + 1)
              setMode('setup')
            }}
          >
            {t('settings.lock.setup')}
          </Button>
        </div>
      )}

      {config && !inFlow && (
        <div className="space-y-4 px-4 py-4">
          <p className="label-text leading-relaxed text-success">{t('settings.lock.active')}</p>
          <div>
            <p className="mb-1.5 label-text uppercase tracking-label text-label">{t('settings.lock.idleLabel')}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('settings.lock.idleLabel')}>
              {IDLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={config.idleMinutes === option.value}
                  onClick={() => {
                    const next = { ...config, idleMinutes: option.value }
                    writeLockConfig(next)
                    setConfig(next)
                  }}
                  className={`focus-ring min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors ${
                    config.idleMinutes === option.value
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                  }`}
                >
                  {t(option.labelKey)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => startVerify('change')}>
              {t('settings.lock.changePin')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => startVerify('recovery')}>
              {t('settings.lock.newRecovery')}
            </Button>
            <Button variant="danger" size="sm" onClick={() => startVerify('off')}>
              {t('settings.lock.turnOff')}
            </Button>
          </div>
        </div>
      )}

      {mode === 'savecode' && (
        <div className="px-4 py-4">
          <SaveCodeScreen
            code={newCode}
            onDone={() => {
              setMode('idle')
              setConfig(readLockConfig())
            }}
          />
        </div>
      )}

      {inFlow && mode !== 'savecode' && (
        <div className="flex flex-col items-center px-4 py-4">
          <p className="label-text font-medium text-ink">
            {mode === 'setup'
              ? t('lock.newPinTitle')
              : mode === 'setupConfirm' || mode === 'changeConfirm'
                ? t('lock.confirmPin')
                : mode === 'changeNew'
                  ? t('lock.newPinTitle')
                  : t('settings.lock.verifyFirst')}
          </p>
          {error && (
            <p role="alert" className="mt-3 w-full max-w-xs rounded-[2px] border border-danger/35 bg-danger/[0.07] px-3 py-2.5 text-center text-xs text-ink">
              {error}
            </p>
          )}
          <div className="mt-5">
            <PinPad
              expectedLength={
                mode === 'setupConfirm' || mode === 'changeConfirm'
                  ? (firstPin?.length ?? undefined)
                  : mode === 'verify'
                    ? (config?.pinLength ?? undefined)
                    : undefined
              }
              disabled={busy}
              haptics={settings.swipe.haptics}
              resetSignal={resetSignal}
              onSubmit={(pin) => {
                if (mode === 'setup' || mode === 'setupConfirm') void submitSetup(pin)
                else if (mode === 'verify') void submitVerify(pin)
                else void submitChangeNew(pin)
              }}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-4"
            onClick={() => {
              setMode('idle')
              setError('')
              setFirstPin(null)
            }}
          >
            {t('lock.back')}
          </Button>
        </div>
      )}
    </Card>
  )
}
