import { useState } from 'react'

/**
 * Keeps long lists usable without inventing a virtual scroller: only the first
 * `step` rows are mounted, and the rest appear on request. Sorting and filters
 * stay exactly the same, so nothing moves once it is shown.
 */
export function useWindowed<T>(items: T[], step = 100) {
  const [limit, setLimit] = useState(step)
  return {
    visible: items.slice(0, limit),
    hidden: Math.max(0, items.length - limit),
    showMore: () => setLimit((value) => value + step)
  }
}
