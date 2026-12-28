import { useState } from 'react'
import { SignIn, SignOut, UserCircle } from '@phosphor-icons/react'
import { useAuth } from '../../hooks/useAuth'
import { AuthModal } from './AuthModal'
import { CopyButton } from '../ui/CopyButton'

export function AccountCard() {
  const { user, loading, signOut } = useAuth()
  const [modalOpen, setModalOpen] = useState(false)

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Guest'
  const initial = displayName.charAt(0).toUpperCase()

  return (
    <>
      <div className="paper rounded-2xl border border-hairline px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                className="h-11 w-11 shrink-0 rounded-full border border-line object-cover"
              />
            ) : user ? (
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-on-accent">
                {initial}
              </span>
            ) : (
              <UserCircle size={36} className="shrink-0 text-accent-text" />
            )}

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {user ? displayName : 'Profile & Account'}
              </p>
              <p className="truncate text-xs text-muted">
                {loading
                  ? 'Checking session…'
                  : user
                    ? user.email ?? 'Authenticated user'
                    : 'Sign in with Email or Google'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-ink hover:bg-surface-3"
            >
              <SignOut size={16} />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-medium text-on-accent hover:opacity-90"
            >
              <SignIn size={16} />
              Sign in
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <a
            href="#/profile"
            className="inline-flex min-h-[36px] items-center rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-accent-text hover:opacity-90"
          >
            Open Full Profile →
          </a>
          {user && <CopyButton text={user.uid} label="Copy ID" />}
        </div>
      </div>

      <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}
