import { useEffect, useState } from 'react'
import { ArrowUp } from '@phosphor-icons/react'

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 360)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) return null

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll to top"
      className="fixed bottom-24 right-4 z-30 grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-md transition hover:border-accent/50 hover:text-accent-text active:scale-95"
    >
      <ArrowUp size={18} weight="bold" />
    </button>
  )
}
