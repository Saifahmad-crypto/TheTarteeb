import { afterEach, describe, expect, it } from 'vitest'
import pkg from '../../package.json'
import { appVersion, versionLabel } from './version'

describe('app version', () => {
  afterEach(() => {
    delete (globalThis as { __APP_VERSION__?: string }).__APP_VERSION__
  })

  it('footer label equals the package.json version', () => {
    const version = pkg.version
    ;(globalThis as { __APP_VERSION__?: string }).__APP_VERSION__ = version
    expect(appVersion()).toBe(version)
    expect(versionLabel()).toBe(`v${version}`)
  })

  it('falls back to 0.0.0 when the build define is absent', () => {
    expect(appVersion()).toBe('0.0.0')
    expect(versionLabel()).toBe('v0.0.0')
  })
})
