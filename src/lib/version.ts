/**
 * Build-time app version. Vite injects `__APP_VERSION__` from package.json
 * (see vite.config.ts `define`); the typeof guard keeps dev/test fallbacks
 * safe when the define is absent.
 */
declare const __APP_VERSION__: string | undefined

export function appVersion(): string {
  return typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'
}

export function versionLabel(): string {
  return `v${appVersion()}`
}
