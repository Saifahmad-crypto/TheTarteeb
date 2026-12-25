/** Shared easing curves for premium, minimal motion. */
export const ease = {
  // Gentle, premium ease-out for entrances
  out: [0.25, 0.46, 0.45, 0.94],
  // Slightly sharper for exits
  outSharp: [0.4, 0, 0.6, 1],
  // Springy but controlled for playful moments
  spring: [0.34, 1.56, 0.64, 1],
  // Decelerating for overlays and menus
  decelerate: [0.45, 0, 0.55, 1],
} as const

/** Spring presets for different interaction types. */
export const spring = {
  // Gentle, bouncy spring for cards and overlays
  gentle: { type: 'spring', stiffness: 260, damping: 20 },
  // Snappy spring for button presses
  snappy: { type: 'spring', stiffness: 500, damping: 30 },
  // Slow, organic spring for ambient motion
  organic: { type: 'spring', stiffness: 120, damping: 18 },
  // Very subtle spring for micro-interactions
  subtle: { type: 'spring', stiffness: 400, damping: 25 },
} as const

/** Duration presets in seconds. */
export const duration = {
  instant: 0,
  fast: 0.15,
  normal: 0.25,
  slow: 0.35,
  page: 0.5,
} as const

/**
 * Shared fade variants. Consumers apply `transition` via Framer Motion's
 * `transition` prop on the motion component.
 */
export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
}

export const fadeInUp = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 12 },
}

export const slideInRight = {
  hidden: { x: 24, opacity: 0 },
  visible: { x: 0, opacity: 1 },
  exit: { x: 24, opacity: 0 },
}

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.92 },
}

/** Stagger container for sequential list entrances. */
export const staggerContainer = {
  hidden: {},
  visible: {},
}

/** Stagger item for list children. */
export const staggerItem = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
}

/** Standard transition objects for common use cases. */
export const transition = {
  fast: { duration: duration.fast, ease: ease.out },
  normal: { duration: duration.normal, ease: ease.out },
  slow: { duration: duration.slow, ease: ease.out },
  spring: { ...spring.snappy },
  fade: { duration: duration.fast, ease: ease.out },
  slide: { duration: duration.normal, ease: ease.out },
  scale: { duration: duration.fast, ease: ease.spring },
} as const
