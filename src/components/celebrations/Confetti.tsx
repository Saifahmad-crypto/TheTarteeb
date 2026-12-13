import { useMemo } from 'react'

const PARTICLE_COUNT = 24

/** CSS-only confetti burst (transform/opacity only), tokens via CSS classes. */
export function Confetti() {
  const particles = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, index) => {
        const angle = (index / PARTICLE_COUNT) * Math.PI * 2
        const distance = 56 + ((index * 37) % 72)
        return {
          id: index,
          accent: index % 3 !== 0,
          x: `${Math.round(Math.cos(angle) * distance)}px`,
          y: `${Math.round(Math.sin(angle) * distance - 24)}px`,
          delay: `${(index % 6) * 24}ms`
        }
      }),
    []
  )
  return (
    <div className="confetti" data-testid="confetti" aria-hidden="true">
      {particles.map((particle) => (
        <span
          key={particle.id}
          className={particle.accent ? 'confetti-dot confetti-accent' : 'confetti-dot confetti-neutral'}
          style={
            {
              '--confetti-x': particle.x,
              '--confetti-y': particle.y,
              animationDelay: particle.delay
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
