import { ArrowLeft, Power } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { MODULES, isModuleOn, type OptionalModuleId } from '../modules/registry'
import { useSettings } from '../hooks/useSettings'
import { Button } from '../components/ui/Button'

/**
 * Calm landing screen for a deep link to a module that is switched off.
 * Never a blank page and never a 404. Turning the module on immediately
 * renders the real screen because visibility is reactive.
 */
export function ModuleOffPage({
  moduleId,
  onBack
}: {
  moduleId: OptionalModuleId
  onBack: () => void
}) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const module = MODULES[moduleId]
  const Icon = module.icon
  const label = t(module.labelKey)
  const on = isModuleOn(settings.modules, moduleId)

  if (on) return null

  return (
    <div className="mx-auto flex min-h-[55vh] w-full max-w-md flex-col items-center justify-center px-4 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full border border-line bg-surface-2 text-muted">
        <Icon size={24} aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-[1.5rem] leading-tight">{t('modules.off.title')}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {t('modules.off.body', { module: label })}
      </p>
      <div className="mt-6 flex w-full flex-col gap-2">
        <Button
          onClick={() =>
            void updateSettings({
              modules: {
                ...settings.modules,
                enabled: { ...settings.modules.enabled, [moduleId]: true }
              }
            })
          }
        >
          <Power size={16} aria-hidden="true" />
          {t('modules.turnOn', { module: label })}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          {t('modules.back')}
        </Button>
      </div>
      <p className="mt-5 label-text leading-relaxed text-label">{t('modules.safe')}</p>
    </div>
  )
}
