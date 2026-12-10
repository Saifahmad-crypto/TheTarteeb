import { useCallback, useEffect, useState } from 'react'
import type { Page } from './types'
import { isPage } from './lib/routes'
import { ensureFirstUse } from './db/actions'
import { requestPersistence } from './lib/storage'
import { TimerProvider } from './hooks/useTimer'
import { Header } from './components/layout/Header'
import { BottomNav } from './components/layout/BottomNav'
import { MoreSheet } from './components/layout/MoreSheet'
import { ReminderToaster } from './features/reminders/ReminderToaster'
import { NamazPauseBanner } from './features/namaz/NamazPauseBanner'
import { HomePage } from './pages/HomePage'
import { FocusPage } from './pages/FocusPage'
import { WeekPage } from './pages/WeekPage'
import { LaterPage } from './pages/LaterPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { LearningPage } from './pages/LearningPage'
import { DonePage } from './pages/DonePage'
import { SettingsPage } from './pages/SettingsPage'
import { NamazPage } from './features/namaz/NamazPage'
import { AccountsPage } from './features/accounts/AccountsPage'

interface AppRoute {
  page: Page
  category: string | null
}

function readRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '')
  const [path, query = ''] = hash.split('?')
  const category = new URLSearchParams(query).get('c')
  return { page: isPage(path) ? path : 'home', category }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readRoute)
  const [moreOpen, setMoreOpen] = useState(false)
  const page = route.page

  const navigate = useCallback((next: Page, options?: { category?: string }) => {
    const query = options?.category ? `?c=${encodeURIComponent(options.category)}` : ''
    window.location.hash = next === 'home' ? '/' : `/${next}${query}`
    setRoute({ page: next, category: options?.category ?? null })
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    void requestPersistence()
    void ensureFirstUse()
  }, [])

  return (
    <TimerProvider>
      <div className="min-h-dvh">
        <Header page={page} onMore={() => setMoreOpen(true)} />
        <NamazPauseBanner />
        <main
          key={page}
          className={`mx-auto w-full max-w-2xl animate-rise px-4 pb-28 pt-5 ${
            page === 'home' ? 'min-[900px]:max-w-[1060px]' : ''
          }`}
        >
          {page === 'home' && <HomePage onNavigate={navigate} />}
          {page === 'focus' && <FocusPage presetCategory={route.category} />}
          {page === 'week' && <WeekPage />}
          {page === 'later' && <LaterPage />}
          {page === 'projects' && <ProjectsPage />}
          {page === 'learning' && <LearningPage />}
          {page === 'done' && <DonePage onNavigate={navigate} />}
          {page === 'settings' && <SettingsPage />}
          {page === 'namaz' && <NamazPage onNavigate={navigate} />}
          {page === 'accounts' && <AccountsPage />}
        </main>
        <ReminderToaster />
        <BottomNav page={page} onNavigate={navigate} />
        <MoreSheet open={moreOpen} page={page} onClose={() => setMoreOpen(false)} onNavigate={navigate} />
      </div>
    </TimerProvider>
  )
}
