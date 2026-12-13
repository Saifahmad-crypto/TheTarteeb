import { afterEach, describe, expect, it, vi } from 'vitest'
import { askNotificationPermission, notificationPermission } from './permissions'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('notification permissions', () => {
  it('reports unsupported when the API is missing', () => {
    vi.stubGlobal('Notification', undefined)
    expect(notificationPermission()).toBe('unsupported')
  })

  it('reports the current browser state', () => {
    for (const state of ['default', 'granted', 'denied'] as const) {
      vi.stubGlobal('Notification', { permission: state })
      expect(notificationPermission()).toBe(state)
    }
  })

  it('never asks again after a decision', async () => {
    const requestPermission = vi.fn()
    vi.stubGlobal('Notification', { permission: 'denied', requestPermission })
    expect(await askNotificationPermission()).toBe('denied')
    expect(requestPermission).not.toHaveBeenCalled()
  })

  it('asks once while undecided and returns the new state', async () => {
    const permissions = { permission: 'default' }
    const requestPermission = vi.fn(async () => {
      permissions.permission = 'granted'
      return 'granted'
    })
    vi.stubGlobal('Notification', permissions)
    ;(globalThis.Notification as unknown as { requestPermission: typeof requestPermission }).requestPermission =
      requestPermission

    expect(await askNotificationPermission()).toBe('granted')
    expect(requestPermission).toHaveBeenCalledTimes(1)
  })

  it('stays calm when the browser rejects the request', async () => {
    const requestPermission = vi.fn(async () => {
      throw new Error('denied without a gesture')
    })
    vi.stubGlobal('Notification', { permission: 'default', requestPermission })
    expect(await askNotificationPermission()).toBe('default')
  })
})
