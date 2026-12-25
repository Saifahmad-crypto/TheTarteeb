import type { ReactNode } from 'react'
import { motion, useMotionValue, useSpring, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { cn } from '../../lib/cn'

export function Card({
  children,
  className,
  hover = true,
  entrance = false,
  delay = 0
}: {
  children: ReactNode
  className?: string
  hover?: boolean
  entrance?: boolean
  delay?: number
}) {
  const isReduced = useReducedMotion()

  return (
    <motion.div
      initial={entrance ? { opacity: 0, y: 10 } : undefined}
      animate={entrance ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.25, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      whileHover={
        hover && !isReduced
          ? { y: -4, shadow: '0 8px 24px rgb(var(--shadow) / 0.12)' }
          : undefined
      }
      whileTap={!isReduced && hover ? { scale: 0.98 } : undefined}
      className={cn(
        'relative rounded-sm border border-line/40 bg-surface/80 backdrop-blur-md shadow-soft transition-all duration-200',
        className
      )}
    >
      {children}
    </motion.div>
  )
}

type MotionDivStyle = NonNullable<HTMLMotionProps<'div'>['style']>

export function CardTilt({
  children,
  className,
  maxTilt = 8
}: {
  children: ReactNode
  className?: string
  maxTilt?: number
}) {
  const isReduced = useReducedMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const xSpring = useSpring(x, { stiffness: 500, damping: 30 })
  const ySpring = useSpring(y, { stiffness: 500, damping: 30 })

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isReduced) return
    const rect = event.currentTarget.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const xPercent = ((event.clientX - centerX) / (rect.width / 2)) * maxTilt
    const yPercent = -((event.clientY - centerY) / (rect.height / 2)) * maxTilt
    x.set(xPercent)
    y.set(yPercent)
  }

  const handleMouseLeave = () => {
    if (!isReduced) {
      x.set(0)
      y.set(0)
    }
  }

  const style: MotionDivStyle = { rotateX: ySpring, rotateY: xSpring }

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={cn(
        'relative rounded-sm border border-line/40 bg-surface/80 backdrop-blur-md shadow-soft transform-style-3d',
        className
      )}
    >
      {children}
    </motion.div>
  )
}

export function SectionLabel({ children, className, icon }: { children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <div className={cn('ui-chrome flex items-center gap-2 label-text font-semibold text-ink', className)}>
      {icon ?? <span className="h-1.5 w-1.5 shrink-0 bg-accent" aria-hidden="true" />}
      {children}
    </div>
  )
}
