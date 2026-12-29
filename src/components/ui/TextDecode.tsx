import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

export function TextDecode({ text, className = '' }: { text: string; className?: string }) {
  const reduced = useReducedMotion()
  const [out, setOut] = useState(text)

  useEffect(() => {
    if (reduced) {
      setOut(text)
      return
    }
    let iter = 0
    const id = window.setInterval(() => {
      setOut(
        text
          .split('')
          .map((ch, idx) => (ch === ' ' || idx < iter ? ch : CHARS[Math.floor(Math.random() * CHARS.length)]))
          .join('')
      )
      iter += 1 / 2
      if (iter >= text.length) window.clearInterval(id)
    }, 24)
    return () => window.clearInterval(id)
  }, [text, reduced])

  return <span className={className}>{out}</span>
}
