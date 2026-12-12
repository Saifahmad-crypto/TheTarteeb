/**
 * Palette for the locally-rendered weekly share card PNG.
 *
 * Canvas drawing cannot use CSS tokens, so this is data-only colour values
 * (like the subject default colours). It is intentionally excluded from the
 * hard-coded-colour scan. The card is drawn on a canvas, never as DOM.
 */
export const SHARE_CARD_PALETTE = {
  light: {
    background: '#ffffff',
    brand: '#d62839',
    heading: '#333333',
    body: '#333333',
    positive: '#22c55e',
    negative: '#ef4444',
    footer: '#666666'
  },
  dark: {
    background: '#0a0a0a',
    brand: '#ff4d57',
    heading: '#e6e6e6',
    body: '#e6e6e6',
    positive: '#4ade80',
    negative: '#f87171',
    footer: '#666666'
  }
} as const
