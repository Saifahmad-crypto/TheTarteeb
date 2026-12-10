import { useEffect, useRef, useState, type ReactNode } from 'react'

interface DeferredSectionProps {
  children: ReactNode
  /** Approximate height so the page does not jump while the section is offscreen. */
  minHeight?: number
  /** Start mounting slightly before the section scrolls into view. */
  rootMargin?: string
  label?: string
}

/**
 * Offscreen home sections are mounted only when they are about to be seen.
 * This keeps the first render light (fewer live queries and DOM nodes) without
 * changing layout: a min-height placeholder reserves the same space.
 */
export function DeferredSection({
  children,
  minHeight = 180,
  rootMargin = '320px',
  label
}: DeferredSectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (!('IntersectionObserver' in window)) {
      setShow(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShow(true)
          observer.disconnect()
        }
      },
      { rootMargin }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [rootMargin])

  return (
    <div
      ref={ref}
      role={label ? 'group' : undefined}
      style={show ? undefined : { minHeight }}
      aria-busy={!show}
      aria-label={show ? undefined : label}
    >
      {show ? children : null}
    </div>
  )
}
