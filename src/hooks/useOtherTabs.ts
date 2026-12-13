import { useEffect, useState } from 'react'
import { storageKey } from '../lib/demo'

const CHANNEL = storageKey('tarteeb.tabs')
const HEARTBEAT_MS = 5_000
const STALE_MS = 15_000

type TabMessage = { type: 'hello' | 'here' | 'bye'; id: string }

function makeId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
}

/**
 * Another tab editing the same IndexedDB is allowed and stays in sync. This
 * only counts how many other tabs are alive so the shell can mention it, and
 * so duplicate reminder/celebration noise is explained rather than mysterious.
 *
 * BroadcastChannel is optional (older WebViews); without it the count stays 0
 * and nothing changes.
 */
export function useOtherTabs(): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const id = makeId()
    const channel = new BroadcastChannel(CHANNEL)
    const seen = new Map<string, number>()

    const publish = (type: TabMessage['type']) => {
      try {
        channel.postMessage({ type, id } satisfies TabMessage)
      } catch {
        // channel can close while the page unloads
      }
    }

    const prune = () => {
      const now = Date.now()
      let changed = false
      for (const [tabId, at] of seen) {
        if (now - at > STALE_MS) {
          seen.delete(tabId)
          changed = true
        }
      }
      if (changed) setCount(seen.size)
    }

    channel.onmessage = (event: MessageEvent<TabMessage>) => {
      const message = event.data
      if (!message || typeof message.id !== 'string' || message.id === id) return
      if (message.type === 'bye') {
        if (seen.delete(message.id)) setCount(seen.size)
        return
      }
      seen.set(message.id, Date.now())
      setCount(seen.size)
      if (message.type === 'hello') publish('here')
    }

    const heartbeat = window.setInterval(() => {
      publish('hello')
      prune()
    }, HEARTBEAT_MS)

    publish('hello')

    return () => {
      window.clearInterval(heartbeat)
      publish('bye')
      channel.close()
    }
  }, [])

  return count
}
