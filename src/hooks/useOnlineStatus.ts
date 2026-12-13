import { useEffect, useState } from 'react'

function currentlyOnline(): boolean {
  if (typeof navigator === 'undefined') return true
  return navigator.onLine !== false
}

/**
 * Browser online/offline state. Tarteeb never needs the network, so this is
 * only used for a calm note, never to block the UI.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(currentlyOnline)

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    // A tab restored from the back/forward cache can be stale.
    setOnline(currentlyOnline())
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return online
}
