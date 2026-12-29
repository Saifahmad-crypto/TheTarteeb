import { useState } from 'react'
import { motion } from 'framer-motion'
import { Star } from '@phosphor-icons/react'

interface StarButtonProps {
  initialCount?: number
  initialStarred?: boolean
}

export function StarButton({ initialCount = 0, initialStarred = false }: StarButtonProps) {
  const [starred, setStarred] = useState(initialStarred)
  const [count, setCount] = useState(initialCount)

  const toggle = () => {
    const next = !starred
    setStarred(next)
    setCount((c) => (next ? c + 1 : Math.max(0, c - 1)))
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={toggle}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-sm"
    >
      <Star size={15} weight={starred ? 'fill' : 'regular'} className={starred ? 'text-warning' : 'text-muted'} />
      <span className="tabular-nums">{count}</span>
    </motion.button>
  )
}
