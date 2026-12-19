import { screen } from '@testing-library/react'
import { emptyStats, makeUser } from './factories'
import { mockApi, ok } from './mockApi'
import { renderApp } from './render'

describe('test harness', () => {
  it('renders the landing page for a visitor', () => {
    mockApi()
    renderApp()
    expect(screen.getByRole('heading', { level: 1, name: /how your résumé fits each job/i })).toBeInTheDocument()
  })

  it('signs a returning user straight into the app', async () => {
    mockApi({
      'GET /v1/users/me': ok(makeUser()),
      'GET /v1/stats': ok(emptyStats),
      'GET /v1/applications': ok({ applications: [], totalItems: 0 }),
      'GET /v1/analyses': ok({ analyses: [], totalItems: 0 }),
    })
    renderApp({ route: '/app', signedIn: true })
    expect(await screen.findByRole('heading', { name: /hello, pat/i })).toBeInTheDocument()
  })
})
