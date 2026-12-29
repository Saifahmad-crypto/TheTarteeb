import { motion, useReducedMotion } from 'framer-motion'
import { Check, X } from '@phosphor-icons/react'

export function IconMorphSwitch({
  checked,
  onChange,
  label = 'Toggle'
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
}) {
  const reduced = useReducedMotion()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-8 w-14 items-center rounded-full border border-line p-1 transition-colors ${
        checked ? 'bg-accent' : 'bg-surface-2'
      }`}
    >
      <motion.span
        layout
        animate={reduced ? undefined : { rotate: checked ? 360 : 0 }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 450, damping: 26 }}
        className="grid h-6 w-6 place-items-center rounded-full bg-surface text-ink shadow-sm"
        style={{ marginLeft: checked ? 'auto' : '0' }}
      >
        {checked ? <Check size={13} weight="bold" className="text-accent-text" /> : <X size={13} weight="bold" />}
      </motion.span>
    </button>
  )
}

export function BurstCheckbox({
  checked,
  onChange,
  label = 'Check'
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
}) {
  const reduced = useReducedMotion()
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      whileTap={reduced ? undefined : { scale: 0.88 }}
      onClick={() => onChange(!checked)}
      className={`relative grid h-6 w-6 place-items-center rounded-lg border-2 transition-colors ${
        checked ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface'
      }`}
    >
      {checked && !reduced && (
        <motion.span
          initial={{ scale: 0.6, opacity: 0.8 }}
          animate={{ scale: 1.8, opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 rounded-lg border-2 border-accent"
        />
      )}
      {checked && <Check size={14} weight="bold" />}
    </motion.button>
  )
}
