import { isDemoMode, storageKey } from '../../lib/demo'

export const SHARE_MAX_LENGTH = 5000
export const PENDING_SHARE_KEY = storageKey('tarteeb.pendingShare.v1')
export const SHARE_GUARD_KEY = storageKey('tarteeb.shareGuard.v1')
export const SHARE_GUARD_MS = 10_000

export interface ShareInput {
  title?: string | null
  text?: string | null
  url?: string | null
}

/**
 * Builds exactly one brain-dump line from a Web Share Target payload.
 * `text` is the base, a different `title` is prepended, and the URL is
 * appended on its own line only if it is not already present. The result is
 * trimmed and capped so a huge share cannot flood the database.
 */
export function buildShareText(input: ShareInput): string | null {
  const text = (input.text ?? '').trim()
  const title = (input.title ?? '').trim()
  const url = (input.url ?? '').trim()

  let combined = text
  if (title && title !== text) {
    combined = combined ? `${title}\n${combined}` : title
  }
  if (url && !combined.includes(url)) {
    combined = combined ? `${combined}\n${url}` : url
  }
  const trimmed = combined.trim()
  if (!trimmed) return null
  return trimmed.slice(0, SHARE_MAX_LENGTH)
}

export function buildShareTextFromParams(params: URLSearchParams): string | null {
  return buildShareText({
    title: params.get('title'),
    text: params.get('text'),
    url: params.get('url')
  })
}

export interface PendingShare {
  /** null means the share was empty; the UI only shows a gentle note. */
  text: string | null
  at: number
}

/** True when the current URL is the PWA share-target action. */
export function isShareTargetPath(pathname: string): boolean {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return normalized === '/share' || normalized.endsWith('/share')
}

/**
 * Captures the share payload before React renders, cleans the URL back to the
 * app root and leaves a one-shot marker for the app to consume. Runs in
 * `main.tsx`, so a shared link opens straight to Home.
 */
export function captureShareTarget(win: Window): boolean {
  // The share target is ignored in demo mode: clean the URL, store nothing.
  if (isDemoMode()) {
    if (isShareTargetPath(win.location.pathname)) win.history.replaceState(null, '', '/#/')
    return false
  }
  if (!isShareTargetPath(win.location.pathname)) return false
  const text = buildShareTextFromParams(new URLSearchParams(win.location.search))
  const payload: PendingShare = { text, at: Date.now() }
  try {
    win.sessionStorage.setItem(PENDING_SHARE_KEY, JSON.stringify(payload))
  } catch {
    // private mode or blocked storage: the URL is still cleaned below
  }
  win.history.replaceState(null, '', '/#/')
  return true
}

export function consumePendingShare(storage: Pick<Storage, 'getItem' | 'removeItem'>): PendingShare | null {
  let raw: string | null
  try {
    raw = storage.getItem(PENDING_SHARE_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    storage.removeItem(PENDING_SHARE_KEY)
  } catch {
    // ignore
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PendingShare>
    if (parsed && (parsed.text === null || typeof parsed.text === 'string')) {
      return { text: parsed.text, at: typeof parsed.at === 'number' ? parsed.at : Date.now() }
    }
  } catch {
    // broken marker: treat as empty
  }
  return null
}

/**
 * Blocks the same shared text from being added twice within ten seconds,
 * covering reloads and a user sharing the same thing again too quickly.
 */
export function shouldSkipDuplicate(
  text: string,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  now: number = Date.now()
): boolean {
  try {
    const raw = storage.getItem(SHARE_GUARD_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { text?: string; at?: number }
      if (parsed.text === text && typeof parsed.at === 'number' && now - parsed.at < SHARE_GUARD_MS) {
        return true
      }
    }
    storage.setItem(SHARE_GUARD_KEY, JSON.stringify({ text, at: now }))
  } catch {
    // storage unavailable: still allow the add
  }
  return false
}
