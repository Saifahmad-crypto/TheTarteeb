import type { Page } from '../../types'

export interface DeskDestination {
  page: Page
  /** Optional focus category to preselect. */
  category?: string
}

/**
 * The SVG uses friendly paths (`/hafta`, `/seekhna`, `/deadlines`).
 * Translate them to the real app pages. A null result means the route is
 * unknown and the hotspot should do nothing.
 */
export function deskDestination(route: string): DeskDestination | null {
  switch (route) {
    case '/':
      return { page: 'home' }
    case '/deadlines':
      // The app has no standalone deadlines page; Later holds the Deadlines section.
      return { page: 'later' }
    case '/hafta':
      return { page: 'week' }
    case '/seekhna':
      return { page: 'learning' }
    case '/focus?c=guitar':
      return { page: 'focus', category: 'Guitar' }
    case '/focus':
      return { page: 'focus' }
    case '/later':
      return { page: 'later' }
    case '/projects':
      return { page: 'projects' }
    case '/namaz':
      return { page: 'namaz' }
    case '/accounts':
      return { page: 'accounts' }
    default:
      return null
  }
}

export interface DeskBadgeInfo {
  todayThree: number
  deadlines: number
}

/**
 * Window tint by local hour. Morning light blue, afternoon pale,
 * evening warm orange, night navy.
 */
export function windowTint(hour: number): { color: string; opacity: number } {
  if (hour >= 5 && hour < 11) return { color: '#B9DFF5', opacity: 0.58 }
  if (hour >= 11 && hour < 16) return { color: '#F6EBD2', opacity: 0.4 }
  if (hour >= 16 && hour < 20) return { color: '#F0A057', opacity: 0.52 }
  return { color: '#1B2344', opacity: 0.58 }
}

export interface DeskIcon {
  label: string
  route: string
  page: Page
  category?: string
}

/** Ten phone-friendly shortcuts, same destinations as the hotspots. */
export const DESK_ICONS: DeskIcon[] = [
  { label: 'Aaj ke 3', route: '/', page: 'home' },
  { label: 'Deadlines', route: '/deadlines', page: 'later' },
  { label: 'Hafta', route: '/hafta', page: 'week' },
  { label: 'Seekhna', route: '/seekhna', page: 'learning' },
  { label: 'Guitar', route: '/focus?c=guitar', page: 'focus', category: 'Guitar' },
  { label: 'Focus', route: '/focus', page: 'focus' },
  { label: 'Padhai', route: '/later', page: 'later' },
  { label: 'Projects', route: '/projects', page: 'projects' },
  { label: 'Namaz', route: '/namaz', page: 'namaz' },
  { label: 'Accounts', route: '/accounts', page: 'accounts' }
]
