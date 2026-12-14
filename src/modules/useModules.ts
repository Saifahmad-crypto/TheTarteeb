import { useCallback } from 'react'
import { useSettings } from '../hooks/useSettings'
import {
  MODULES,
  isModuleOn,
  moduleForPage,
  stampUsage,
  type OptionalModuleId
} from './registry'
import type { Page } from '../types'

/**
 * React access to the module registry. Components ask this hook instead of
 * checking page names or feature flags themselves.
 */
export function useModules() {
  const { settings, updateSettings } = useSettings()

  const isEnabled = useCallback(
    (id: OptionalModuleId) => isModuleOn(settings.modules, id),
    [settings.modules]
  )

  const enabledForPage = useCallback(
    (page: Page) => {
      const id = moduleForPage(page)
      return id == null || isModuleOn(settings.modules, id)
    },
    [settings.modules]
  )

  const markUsed = useCallback(
    (id: OptionalModuleId) => {
      if (!isModuleOn(settings.modules, id)) return
      // Local-only usage stamp, used by the quiet 60-day hint.
      void updateSettings({
        modules: {
          ...settings.modules,
          lastUsed: stampUsage(settings.modules.lastUsed, id)
        }
      })
    },
    [settings.modules, updateSettings]
  )

  const markPageUsed = useCallback(
    (page: Page) => {
      const id = moduleForPage(page)
      if (id) markUsed(id)
    },
    [markUsed]
  )

  return { modules: MODULES, settings, updateSettings, isEnabled, enabledForPage, markUsed, markPageUsed }
}

/** Boolean hook for a single optional module. */
export function useModuleEnabled(id: OptionalModuleId): boolean {
  const { settings } = useSettings()
  return isModuleOn(settings.modules, id)
}
