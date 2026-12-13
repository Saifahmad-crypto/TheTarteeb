import { useCallback, useEffect, useRef, useState } from 'react'
import {
  readLockConfig,
  shouldLockOnVisible,
  writeLockConfig
} from '../lib/lock'

/**
 * Lock state for the whole app. Starts locked when a PIN is configured,
 * locks again when the app returns from the background past the user's
 * idle delay, and listens for config changes made by Settings.
 */
export function useAppLock() {
  const [locked, setLocked] = useState(() => readLockConfig() !== null)
  const hiddenAtRef = useRef<number | null>(null)

  useEffect(() => {
    const onChange = () => {
      if (!readLockConfig()) setLocked(false)
    }
    window.addEventListener('tarteeb-lock-changed', onChange)
    return () => window.removeEventListener('tarteeb-lock-changed', onChange)
  }, [])

  useEffect(() => {
    const onVisibility = () => {
      const config = readLockConfig()
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now()
        if (config) writeLockConfig({ ...config, hiddenAt: hiddenAtRef.current })
        return
      }
      if (document.visibilityState === 'visible' && config) {
        const hiddenAt = config.hiddenAt ?? hiddenAtRef.current
        if (shouldLockOnVisible(config, hiddenAt, Date.now())) {
          setLocked(true)
        }
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const unlock = useCallback(() => {
    const config = readLockConfig()
    if (config) writeLockConfig({ ...config, hiddenAt: null })
    hiddenAtRef.current = null
    setLocked(false)
  }, [])

  return { locked, unlock }
}
