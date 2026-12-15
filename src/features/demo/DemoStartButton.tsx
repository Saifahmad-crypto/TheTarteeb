import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flask } from '@phosphor-icons/react'
import { startDemo } from '../../lib/demo'
import { useSettings } from '../../hooks/useSettings'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'

/**
 * "Try with sample data" entry: confirmation explains that nothing in the
 * real data changes and the demo is deleted when it ends. Confirming
 * copies language/theme (read-only) and reloads into demo mode.
 */
export function DemoStartButton({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button variant="ghost" className={className} onClick={() => setOpen(true)}>
        <Flask size={15} /> {t('demo.tryTitle')}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => startDemo({ language: settings.language, theme: settings.theme, accentColor: settings.accentColor, fontSize: settings.fontSize })}
        title={t('demo.tryConfirmTitle')}
        body={t('demo.tryConfirmBody')}
        confirmLabel={t('demo.tryConfirm')}
      />
    </>
  )
}
