import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, ApiError, setUnauthorizedHandler, tokenStore } from './api'
import { AuthContext, type AuthState } from './auth-context'
import type { User } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>(
    tokenStore.get() ? { status: 'loading', user: null } : { status: 'anonymous', user: null },
  )

  const logout = useCallback(() => {
    tokenStore.clear()
    queryClient.clear()
    setState({ status: 'anonymous', user: null })
  }, [queryClient])

  // Restore the session on page load.
  useEffect(() => {
    if (!tokenStore.get()) {
      return
    }
    let cancelled = false
    api
      .get<User>('/v1/users/me')
      .then((user) => !cancelled && setState({ status: 'authenticated', user }))
      .catch((error: unknown) => {
        if (cancelled) return
        // Only a rejected token ends the session; a network blip should not.
        if (error instanceof ApiError && error.status === 401) {
          tokenStore.clear()
        }
        setState({ status: 'anonymous', user: null })
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Any signed-in request that comes back 401 signs the user out.
  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(undefined)
  }, [logout])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.post<{ user: User; accessToken: string }>('/v1/auth/login', { email, password })
    tokenStore.set(result.accessToken)
    setState({ status: 'authenticated', user: result.user })
  }, [])

  const setUser = useCallback((user: User) => setState({ status: 'authenticated', user }), [])

  const value = useMemo(() => ({ state, login, logout, setUser }), [state, login, logout, setUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
