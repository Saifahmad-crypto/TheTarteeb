import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, firestore, googleProvider, isFirebaseConfigured } from '../lib/firebase'

interface AuthResult {
  error: string | null
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  configured: boolean
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>
  signUpWithEmail: (email: string, password: string) => Promise<AuthResult>
  signInWithGoogle: () => Promise<AuthResult>
  resetPassword: (email: string) => Promise<AuthResult>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isFirebaseConfigured()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(configured)

  useEffect(() => {
    if (!auth) {
      setLoading(false)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setLoading(false)
      if (nextUser && firestore) {
        void setDoc(
          doc(firestore, 'profiles', nextUser.uid),
          {
            uid: nextUser.uid,
            displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'User',
            email: nextUser.email || '',
            photoURL: nextUser.photoURL || ''
          },
          { merge: true }
        ).catch(() => undefined)
      }
    })

    return () => unsubscribe()
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!auth) return { error: 'Firebase is not configured.' }
    try {
      await signInWithEmailAndPassword(auth, email, password)
      return { error: null }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Sign in failed.' }
    }
  }, [])

  const signUpWithEmail = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!auth) return { error: 'Firebase is not configured.' }
    try {
      await createUserWithEmailAndPassword(auth, email, password)
      return { error: null }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Sign up failed.' }
    }
  }, [])

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    if (!auth) return { error: 'Firebase is not configured.' }
    try {
      await signInWithPopup(auth, googleProvider)
      return { error: null }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Google sign in failed.' }
    }
  }, [])

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!auth) return { error: 'Firebase is not configured.' }
    try {
      await sendPasswordResetEmail(auth, email)
      return { error: null }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Could not send reset email.' }
    }
  }, [])

  const signOut = useCallback(async () => {
    if (!auth) return
    await firebaseSignOut(auth)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        configured,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        resetPassword,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
