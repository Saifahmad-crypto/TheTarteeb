import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

/**
 * Subtle ambient background motion: slowly drifting blurred gradients that
 * add depth behind the app content. Respects prefers-reduced-motion.
 *
 * Uses layered radial gradients: a primary crimson wash (subdued), a soft
 * accent glow, and a secondary accent accent. Opacities stay low so the
 * glass surfaces remain readable in both light and dark modes.
 */
export function BackgroundAurora({ reduceMotion = false }: { reduceMotion?: boolean }) {
  const systemReducedMotion = useReducedMotion()
  const isReduced = systemReducedMotion || reduceMotion

  return (
    <motion.div
      className="fixed inset-0 z-[-10] pointer-events-none"
      animate={
        isReduced
          ? {}
          : {
              x: [0, 12, 0, -12, 0],
              y: [0, -8, 0, 8, 0],
              transition: {
                duration: 24,
                repeat: Infinity,
                ease: [0.25, 0.46, 0.45, 0.94],
              },
            }
      }
    >
      {/* Primary crimson wash — very soft, slow-pulsing */}
      <div
        className={cn(
          'fixed top-[-10%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-accent/10 blur-[140px]',
          'animate-pulse',
          isReduced ? '' : 'animate-pulse'
        )}
      />
      {/* Secondary accent glow — lower opacity, slower drift */}
      <div
        className={cn(
          'fixed bottom-[-10%] right-[-10%] w-[45vw] h-[45vw] rounded-full bg-accent/4 blur-[100px]',
          isReduced ? '' : 'animate-pulse',
          'delay-6000'
        )}
      />
      {/* Tertiary accent rim — subtle, positioned upper-right */}
      <div
        className={cn(
          'fixed top-[20%] right-[-5%] w-[35vw] h-[35vw] rounded-full bg-accent/4 blur-[80px]',
          isReduced ? '' : 'animate-pulse',
          'delay-11000'
        )}
      />
      {/* Soft crimson radial vignette at center — adds depth without saturation */}
      <div
        className={cn(
          'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[40vw] h-[40vw] rounded-full opacity-40',
          isReduced ? '' : 'animate-pulse'
        )}
        style={{ background: 'radial-gradient(circle, rgb(var(--accent) / 0.08) 0%, transparent 70%)' }}
      />
    </motion.div>
  )
}
