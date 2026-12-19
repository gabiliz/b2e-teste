import { createContext, use } from 'react'
import type { Session } from './session'

export interface AuthContextValue {
  session: Session | null
  /** True while the session is being checked on load. */
  loading: boolean
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.')
  return context
}
