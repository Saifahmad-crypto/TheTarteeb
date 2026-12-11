import { useCallback, useEffect, useRef, useState } from 'react'
import { addItem, deleteItem } from '../../db/actions'
import { consumePendingShare, shouldSkipDuplicate } from './share'

export interface ShareToast {
  kind: 'added' | 'empty' | 'failed'
  itemId?: number
}

export interface ShareHighlight {
  id: number
  title: string
}

// StrictMode mounts effects twice in development. The pending marker is
// removed on the first consume, and this flag makes the intent explicit.
let bootConsumed = false

export function useShareTarget(): {
  toast: ShareToast | null
  highlight: ShareHighlight | null
  dismiss: () => void
  undo: () => void
} {
  const [toast, setToast] = useState<ShareToast | null>(null)
  const [highlight, setHighlight] = useState<ShareHighlight | null>(null)
  const highlightTimer = useRef<number | null>(null)
  const toastTimer = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (highlightTimer.current != null) window.clearTimeout(highlightTimer.current)
    if (toastTimer.current != null) window.clearTimeout(toastTimer.current)
    highlightTimer.current = null
    toastTimer.current = null
  }, [])

  useEffect(() => {
    if (bootConsumed) return
    bootConsumed = true
    let pending
    try {
      pending = consumePendingShare(window.sessionStorage)
    } catch {
      pending = null
    }
    if (!pending) return
    if (pending.text == null) {
      setToast({ kind: 'empty' })
      toastTimer.current = window.setTimeout(() => setToast(null), 6000)
      return
    }
    if (shouldSkipDuplicate(pending.text, window.localStorage)) return

    void addItem('task', pending.text)
      .then((id) => {
        setToast({ kind: 'added', itemId: id })
        setHighlight({ id, title: pending.text as string })
        highlightTimer.current = window.setTimeout(() => setHighlight(null), 2000)
        toastTimer.current = window.setTimeout(() => setToast(null), 8000)
      })
      .catch(() => setToast({ kind: 'failed' }))
  }, [])

  const dismiss = useCallback(() => {
    clearTimers()
    setToast(null)
  }, [clearTimers])

  const undo = useCallback(() => {
    if (toast?.kind === 'added' && toast.itemId != null) {
      void deleteItem(toast.itemId)
    }
    clearTimers()
    setToast(null)
    setHighlight(null)
  }, [toast, clearTimers])

  return { toast, highlight, dismiss, undo }
}
