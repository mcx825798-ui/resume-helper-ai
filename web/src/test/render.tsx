import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { App } from '../app/App'
import { AuthProvider } from '../lib/AuthProvider'
import { tokenStore } from '../lib/api'
import { fail, ok } from './mockApi'

/** Shows where the router is, so tests can assert on navigation. */
function Where() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

interface Options {
  route?: string
  /** Pretend a token is already stored, as after a previous sign-in. */
  signedIn?: boolean
}

/**
 * Render the whole app at a route. Set up `mockApi` first. For a signed-in
 * test, also give it a 'GET /v1/users/me' answer.
 */
export function renderApp({ route = '/', signedIn = false }: Options = {}) {
  if (signedIn) {
    tokenStore.set('test-token')
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const events = userEvent.setup()

  const view = render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>
          <App />
          <Where />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )

  return { ...view, user: events, client, location: () => view.getByTestId('location').textContent }
}

export { ok, fail }
