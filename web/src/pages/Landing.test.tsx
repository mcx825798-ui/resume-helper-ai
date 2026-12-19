import { screen } from '@testing-library/react'
import { makeUser } from '../test/factories'
import { mockApi, ok } from '../test/mockApi'
import { renderApp } from '../test/render'

describe('Landing', () => {
  it('invites a visitor to create an account or sign in', () => {
    mockApi()
    renderApp()

    expect(screen.getAllByRole('link', { name: /create an account|get started/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Sign in' }).length).toBeGreaterThan(0)
    expect(screen.queryAllByRole('link', { name: 'Open the app' })).toHaveLength(0)
  })

  it('offers to open the app to someone already signed in', async () => {
    mockApi({ 'GET /v1/users/me': ok(makeUser()) })
    renderApp({ signedIn: true })

    expect((await screen.findAllByRole('link', { name: 'Open the app' })).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
  })

  it('explains what the product does, and makes no claims it cannot back up', () => {
    mockApi()
    renderApp()

    expect(screen.getByRole('heading', { name: 'How it works' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Honest by design' })).toBeInTheDocument()
    // The sample card is labelled as an example, not presented as real data.
    expect(screen.getByText('Example analysis')).toBeInTheDocument()
  })
})
