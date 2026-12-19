import { Navigate, Outlet, useLocation } from 'react-router'
import { PageSpinner } from '../components/ui/Spinner'
import { useAuth } from '../lib/auth-context'

/** Pages that need a signed-in user. */
export function RequireAuth() {
  const { state } = useAuth()
  const location = useLocation()

  if (state.status === 'loading') return <PageSpinner label="Signing you in" />
  if (state.status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** Pages for visitors only (login, sign up). Signed-in users go to the app. */
export function GuestOnly() {
  const { state } = useAuth()
  if (state.status === 'loading') return <PageSpinner />
  if (state.status === 'authenticated') return <Navigate to="/app" replace />
  return <Outlet />
}

/** Pages only an admin may see. */
export function RequireAdmin() {
  const { state } = useAuth()
  if (state.status === 'authenticated' && state.user.accountType !== 'admin') {
    return <Navigate to="/app" replace />
  }
  return <Outlet />
}
