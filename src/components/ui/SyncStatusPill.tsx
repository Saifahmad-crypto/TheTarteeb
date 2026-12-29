import { useEffect, useState } from 'react'
import { CloudCheck, WifiSlash } from '@phosphor-icons/react'

export function SyncStatusPill() {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  return (
    <span
      className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted"
      title={online ? 'Saved locally & ready' : 'Offline — saved on device'}
    >
      {online ? <CloudCheck size={14} className="text-accent-text" /> : <WifiSlash size={14} className="text-danger" />}
      <span>{online ? 'Saved' : 'Offline'}</span>
    </span>
  )
}
