import { describe, expect, it } from 'vitest'
import { goShortcutPage, isEditableTarget, shouldHandleShortcut, SHORTCUT_HELP } from './keyboard'

describe('isEditableTarget', () => {
  it('detects form fields', () => {
    expect(isEditableTarget({ tagName: 'INPUT' } as unknown as HTMLElement)).toBe(true)
    expect(isEditableTarget({ tagName: 'TEXTAREA' } as unknown as HTMLElement)).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV' } as unknown as HTMLElement)).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })

  it('detects contenteditable', () => {
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true } as unknown as HTMLElement)).toBe(true)
  })
})

describe('shouldHandleShortcut', () => {
  const event = (target: unknown, modifiers: Partial<KeyboardEvent> = {}) =>
    ({
      target,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      ...modifiers
    }) as KeyboardEvent

  it('fires on plain keys outside inputs', () => {
    expect(shouldHandleShortcut(event({ tagName: 'DIV' }), true)).toBe(true)
  })

  it('does not fire inside inputs', () => {
    expect(shouldHandleShortcut(event({ tagName: 'INPUT' }), true)).toBe(false)
  })

  it('does not fire with modifiers', () => {
    expect(shouldHandleShortcut(event({ tagName: 'DIV' }, { ctrlKey: true }), true)).toBe(false)
    expect(shouldHandleShortcut(event({ tagName: 'DIV' }, { metaKey: true }), true)).toBe(false)
  })

  it('respects the enabled setting', () => {
    expect(shouldHandleShortcut(event({ tagName: 'DIV' }), false)).toBe(false)
  })
})

describe('goShortcutPage', () => {
  it('maps g-chords to pages', () => {
    expect(goShortcutPage('h')).toBe('home')
    expect(goShortcutPage('F')).toBe('focus')
    expect(goShortcutPage('x')).toBeNull()
  })
})

describe('SHORTCUT_HELP', () => {
  it('covers every documented shortcut', () => {
    const keys = SHORTCUT_HELP.map((entry) => entry.labelKey)
    expect(keys).toContain('shortcuts.palette')
    expect(keys).toContain('shortcuts.help')
    expect(keys).toContain('shortcuts.undo')
  })
})
