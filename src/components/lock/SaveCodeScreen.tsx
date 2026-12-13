import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check } from '@phosphor-icons/react'
import { Button } from '../ui/Button'

export function SaveCodeScreen({ code, onDone }: { code: string; onDone: () => void }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable; the code stays selectable on screen.
    }
  }

  return (
    <div className="w-full max-w-sm space-y-5">
      <div>
        <h2 className="font-display text-[1.375rem] leading-tight text-ink">{t('lock.saveCodeTitle')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t('lock.saveCodeBody')}</p>
      </div>
      <p className="selectable rounded-[3px] border border-line bg-surface-2 px-4 py-4 text-center text-lg font-semibold tracking-[0.12em] text-ink">
        {code}
      </p>
      <Button variant="ghost" className="w-full" onClick={() => void copy()}>
        {copied ? <Check size={16} weight="bold" /> : null} {copied ? t('lock.copied') : t('lock.copy')}
      </Button>
      <Button className="w-full" onClick={onDone}>
        {t('lock.continue')}
      </Button>
    </div>
  )
}
