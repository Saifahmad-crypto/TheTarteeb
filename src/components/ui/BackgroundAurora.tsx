import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

/**
 * Subtle ambient background motion: slowly drifting blurred gradients that
 * add depth behind the app content. Respects prefers-reduced-motion.
 */
export function BackgroundAurora() {
  const isReduced = useReducedMotion()

  return (
    <motion.div
      className="fixed inset-0 z-[-10] pointer-events-none"
      animate={
        isReduced
          ? {}
          : {
              x: [0, 15, 0, -15, 0],
              y: [0, -10, 0, 10, 0],
              transition: {
                duration: 20,
                repeat: Infinity,
                ease: [0.25, 0.46, 0.45, 0.94],
              },
            }
      }
    >
      <div
        className={cn(
          'fixed top-[-8%] left-[-8%] w-[55vw] h-[55vw] rounded-full bg-accent/10 blur-[120px]',
          isReduced ? '' : 'animate-pulse'
        )}
      />
      <div
        className={cn(
          'fixed bottom-[-8%] right-[-8%] w-[45vw] h-[45vw] rounded-full bg-accent/4 blur-[100px]',
          isReduced ? '' : 'animate-pulse',
          'delay-6000'
        )}
      />
      <div
        className={cn(
          'fixed top-[25%] right-[-3%] w-[35vw] h-[35vw] rounded-full bg-success/4 blur-[80px]',
          isReduced ? '' : 'animate-pulse',
          'delay-11000'
        )}
      />
    </motion.div>
  )
}
