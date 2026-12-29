import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { PencilSimple, Plus, ShareNetwork, Trash, X } from '@phosphor-icons/react'

interface GooeyFloatingMenuProps {
  onEdit?: () => void
  onShare?: () => void
  onDelete?: () => void
}

export function GooeyFloatingMenu({ onEdit, onShare, onDelete }: GooeyFloatingMenuProps) {
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()

  const actions = [
    { id: 'edit', label: 'Edit', Icon: PencilSimple, onClick: onEdit },
    { id: 'share', label: 'Share', Icon: ShareNetwork, onClick: onShare },
    { id: 'delete', label: 'Delete', Icon: Trash, onClick: onDelete }
  ]

  return (
    <div className="relative inline-flex flex-col items-center">
      {/* SVG Gooey Filter */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="tarteeb-gooey">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-accent/10 backdrop-blur-[1px] transition-opacity"
        />
      )}

      <div
        className="relative z-40 flex flex-col-reverse items-center gap-2.5"
        style={{ filter: reduced ? 'none' : 'url(#tarteeb-gooey)' }}
      >
        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.92 }}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          className={`grid h-12 w-12 place-items-center rounded-full bg-accent text-on-accent transition-shadow ${
            open ? 'shadow-[0_0_20px_rgba(59,130,246,0.55)]' : 'shadow-md'
          }`}
        >
          {open ? <X size={20} weight="bold" /> : <Plus size={20} weight="bold" />}
        </motion.button>

        <AnimatePresence>
          {open &&
            actions.map(({ id, label, Icon, onClick }, idx) => (
              <motion.button
                key={id}
                type="button"
                initial={reduced ? false : { opacity: 0, y: 24, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? undefined : { opacity: 0, y: 24, scale: 0.6 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 420, damping: 24, delay: idx * 0.04 }
                }
                onClick={() => {
                  setOpen(false)
                  onClick?.()
                }}
                aria-label={label}
                className="grid h-10 w-10 place-items-center rounded-full bg-accent text-on-accent shadow-md"
              >
                <Icon size={17} weight="bold" />
              </motion.button>
            ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
