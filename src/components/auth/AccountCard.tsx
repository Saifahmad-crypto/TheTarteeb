import { useState } from 'react'
import { SignIn, SignOut, UserCircle } from '@phosphor-icons/react'
import { useAuth } from '../../hooks/useAuth'
import { AuthModal } from './AuthModal'

export function AccountCard() {
  const { user, loading, signOut } = useAuth()
  const [modalOpen, setModalOpen] = useState(false)

  return (
    <>
      <div className="paper rounded-2xl border border-hairline px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <UserCircle size={28} className="shrink-0 text-accent" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {user ? 'Signed in' : 'Account'}
              </p>
              <p className="truncate text-xs text-ink-muted">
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
              onClick={() => signOut()}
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
      </div>

      <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}
