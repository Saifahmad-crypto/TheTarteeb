import { describe, expect, it } from 'vitest'
import deskSvg from '../../assets/tarteeb-desk.svg?raw'
import { PAGES } from '../../lib/routes'
import { normalizeSettings } from '../../lib/settings'
import { DESK_ICONS, deskDestination, windowTint } from './desk'

function svgRoutes(): string[] {
  return Array.from(deskSvg.matchAll(/data-route="([^"]+)"/g), (match) => match[1])
}

describe('desk hotspot routes', () => {
  it('finds all ten clickable objects in the SVG', () => {
    expect(svgRoutes()).toHaveLength(10)
  })

  it('maps every SVG data-route to a real app page', () => {
    for (const route of svgRoutes()) {
      const destination = deskDestination(route)
      expect(destination, `missing destination for ${route}`).not.toBeNull()
      expect(PAGES).toContain(destination?.page)
    }
  })

  it('maps every phone icon destination to a real page', () => {
    for (const icon of DESK_ICONS) {
      expect(PAGES).toContain(icon.page)
      expect(deskDestination(icon.route)).toEqual({
        page: icon.page,
        ...(icon.category ? { category: icon.category } : {})
      })
    }
  })

  it('returns null for an unknown route instead of inventing a page', () => {
    expect(deskDestination('/made-up')).toBeNull()
  })

  it('keeps the SVG under 20 KB', () => {
    expect(new Blob([deskSvg]).size).toBeLessThan(20 * 1024)
  })
})

describe('window light', () => {
  it('changes tint through the day', () => {
    expect(windowTint(7).color).toBe('#B9DFF5')
    expect(windowTint(13).color).toBe('#F6EBD2')
    expect(windowTint(18).color).toBe('#F0A057')
    expect(windowTint(23).color).toBe('#1B2344')
    expect(windowTint(2).color).toBe('#1B2344')
  })
})

describe('desk settings', () => {
  it('defaults to desk view with labels hidden', () => {
    const settings = normalizeSettings({})
    expect(settings.deskView).toBe(true)
    expect(settings.showDeskLabels).toBe(false)
  })

  it('keeps saved desk preferences through normalization/import', () => {
    const settings = normalizeSettings({ deskView: false, showDeskLabels: true })
    expect(settings.deskView).toBe(false)
    expect(settings.showDeskLabels).toBe(true)
  })
})
