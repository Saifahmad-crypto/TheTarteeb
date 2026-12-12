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
    // Serialize writes: concurrent read-modify-write cycles (e.g. picking a
    // language then skipping onboarding) must not clobber each other.
    settingsWriteChain = settingsWriteChain.then(async () => {
      const current = parseSettings(await getMeta(SETTINGS_KEY))
      await setMeta(SETTINGS_KEY, JSON.stringify({ ...current, ...patch }))
    })
    await settingsWriteChain
  }

  return { settings, updateSettings, ready: value !== undefined }
}

let settingsWriteChain: Promise<void> = Promise.resolve()
