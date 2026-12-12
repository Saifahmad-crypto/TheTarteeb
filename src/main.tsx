import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initAnalytics } from './lib/analytics'
import { captureShareTarget } from './features/share/share'
import { startLastModifiedTracker } from './db/lastModified'
import './index.css'

initAnalytics()
startLastModifiedTracker()

// PWA share target arrives at /share?title=…&text=…&url=…. Capture it before
// React renders, then replace the URL with the hash router's root.
captureShareTarget(window)

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
