/** Keyboard shortcut detection helpers (pure, testable). */

export type ShortcutPage = 'home' | 'focus' | 'namaz' | 'projects' | 'later' | 'academics'

const GO_MAP: Record<string, ShortcutPage> = {
  h: 'home',
  f: 'focus',
  n: 'namaz',
  p: 'projects',
  l: 'later',
  a: 'academics'
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as { tagName?: unknown; isContentEditable?: unknown }
  const tag = typeof el.tagName === 'string' ? el.tagName.toLowerCase() : ''
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if (el.isContentEditable === true) return true
  return false
}

export function shouldHandleShortcut(event: KeyboardEvent, enabled: boolean): boolean {
  if (!enabled) return false
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  if (isEditableTarget(event.target)) return false
  return true
}

export function goShortcutPage(secondKey: string): ShortcutPage | null {
  return GO_MAP[secondKey.toLowerCase()] ?? null
}

export interface ShortcutEntry {
  keys: string
  labelKey: string
}

export const SHORTCUT_HELP: ShortcutEntry[] = [
  { keys: '/', labelKey: 'shortcuts.search' },
  { keys: 'n', labelKey: 'shortcuts.newNote' },
  { keys: 'Ctrl K', labelKey: 'shortcuts.palette' },
  { keys: 'g h', labelKey: 'shortcuts.goHome' },
  { keys: 'g f', labelKey: 'shortcuts.goFocus' },
  { keys: 'g n', labelKey: 'shortcuts.goNamaz' },
  { keys: 'g p', labelKey: 'shortcuts.goProjects' },
  { keys: 'g l', labelKey: 'shortcuts.goLater' },
  { keys: 'g a', labelKey: 'shortcuts.goAcademics' },
  { keys: '?', labelKey: 'shortcuts.help' },
  { keys: 'Ctrl Z', labelKey: 'shortcuts.undo' }
]
