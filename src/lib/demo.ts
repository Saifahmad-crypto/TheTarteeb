/**
 * Demo mode: a fully isolated sample-data mode.
 *
 * Design rule: everything that touches storage goes through here so the
 * demo can never read or write the real app's data:
 * - The Dexie database name is chosen once at startup (demo.ts is imported
 *   by db.ts before any data access) and there is exactly one exported
 *   `db` instance per page load.
 * - Every localStorage/sessionStorage key and BroadcastChannel name is
 *   prefixed with `demo:` via `storageKey()` while demo is active.
 * - The flag lives in sessionStorage, so closing the tab ends the demo.
 *   Entering/exiting/resetting always reloads the page; mode never
 *   switches live.
 */

export const REAL_DB_NAME = 'tarteeb'
export const DEMO_DB_NAME = 'tarteeb-demo'

/** sessionStorage flag that marks this tab as demo. */
export const DEMO_FLAG_KEY = 'tarteeb.demo'
/** sessionStorage copy of language/theme taken (read-only) from real settings at entry. */
export const DEMO_COPY_KEY = 'tarteeb.demoCopy'

const DEMO_PREFIX = 'demo:'

let resolved: boolean | null = null

function readFlag(): boolean {
  try {
    return window.sessionStorage.getItem(DEMO_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

function writeFlag(): void {
  try {
    window.sessionStorage.setItem(DEMO_FLAG_KEY, '1')
  } catch {
    // Storage blocked: demo simply will not stick for this tab.
  }
}

/**
 * Decide demo mode once. A `?demo=1` deep link sets the session flag and
 * is stripped with replaceState (hash route preserved) so refreshes and
 * shares of the URL stay clean. Must run before any data access: db.ts
 * imports this module first and calls resolveDemoMode() at construction.
 */
export function resolveDemoMode(): boolean {
  if (resolved != null) return resolved
  let demo: boolean
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('demo') === '1') {
      demo = true
      writeFlag()
      params.delete('demo')
      const query = params.toString()
      const clean = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
      window.history.replaceState(window.history.state, '', clean)
    } else {
      demo = readFlag()
    }
  } catch {
    demo = false
  }
  resolved = demo
  return resolved
}

/** True when this page load is demo mode. Safe to call anywhere after boot. */
export function isDemoMode(): boolean {
  return resolved ?? resolveDemoMode()
}

/** Prefix a storage key for the current mode. Real keys stay unchanged outside demo. */
export function storageKey(key: string): string {
  return isDemoMode() ? `${DEMO_PREFIX}${key}` : key
}

/** The one database name this page load is allowed to open. */
export function databaseName(): string {
  return isDemoMode() ? DEMO_DB_NAME : REAL_DB_NAME
}

export interface DemoSettingsCopy {
  language?: 'en' | 'hinglish'
  theme?: 'light' | 'dark' | 'system'
  accentColor?: 'crimson' | 'blue' | 'green' | 'violet' | 'amber'
  fontSize?: 'normal' | 'large' | 'xlarge'
}

/**
 * Copy language/theme (read-only from real settings) before entering demo,
 * then flag + reload. Called only from real mode, before any switch.
 */
export function startDemo(copy: DemoSettingsCopy): void {
  try {
    window.sessionStorage.setItem(DEMO_COPY_KEY, JSON.stringify(copy))
    writeFlag()
  } catch {
    // best-effort: demo falls back to browser language/system theme
  }
  window.location.reload()
}

/** The language/theme copied at entry, if any (demo mode only). */
export function readDemoSettingsCopy(): DemoSettingsCopy | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_COPY_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DemoSettingsCopy
    return {
      language: parsed.language === 'hinglish' || parsed.language === 'en' ? parsed.language : undefined,
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : undefined,
      accentColor:
        parsed.accentColor === 'blue' ||
        parsed.accentColor === 'green' ||
        parsed.accentColor === 'violet' ||
        parsed.accentColor === 'amber'
          ? parsed.accentColor
          : undefined,
      fontSize:
        parsed.fontSize === 'large' || parsed.fontSize === 'xlarge' ? parsed.fontSize : undefined
    }
  } catch {
    return null
  }
}

/** Browser-language fallback when no real settings copy exists. */
export function browserLanguage(): 'en' | 'hinglish' {
  try {
    return window.navigator.language?.toLowerCase().startsWith('hi') ? 'hinglish' : 'en'
  } catch {
    return 'en'
  }
}

/** Remove every `demo:`-prefixed key this tab wrote. Real keys are never touched. */
function clearDemoKeys(store: Storage): void {
  const doomed: string[] = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (key?.startsWith(DEMO_PREFIX)) doomed.push(key)
  }
  for (const key of doomed) store.removeItem(key)
}

/** Exit demo: drop the flag, copied settings and demo-prefixed keys, then reload into the real app. */
export function exitDemo(): void {
  try {
    window.sessionStorage.removeItem(DEMO_FLAG_KEY)
    window.sessionStorage.removeItem(DEMO_COPY_KEY)
    clearDemoKeys(window.localStorage)
    clearDemoKeys(window.sessionStorage)
  } catch {
    // ignore
  }
  window.location.reload()
}
