import { cn } from '../lib/cn'

/** Faint Islamic geometry (khatim star lattice). Pure decoration. */
export function GeoPattern({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 240 120"
    >
      <defs>
        <pattern id="tarteeb-girih" width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.7">
            <path d="M28 4 52 28 28 52 4 28Z" />
            <path d="M28 12 44 28 28 44 12 28Z" opacity="0.5" />
            <path d="M0 0 56 56M56 0 0 56" opacity="0.2" />
            <circle cx="28" cy="28" r="1.4" fill="currentColor" stroke="none" />
          </g>
        </pattern>
      </defs>
      <rect width="240" height="120" fill="url(#tarteeb-girih)" />
    </svg>
  )
}

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 13.53,8.3 19.07,4.93 15.7,10.47 22,12 15.7,13.53 19.07,19.07 13.53,15.7 12,22 10.47,15.7 4.93,19.07 8.3,13.53 2,12 8.3,10.47 4.93,4.93 10.47,8.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  )
}
