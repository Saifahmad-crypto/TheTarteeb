import { useCallback } from 'react'
import { useSettings } from './useSettings'
import { completionFeedback } from '../lib/feedback'

/** Play the soft completion tick/vibration when the user's settings allow it. */
export function useCompletionFeedback(): () => void {
  const { settings } = useSettings()
  return useCallback(() => {
    completionFeedback({ sound: settings.sound, vibration: settings.vibration })
  }, [settings.sound, settings.vibration])
}
