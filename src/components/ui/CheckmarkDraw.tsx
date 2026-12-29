import { motion, useReducedMotion } from 'framer-motion'

export function CheckmarkDraw({ size = 28 }: { size?: number }) {
  const reduced = useReducedMotion()

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <motion.circle
        cx="12"
        cy="12"
        r="10"
        pathLength={1}
        stroke="rgb(var(--accent))"
        strokeWidth="2"
        strokeDasharray={1}
        initial={reduced ? false : { strokeDashoffset: 1 }}
        animate={{ strokeDashoffset: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      />
      <motion.path
        d="M7.5 12.5L10.5 15.5L16.5 9"
        pathLength={1}
        stroke="rgb(var(--accent))"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={1}
        initial={reduced ? false : { strokeDashoffset: 1 }}
        animate={{ strokeDashoffset: 0 }}
        transition={{ duration: 0.22, delay: reduced ? 0 : 0.12, ease: 'easeOut' }}
      />
    </svg>
  )
}
