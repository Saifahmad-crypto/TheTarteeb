export function initAnalytics(): void {
  const token = import.meta.env.VITE_CLOUDFLARE_ANALYTICS_TOKEN
  if (!import.meta.env.PROD || typeof token !== 'string' || !token.trim()) return
  if (document.querySelector('script[data-tarteeb-analytics]')) return

  const script = document.createElement('script')
  script.defer = true
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  script.setAttribute('data-cf-beacon', JSON.stringify({ token: token.trim() }))
  script.setAttribute('data-tarteeb-analytics', 'true')
  document.head.appendChild(script)
}
