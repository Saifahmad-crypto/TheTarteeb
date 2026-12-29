import { Pause, Play, Timer } from '@phosphor-icons/react'
import { useTimer } from '../../hooks/useTimer'
import type { Page } from '../../types'

interface FloatingMiniTimerProps {
  currentPage: Page
  onNavigate: (page: Page) => void
}

export function FloatingMiniTimer({ currentPage, onNavigate }: FloatingMiniTimerProps) {
  const { state, pause, resume } = useTimer()

  if (currentPage === 'focus' || state.status === 'idle') return null

  const running = state.status === 'running'
  const totalSecs = Math.max(0, Math.ceil(state.remainingMs / 1000))
  const mm = String(Math.floor(totalSecs / 60)).padStart(2, '0')
  const ss = String(totalSecs % 60).padStart(2, '0')

  return (
    <div className="fixed bottom-24 left-4 z-30 flex items-center gap-2 rounded-full border border-line bg-surface/95 px-3 py-1.5 shadow-lg backdrop-blur-md">
      <button
        type="button"
        onClick={() => onNavigate('focus')}
        className="flex items-center gap-1.5 text-xs font-semibold text-ink tabular-nums"
      >
        <Timer size={15} weight="fill" className="text-accent-text" />
        <span>{mm}:{ss}</span>
      </button>
      <button
        type="button"
        onClick={() => (running ? pause() : resume())}
        aria-label={running ? 'Pause timer' : 'Resume timer'}
        className="grid h-7 w-7 place-items-center rounded-full bg-accent text-on-accent"
      >
        {running ? <Pause size={13} weight="fill" /> : <Play size={13} weight="fill" />}
      </button>
    </div>
  )
}
