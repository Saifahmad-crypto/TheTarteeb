import { formatClock, phaseLabel, type TimerPhase } from '../../hooks/useTimer'

interface TimerRingProps {
  phase: TimerPhase
  remainingMs: number
  targetMs: number
  category: string
}

const SIZE = 276
const STROKE = 8
const RADIUS = (SIZE - STROKE) / 2 - 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function TimerRing({ phase, remainingMs, targetMs, category }: TimerRingProps) {
  const progress = targetMs > 0 ? Math.min(1, Math.max(0, 1 - remainingMs / targetMs)) : 0
  const title = phase === 'focus' ? category : phaseLabel(phase)

  return (
    <div
      className="relative mx-auto w-full max-w-[276px]"
      role="timer"
      aria-live="off"
      aria-label={`${phaseLabel(phase)} timer, ${formatClock(remainingMs)} remaining`}
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-auto w-full" aria-hidden="true">
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgb(var(--line))"
          strokeWidth={STROKE}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          style={{ transition: 'stroke-dashoffset 400ms linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted">
          {phaseLabel(phase)}
        </p>
        <p className="mt-2 font-display text-[54px] font-bold leading-none tabular-nums tracking-[-0.04em]">
          {formatClock(remainingMs)}
        </p>
        <p className="mt-3 max-w-[180px] truncate text-[13px] text-ink">{title}</p>
      </div>
    </div>
  )
}
