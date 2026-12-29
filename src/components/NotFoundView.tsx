import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Moon, Sun } from '@phosphor-icons/react'

interface NotFoundViewProps {
  onHome: () => void
}

export function NotFoundView({ onHome }: NotFoundViewProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [blink, setBlink] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')

  useEffect(() => {
    const id = window.setInterval(() => {
      setBlink(true)
      window.setTimeout(() => setBlink(false), 140)
    }, 3400)
    return () => window.clearInterval(id)
  }, [])

  const handleMove = (clientX: number, clientY: number, rect: DOMRect) => {
    const dx = ((clientX - (rect.left + rect.width / 2)) / rect.width) * 8
    const dy = ((clientY - (rect.top + rect.height / 2)) / rect.height) * 8
    setOffset({
      x: Math.max(-4, Math.min(4, dx)),
      y: Math.max(-4, Math.min(4, dy))
    })
  }

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
  }

  return (
    <div
      className="relative flex min-h-[70svh] flex-col items-center justify-center overflow-hidden px-6 text-center"
      onPointerMove={(e) => handleMove(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())}
    >
      {/* Thin pink progress line at top */}
      <div className="absolute inset-x-0 top-0 h-1 bg-[#EC4899]/20">
        <div className="h-full w-1/3 rounded-r-full bg-[#EC4899]" />
      </div>

      {/* Theme toggle in corner */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle dark mode"
        className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-sm transition active:scale-95"
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <div className="rounded-3xl border border-line bg-surface px-10 py-12 shadow-[8px_8px_24px_rgba(0,0,0,0.06),-8px_-8px_24px_rgba(255,255,255,0.7)]">
        <div className="flex items-center justify-center gap-2 font-display text-6xl font-bold tracking-tight text-ink">
          <span>4</span>
          <motion.span
            drag
            dragSnapToOrigin
            dragElastic={0.4}
            whileDrag={{ scale: 1.08 }}
            className="relative inline-flex h-14 w-12 cursor-grab items-center justify-center gap-1.5 rounded-full border-4 border-ink bg-surface active:cursor-grabbing"
          >
            {[0, 1].map((eye) => (
              <span
                key={eye}
                className="inline-block w-2.5 rounded-full transition-all duration-75"
                style={{
                  height: blink ? '2px' : '10px',
                  backgroundColor: dark ? '#EC4899' : 'rgb(var(--text))',
                  boxShadow: dark ? '0 0 10px #EC4899' : 'none',
                  transform: `translate(${offset.x}px, ${offset.y}px)`
                }}
              />
            ))}
          </motion.span>
          <span>4</span>
        </div>

        <p className="mt-4 text-base font-semibold text-ink underline decoration-[#EC4899] decoration-wavy underline-offset-4">
          Lost in the soft void
        </p>
        <p className="mt-2 max-w-xs text-xs text-muted">
          Drag the zero around or head back to your workspace.
        </p>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onHome}
          className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-[#EC4899] px-6 py-2.5 text-sm font-semibold text-white shadow-sm"
        >
          Take me home
        </motion.button>
      </div>
    </div>
  )
}
