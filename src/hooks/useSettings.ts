import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getMeta, setMeta } from '../db/actions'
import { DEFAULT_SETTINGS, SETTINGS_KEY, parseSettings } from '../lib/settings'
import type { Settings } from '../types'

export function useSettings() {
  const value = useLiveQuery(() => getMeta(SETTINGS_KEY), [])
  const settings = useMemo(
    () => (value == null ? DEFAULT_SETTINGS : parseSettings(value)),
    [value]
  )

  async function updateSettings(patch: Partial<Settings>): Promise<void> {
    const current = parseSettings(await getMeta(SETTINGS_KEY))
    await setMeta(SETTINGS_KEY, JSON.stringify({ ...current, ...patch }))
  }

  return { settings, updateSettings, ready: value !== undefined }
}
