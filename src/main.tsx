import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AuthProvider } from './hooks/useAuth'
import { initAnalytics } from './lib/analytics'
import { captureShareTarget } from './features/share/share'
import { startLastModifiedTracker } from './db/lastModified'
import './index.css'

initAnalytics()
startLastModifiedTracker()

// PWA share target arrives at /share?title=…&text=…&url=…. Capture it before
// React renders, then replace the URL with the hash router's root.
captureShareTarget(window)

// Audit-only helpers. `import.meta.env.DEV` and `MODE === 'audit'` are replaced
// with constants at build time, so a normal production build tree-shakes this
// block (and the seed chunk) away. `npm run perf` builds with `--mode audit`.
if (import.meta.env.DEV || import.meta.env.MODE === 'audit') {
  ;(window as unknown as { __tarteebSeed?: () => Promise<unknown> }).__tarteebSeed = () =>
    import('./dev/seedBigData').then((module) => module.seedBigData())
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>
)
