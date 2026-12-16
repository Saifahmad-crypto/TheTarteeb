import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import { parseStoredTheme, resolveTheme, resolveThemeAt, themeColor } from './theme'

const bootScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1] ?? ''

interface BootOptions {
  saved?: string | null
  prefersDark?: boolean
  storageThrows?: boolean
  hour?: number
}

function runBoot({ saved = null, prefersDark = false, storageThrows = false, hour = 12 }: BootOptions) {
  const attributes: Record<string, string> = {}
  const style: Record<string, string> = {}
  const meta = {
    content: '',
    setAttribute(key: string, value: string) {
      if (key === 'content') this.content = value
    }
  }
  const documentStub = {
    documentElement: {
      setAttribute(key: string, value: string) {
        attributes[key] = value
      },
      style
    },
    querySelector(selector: string) {
      return selector === 'meta[name="theme-color"]' ? meta : null
    }
  }
  const storageStub = {
    getItem() {
      if (storageThrows) throw new Error('storage disabled')
      return saved
    }
  }
  const windowStub = {
    matchMedia() {
      return { matches: prefersDark }
    }
  }
  // Fixed hour so the boot script's evening rule is deterministic.
  const dateStub = function () {
    return { getHours: () => hour }
  }
  new Function('window', 'document', 'localStorage', 'Date', bootScript)(
    windowStub,
    documentStub,
    storageStub,
    dateStub
  )
  return { attributes, style, meta }
}

describe('theme resolution', () => {
  it('resolves explicit preferences', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('follows the device for system', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('goes dark in the evening only for system', () => {
    expect(resolveThemeAt('system', false, 19)).toBe('dark')
    expect(resolveThemeAt('system', false, 12)).toBe('light')
    expect(resolveThemeAt('system', true, 12)).toBe('dark')
    expect(resolveThemeAt('light', false, 22)).toBe('light')
    expect(resolveThemeAt('dark', false, 9)).toBe('dark')
  })

  it('maps resolved themes to browser chrome colours', () => {
    expect(themeColor('light')).toBe('#FFFFFF')
    expect(themeColor('dark')).toBe('#000000')
  })

  it('only accepts known stored values', () => {
    expect(parseStoredTheme('dark')).toBe('dark')
    expect(parseStoredTheme('system')).toBe('system')
    expect(parseStoredTheme('sepia')).toBeNull()
    expect(parseStoredTheme(null)).toBeNull()
  })
})

describe('pre-paint boot script', () => {
  it('exists before the app bundle', () => {
    expect(bootScript).toContain('tarteeb.theme')
    expect(html.indexOf('tarteeb.theme')).toBeLessThan(html.indexOf('/src/main.tsx'))
    expect(html).toContain('<meta name="color-scheme" content="light dark" />')
  })

  it('paints a saved dark theme immediately', () => {
    const result = runBoot({ saved: 'dark', prefersDark: false })
    expect(result.attributes['data-theme']).toBe('dark')
    expect(result.style.colorScheme).toBe('dark')
    expect(result.meta.content).toBe('#000000')
  })

  it('paints a saved light theme immediately', () => {
    const result = runBoot({ saved: 'light', prefersDark: true })
    expect(result.attributes['data-theme']).toBe('light')
    expect(result.style.colorScheme).toBe('light')
    expect(result.meta.content).toBe('#FFFFFF')
  })

  it('uses prefers-color-scheme when nothing is saved', () => {
    expect(runBoot({ prefersDark: true }).attributes['data-theme']).toBe('dark')
    expect(runBoot({ prefersDark: false }).attributes['data-theme']).toBe('light')
  })

  it('turns system dark in the evening but never overrides an explicit light', () => {
    expect(runBoot({ saved: 'system', prefersDark: false, hour: 19 }).attributes['data-theme']).toBe('dark')
    expect(runBoot({ saved: 'system', prefersDark: false, hour: 12 }).attributes['data-theme']).toBe('light')
    expect(runBoot({ saved: 'light', prefersDark: false, hour: 22 }).attributes['data-theme']).toBe('light')
    expect(runBoot({ saved: 'dark', prefersDark: false, hour: 9 }).attributes['data-theme']).toBe('dark')
  })

  it('resolves a saved system preference against the device', () => {
    expect(runBoot({ saved: 'system', prefersDark: true }).attributes['data-theme']).toBe('dark')
    expect(runBoot({ saved: 'system', prefersDark: false }).attributes['data-theme']).toBe('light')
  })

  it('falls back to the device when storage is unavailable or invalid', () => {
    expect(runBoot({ storageThrows: true, prefersDark: true }).attributes['data-theme']).toBe('dark')
    expect(runBoot({ saved: 'sepia', prefersDark: true }).attributes['data-theme']).toBe('dark')
  })
})
