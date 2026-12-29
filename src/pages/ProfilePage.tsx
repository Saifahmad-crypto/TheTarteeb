import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { updateProfile } from 'firebase/auth'
import {
  Camera,
  CheckCircle,
  Database,
  Key,
  SignOut,
  Trash,
  UserCircle
} from '@phosphor-icons/react'
import { useAuth } from '../hooks/useAuth'
import { useSettings } from '../hooks/useSettings'
import { db } from '../db/db'
import { setLanguage } from '../i18n'
import { AuthModal } from '../components/auth/AuthModal'
import { CopyButton } from '../components/ui/CopyButton'
import { CountUp } from '../components/ui/CountUp'
import { HoldToConfirmButton } from '../components/ui/HoldToConfirmButton'
import { PrivacyCard } from '../components/PrivacyCard'
import { syncToCloud, restoreFromCloud } from '../lib/cloudSync'
import type { Page } from '../types'

interface ProfilePageProps {
  onNavigate: (page: Page) => void
}

const BIO_KEY = 'tarteeb.profile.bio'
const USERNAME_KEY = 'tarteeb.profile.username'

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, signOut, resetPassword } = useAuth()
  const { settings, updateSettings } = useSettings()

  const [authOpen, setAuthOpen] = useState(false)
  const [name, setName] = useState(() => user?.displayName || user?.email?.split('@')[0] || '')
  const [username, setUsername] = useState(() => localStorage.getItem(USERNAME_KEY) || '')
  const [bio, setBio] = useState(() => localStorage.getItem(BIO_KEY) || '')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const stats = useLiveQuery(async () => {
    const [items, sessions] = await Promise.all([db.items.toArray(), db.sessions.toArray()])
    const completed = items.filter((i) => i.done).length
    const pending = items.filter((i) => !i.done && i.kind !== 'project').length
    const projects = items.filter((i) => i.kind === 'project').length
    const habits = items.filter((i) => i.kind === 'habit').length
    const focusMinutes = Math.round(
      sessions.reduce((sum, s) => sum + ((s as { durationSeconds?: number }).durationSeconds ?? 0), 0) / 60
    )
    return { completed, pending, projects, habits, focusMinutes, sessionsCount: sessions.length }
  }, [])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setStatus(null)
    localStorage.setItem(USERNAME_KEY, username.trim())
    localStorage.setItem(BIO_KEY, bio.trim())
    if (user && name.trim()) {
      try {
        await updateProfile(user, { displayName: name.trim() })
      } catch {
        // Ignore if offline
      }
    }
    setSaving(false)
    setStatus('Profile saved.')
  }

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    const reader = new FileReader()
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        try {
          await updateProfile(user, { photoURL: reader.result })
          setStatus('Avatar updated.')
        } catch {
          setStatus('Could not update avatar.')
        }
      }
    }
    reader.readAsDataURL(file)
  }

  const handleWipeLocalData = async () => {
    await db.delete()
    localStorage.clear()
    window.location.reload()
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Guest'

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Overview */}
      <section className="paper rounded-2xl border border-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  className="h-16 w-16 rounded-full border border-line object-cover"
                />
              ) : (
                <UserCircle size={56} className="text-accent-text" />
              )}
              {user && (
                <label className="absolute -bottom-1 -right-1 grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink shadow-sm">
                  <Camera size={14} />
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                </label>
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">{displayName}</h2>
              <p className="text-xs text-muted">{user?.email || 'Local-only mode'}</p>
              {user?.metadata?.creationTime && (
                <p className="mt-0.5 text-[11px] text-muted">
                  Member since {new Date(user.metadata.creationTime).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <CopyButton text={user.uid} label="Copy UID" />
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-ink"
              >
                <SignOut size={14} />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="min-h-[40px] rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
            >
              Sign in
            </button>
          )}
        </div>
      </section>

      {/* 2. Real Activity & Statistics */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: 'Completed Tasks', value: stats?.completed ?? 0 },
          { label: 'Pending Tasks', value: stats?.pending ?? 0 },
          { label: 'Active Projects', value: stats?.projects ?? 0 },
          { label: 'Habits Tracked', value: stats?.habits ?? 0 },
          { label: 'Focus Sessions', value: stats?.sessionsCount ?? 0 },
          { label: 'Focus Minutes', value: stats?.focusMinutes ?? 0 }
        ].map((stat) => (
          <div key={stat.label} className="paper rounded-2xl border border-line p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{stat.label}</p>
            <CountUp value={stat.value} className="mt-1 block text-2xl font-bold text-ink" />
          </div>
        ))}
      </section>

      {/* 3. Personal Information */}
      <form onSubmit={handleSaveProfile} className="paper space-y-4 rounded-2xl border border-line p-5">
        <h3 className="text-sm font-bold text-ink">Personal Information</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="min-h-[42px] w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@username"
              className="min-h-[42px] w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A short note about your goals…"
            className="w-full rounded-xl border border-line bg-surface-2 p-3 text-sm text-ink"
          />
        </div>
        <div className="flex items-center justify-between">
          {status ? (
            <span className="flex items-center gap-1 text-xs font-medium text-accent-text">
              <CheckCircle size={14} weight="fill" /> {status}
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent"
          >
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* 4. Appearance & Language */}
      <section className="paper space-y-4 rounded-2xl border border-line p-5">
        <h3 className="text-sm font-bold text-ink">Appearance &amp; Language</h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-ink">Theme</span>
          <div className="inline-flex rounded-full border border-line bg-surface-2 p-1">
            {(['light', 'dark', 'system'] as const).map((tMode) => (
              <button
                key={tMode}
                type="button"
                onClick={() => void updateSettings({ theme: tMode })}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  settings.theme === tMode ? 'bg-accent text-on-accent' : 'text-muted'
                }`}
              >
                {tMode}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-ink">Language</span>
          <div className="inline-flex rounded-full border border-line bg-surface-2 p-1">
            {(['en', 'hinglish'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  void setLanguage(lang)
                  void updateSettings({ language: lang })
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  settings.language === lang ? 'bg-accent text-on-accent' : 'text-muted'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Account & Security */}
      {user && (
        <section className="paper space-y-3 rounded-2xl border border-line p-5">
          <h3 className="text-sm font-bold text-ink">Account &amp; Security</h3>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted">
              Providers: {user.providerData.map((p) => p.providerId).join(', ') || 'password'}
            </span>
            {user.email && (
              <button
                type="button"
                onClick={async () => {
                  const res = await resetPassword(user.email!)
                  setStatus(res.error ?? 'Password reset email sent.')
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink"
              >
                <Key size={14} />
                Send Password Reset
              </button>
            )}
          </div>
        </section>
      )}

      {/* 6. Data Management & Privacy */}
      <PrivacyCard />
      <section className="paper flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface-2 px-4 py-2 text-xs font-semibold text-ink"
          >
            <Database size={16} />
            Export / Backup Data
          </button>
          {user && (
            <>
              <button
                type="button"
                onClick={async () => {
                  const res = await syncToCloud(user.uid)
                  setStatus(res.message)
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
              >
                Sync to Cloud
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await restoreFromCloud(user.uid)
                  setStatus(res.message)
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface-2 px-4 py-2 text-xs font-semibold text-ink"
              >
                Restore from Cloud
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Trash size={16} className="text-danger" />
          <HoldToConfirmButton
            label="Hold to Wipe Local Data"
            holdingLabel="Keep holding…"
            onConfirm={() => void handleWipeLocalData()}
          />
        </div>
      </section>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  )
}
