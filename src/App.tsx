import { useCallback, useEffect, useState } from 'react'
import type { Page } from './types'
import { ensureFirstUse } from './db/actions'
import { requestPersistence } from './lib/storage'
import { TimerProvider } from './hooks/useTimer'
import { Header } from './components/layout/Header'
import { BottomNav } from './components/layout/BottomNav'
import { HomePage } from './pages/HomePage'
import { FocusPage } from './pages/FocusPage'
import { WeekPage } from './pages/WeekPage'
import { LaterPage } from './pages/LaterPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { LearningPage } from './pages/LearningPage'
import { DonePage } from './pages/DonePage'
import { SettingsPage } from './pages/SettingsPage'

const PAGES: Page[] = ['home', 'focus', 'week', 'later', 'projects', 'learning', 'done', 'settings']

function readPage(): Page {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return (PAGES as string[]).includes(hash) ? (hash as Page) : 'home'
}

export default function App() {
  const [page, setPage] = useState<Page>(readPage)

  const navigate = useCallback((next: Page) => {
    window.location.hash = next === 'home' ? '/' : `/${next}`
    setPage(next)
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    const onHashChange = () => {
      setPage(readPage())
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
        <Header page={page} onSettings={() => navigate('settings')} />
        <main key={page} className="mx-auto w-full max-w-2xl animate-rise px-4 pb-28 pt-5">
          {page === 'home' && <HomePage onNavigate={navigate} />}
          {page === 'focus' && <FocusPage />}
          {page === 'week' && <WeekPage />}
          {page === 'later' && <LaterPage />}
          {page === 'projects' && <ProjectsPage />}
          {page === 'learning' && <LearningPage />}
          {page === 'done' && <DonePage onNavigate={navigate} />}
          {page === 'settings' && <SettingsPage />}
        </main>
        <BottomNav page={page} onNavigate={navigate} />
      </div>
    </TimerProvider>
  )
}
