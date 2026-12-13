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
    case '/refresh':
      return { page: 'refresh' }
    case '/timeline':
      return { page: 'timeline' }
    case '/insights':
      return { page: 'insights' }
    case '/money':
      return { page: 'money' }
    case '/ramadan':
      return { page: 'ramadan' }
    default:
      return null
  }
}

export interface DeskBadgeInfo {
  todayThree: number
  deadlines: number
}

export interface DeskIcon {
  labelKey: string
  route: string
  page: Page
  category?: string
}

/** Ten phone-friendly shortcuts, same destinations as the hotspots. */
export const DESK_ICONS: DeskIcon[] = [
  { labelKey: 'desk.icons.todayThree', route: '/', page: 'home' },
  { labelKey: 'desk.icons.deadlines', route: '/deadlines', page: 'later' },
  { labelKey: 'desk.icons.week', route: '/hafta', page: 'week' },
  { labelKey: 'desk.icons.learn', route: '/seekhna', page: 'learning' },
  { labelKey: 'desk.icons.guitar', route: '/focus?c=guitar', page: 'focus', category: 'Guitar' },
  { labelKey: 'desk.icons.focus', route: '/focus', page: 'focus' },
  { labelKey: 'desk.icons.study', route: '/later', page: 'later' },
  { labelKey: 'desk.icons.projects', route: '/projects', page: 'projects' },
  { labelKey: 'desk.icons.namaz', route: '/namaz', page: 'namaz' },
  { labelKey: 'desk.icons.accounts', route: '/accounts', page: 'accounts' },
  { labelKey: 'desk.icons.refresh', route: '/refresh', page: 'refresh' },
  { labelKey: 'desk.icons.timeline', route: '/timeline', page: 'timeline' },
  { labelKey: 'desk.icons.insights', route: '/insights', page: 'insights' },
  { labelKey: 'desk.icons.money', route: '/money', page: 'money' },
  { labelKey: 'desk.icons.ramadan', route: '/ramadan', page: 'ramadan' }
]
