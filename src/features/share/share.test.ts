import { describe, expect, it } from 'vitest'
import {
  buildShareText,
  buildShareTextFromParams,
  isShareTargetPath,
  SHARE_GUARD_KEY,
  SHARE_MAX_LENGTH,
  shouldSkipDuplicate
} from './share'

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    dump: () => Object.fromEntries(map)
  }
}

describe('share target text', () => {
  it('uses text when only text is shared', () => {
    expect(buildShareText({ text: '  buy milk  ' })).toBe('buy milk')
  })

  it('uses the title when only a title is shared', () => {
    expect(buildShareText({ title: 'Read this' })).toBe('Read this')
  })

  it('uses the URL when only a URL is shared', () => {
    expect(buildShareText({ url: 'https://example.com/a' })).toBe('https://example.com/a')
  })

  it('prepends a different title and appends the URL on its own line', () => {
    expect(
      buildShareText({
        title: 'Article',
        text: 'Worth reading',
        url: 'https://example.com/a'
      })
    ).toBe('Article\nWorth reading\nhttps://example.com/a')
  })

  it('does not repeat a title that equals the text or a URL already present', () => {
    expect(buildShareText({ title: 'Same', text: 'Same' })).toBe('Same')
    expect(
      buildShareText({ text: 'See https://example.com/a', url: 'https://example.com/a' })
    ).toBe('See https://example.com/a')
  })

  it('returns null for empty or whitespace-only shares', () => {
    expect(buildShareText({})).toBeNull()
    expect(buildShareText({ title: '  ', text: '\n', url: ' ' })).toBeNull()
  })

  it('trims and caps very long shares', () => {
    const long = 'x'.repeat(SHARE_MAX_LENGTH + 200)
    expect(buildShareText({ text: long })).toHaveLength(SHARE_MAX_LENGTH)
  })

  it('reads title, text and url from URLSearchParams', () => {
    const params = new URLSearchParams({ title: 'T', text: 'Body', url: 'https://e.co' })
    expect(buildShareTextFromParams(params)).toBe('T\nBody\nhttps://e.co')
  })
})

describe('share target guards', () => {
  it('recognises /share and nested share paths', () => {
    expect(isShareTargetPath('/share')).toBe(true)
    expect(isShareTargetPath('/share/')).toBe(true)
    expect(isShareTargetPath('/app/share')).toBe(true)
    expect(isShareTargetPath('/')).toBe(false)
    expect(isShareTargetPath('/shared')).toBe(false)
  })

  it('skips the same text twice inside ten seconds but allows it later', () => {
    const storage = memoryStorage()
    expect(shouldSkipDuplicate('hello', storage, 1_000)).toBe(false)
    expect(shouldSkipDuplicate('hello', storage, 5_000)).toBe(true)
    expect(shouldSkipDuplicate('hello', storage, 20_000)).toBe(false)
    expect(storage.getItem(SHARE_GUARD_KEY)).toContain('hello')
  })

  it('allows a different text immediately', () => {
    const storage = memoryStorage()
    expect(shouldSkipDuplicate('one', storage, 1_000)).toBe(false)
    expect(shouldSkipDuplicate('two', storage, 1_001)).toBe(false)
  })
})
