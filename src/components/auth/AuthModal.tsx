import { useState, type FormEvent } from 'react'
import { X, GoogleLogo, EnvelopeSimple, LockKey, Eye, EyeSlash } from '@phosphor-icons/react'
import { useAuth } from '../../hooks/useAuth'

interface AuthModalProps {
  open: boolean
  onClose: () => void
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { configured, signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (!email.trim() || password.length < 6) {
      setError('Please enter a valid email and a password of at least 6 characters.')
      return
    }

    setSubmitting(true)
    const res =
      mode === 'signin'
        ? await signInWithEmail(email.trim(), password)
        : await signUpWithEmail(email.trim(), password)
    setSubmitting(false)

    if (res.error) {
      setError(res.error)
      return
    }

    if (mode === 'signup') {
      setInfo('Account created! Check your email for a confirmation link.')
    } else {
      onClose()
    }
  }

  const handleGoogle = async () => {
    setError(null)
    setInfo(null)
    setSubmitting(true)
    const res = await signInWithGoogle()
    setSubmitting(false)
    if (res.error) {
      setError(res.error)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="paper w-full max-w-md rounded-2xl border border-hairline p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="auth-modal-title" className="text-lg font-semibold text-ink">
            {mode === 'signin' ? 'Sign in to Tarteeb' : 'Create your account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={20} />
          </button>
        </div>

        {!configured && (
          <div className="mb-4 rounded-xl border border-hairline bg-surface-2 p-3 text-sm text-ink-muted">
            Firebase is not configured yet. Add <code className="font-mono text-xs">VITE_FIREBASE_API_KEY</code>,{' '}
            <code className="font-mono text-xs">VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
            <code className="font-mono text-xs">VITE_FIREBASE_PROJECT_ID</code>, and{' '}
            <code className="font-mono text-xs">VITE_FIREBASE_APP_ID</code> to your <code className="font-mono text-xs">.env</code> file to enable login.
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
            {error}
          </div>
        )}

        {info && (
          <div role="status" className="mb-4 rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-ink">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-ink-muted">
              Email
            </label>
            <div className="relative">
              <EnvelopeSimple size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[44px] w-full rounded-xl border border-hairline bg-surface-2 pl-10 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-ink-muted">
              Password
            </label>
            <div className="relative">
              <LockKey size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-xl border border-hairline bg-surface-2 pl-10 pr-11 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:text-ink"
              >
                {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {mode === 'signin' && (
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    setError(null)
                    setInfo(null)
                    if (!email.trim()) {
                      setError('Enter your email above first to reset your password.')
                      return
                    }
                    const res = await resetPassword(email.trim())
                    if (res.error) setError(res.error)
                    else setInfo('Password reset email sent! Check your inbox.')
                  }}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="min-h-[44px] w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-hairline" />
          <span className="text-xs text-ink-muted">or</span>
          <div className="h-px flex-1 bg-hairline" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting || !configured}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-2 px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-surface-3 disabled:opacity-50"
        >
          <GoogleLogo size={18} weight="bold" />
          Continue with Google
        </button>

        <div className="mt-4 flex flex-col items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin')
              setError(null)
              setInfo(null)
            }}
            className="min-h-[36px] text-accent hover:underline"
          >
            {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] text-xs text-ink-muted hover:text-ink"
          >
            Continue without account (Local-only)
          </button>
        </div>
      </div>
    </div>
  )
}
