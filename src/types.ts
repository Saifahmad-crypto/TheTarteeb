export type ItemKind = 'task' | 'deadline' | 'habit' | 'lecture' | 'project' | 'learning'

export type LearningStatus = 'queued' | 'active' | 'done'

export interface Item {
  id: number
  kind: ItemKind
  title: string
  note: string
  projectId: number | null
  /** YYYY-MM-DD, deadlines only */
  dueDate: string | null
  /** YYYY-MM-DD when picked for Today's 3 */
  scheduledFor: string | null
  done: boolean
  /** ISO timestamp */
  completedAt: string | null
  /** Pinned next step, projects only */
  nextStep: string | null
  /** Lectures only */
  watched: boolean
  /** Learning queue only */
  learningStatus: LearningStatus | null
  /** Projects only — paused projects stay safe but leave the active list */
  paused: boolean
  createdAt: string
  updatedAt: string
}

export type NewItem = Omit<Item, 'id'>

export interface HabitLog {
  id?: number
  habitId: number
  /** YYYY-MM-DD */
  date: string
}

export interface Meta {
  key: string
  value: string
}

export type SessionType = 'focus' | 'break'

export interface Session {
  id?: number
  category: string
  linkedTaskId: number | null
  /** Project the session belongs to (from linked task or direct link) */
  projectId: number | null
  /** ISO timestamp */
  startedAt: string
  /** ISO timestamp */
  endedAt: string | null
  durationMinutes: number
  type: SessionType
  completed: boolean
}

export interface Settings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  /** Long break after this many focus sessions */
  longBreakEvery: number
  sound: boolean
  vibration: boolean
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn: number
  categories: string[]
}

export interface WeeklyFocus {
  /** YYYY-MM-DD (week start) */
  weekStart: string
  projectId: number | null
  setAt: string
}

export type Page = 'home' | 'focus' | 'week' | 'later' | 'projects' | 'learning' | 'done' | 'settings'
