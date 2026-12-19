import { createContext, useContext } from 'react'
import type { User } from './types'

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'anonymous'; user: null }
  | { status: 'authenticated'; user: User }

export interface AuthContextValue {
  state: AuthState
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  /** Replace the signed-in user, for example after changing the avatar. */
  setUser: (user: User) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}

/** The signed-in user. Only call this below <RequireAuth>. */
export function useUser(): User {
  const { state } = useAuth()
  if (state.status !== 'authenticated') {
    throw new Error('useUser needs a signed-in user')
  }
  return state.user
}
