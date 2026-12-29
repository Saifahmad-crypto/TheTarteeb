import { useState } from 'react'
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'

const MUTE_KEY = 'tarteeb.soundMuted'

export function SoundMuteButton() {
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === 'true')

  const toggle = () => {
    const next = !muted
    setMuted(next)
    localStorage.setItem(MUTE_KEY, String(next))
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? 'Unmute completion sound' : 'Mute completion sound'}
      title={muted ? 'Sound muted' : 'Sound on'}
      className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-ink"
    >
      {muted ? <SpeakerSlash size={16} /> : <SpeakerHigh size={16} />}
    </button>
  )
}
