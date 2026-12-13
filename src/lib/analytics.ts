export function analyticsEnabled(): boolean {
  const token = import.meta.env.VITE_CLOUDFLARE_ANALYTICS_TOKEN
  return Boolean(import.meta.env.PROD && typeof token === 'string' && token.trim())
}

export function initAnalytics(): void {
  if (!analyticsEnabled()) return
  const token = (import.meta.env.VITE_CLOUDFLARE_ANALYTICS_TOKEN as string).trim()
  if (document.querySelector('script[data-tarteeb-analytics]')) return

  const script = document.createElement('script')
  script.defer = true
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  script.setAttribute('data-cf-beacon', JSON.stringify({ token: token.trim() }))
  script.setAttribute('data-tarteeb-analytics', 'true')
  document.head.appendChild(script)
}
