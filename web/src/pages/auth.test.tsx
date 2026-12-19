import { screen, waitFor } from '@testing-library/react'
import { tokenStore } from '../lib/api'
import { emptyStats, makeUser } from '../test/factories'
import { fail, mockApi, ok } from '../test/mockApi'
import { renderApp } from '../test/render'

const signedInRoutes = {
  'GET /v1/users/me': ok(makeUser()),
  'GET /v1/stats': ok(emptyStats),
  'GET /v1/applications': ok({ applications: [], totalItems: 0 }),
  'GET /v1/analyses': ok({ analyses: [], totalItems: 0 }),
}

describe('Login', () => {
  it('signs in, stores the token and opens the app', async () => {
    const api = mockApi({
      'POST /v1/auth/login': ok({ user: makeUser(), accessToken: 'tok-123' }),
      ...signedInRoutes,
    })
    const { user, location } = renderApp({ route: '/login' })

    await user.type(screen.getByLabelText('Email'), 'pat@example.com')
    await user.type(screen.getByLabelText('Password'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(location()).toBe('/app'))
    expect(api.to('POST /v1/auth/login')[0].body).toEqual({ email: 'pat@example.com', password: 'secret123' })
    expect(tokenStore.get()).toBe('tok-123')
    expect(await screen.findByRole('heading', { name: /hello, pat/i })).toBeInTheDocument()
  })

  it('checks the fields before sending anything', async () => {
    const api = mockApi()
    const { user } = renderApp({ route: '/login' })

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(api.calls).toHaveLength(0)
  })

  it('shows the server message for a wrong password and keeps the person here', async () => {
    mockApi({ 'POST /v1/auth/login': fail(401, 'Invalid email or password. Please try again.') })
    const { user, location } = renderApp({ route: '/login' })

    await user.type(screen.getByLabelText('Email'), 'pat@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(location()).toBe('/login')
    expect(tokenStore.get()).toBeNull()
  })

  it('sends a signed-in person straight to the app', async () => {
    mockApi(signedInRoutes)
    const { location } = renderApp({ route: '/login', signedIn: true })
    await waitFor(() => expect(location()).toBe('/app'))
  })
})

describe('Register', () => {
  const fill = async (user: ReturnType<typeof renderApp>['user'], overrides: Record<string, string> = {}) => {
    const values = { 'Full name': 'Pat Tester', Email: 'pat@example.com', Password: 'secret123', 'Confirm password': 'secret123', ...overrides }
    for (const [label, value] of Object.entries(values)) {
      await user.type(screen.getByLabelText(label), value)
    }
  }

  it('creates the account and sends the person to sign in', async () => {
    const api = mockApi({ 'POST /v1/auth/register': ok({ user: makeUser() }) })
    const { user, location } = renderApp({ route: '/register' })

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(location()).toBe('/login'))
    expect(api.to('POST /v1/auth/register')[0].body).toEqual({ fullName: 'Pat Tester', email: 'pat@example.com', password: 'secret123' })
  })

  it('explains each problem and sends nothing', async () => {
    const api = mockApi()
    const { user } = renderApp({ route: '/register' })

    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('Enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()

    await fill(user, { 'Full name': ' ', Email: 'x@y.co', Password: 'abc12345', 'Confirm password': 'different1' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument()
    expect(api.calls).toHaveLength(0)
  })

  it('shows the server message, such as an email already in use', async () => {
    mockApi({ 'POST /v1/auth/register': fail(409, 'Email already registered') })
    const { user, location } = renderApp({ route: '/register' })

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email already registered')
    expect(location()).toBe('/register')
  })
})

describe('ForgotPassword', () => {
  it('walks through email, code and a new password', async () => {
    const api = mockApi({
      'POST /v1/auth/forgot-password': ok(null),
      'POST /v1/auth/verify-code': ok({ resetToken: 'reset-tok' }),
      'POST /v1/auth/reset-password': ok(null),
    })
    const { user, location } = renderApp({ route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'pat@example.com')
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    await user.type(await screen.findByLabelText('6-digit code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify code' }))

    await user.type(await screen.findByLabelText('New password'), 'newpass123')
    await user.type(screen.getByLabelText('Confirm new password'), 'newpass123')
    await user.click(screen.getByRole('button', { name: 'Reset password' }))

    await waitFor(() => expect(location()).toBe('/login'))
    expect(api.to('POST /v1/auth/verify-code')[0].body).toEqual({ email: 'pat@example.com', code: '123456' })
    expect(api.to('POST /v1/auth/reset-password')[0].body).toEqual({
      email: 'pat@example.com',
      resetToken: 'reset-tok',
      newPassword: 'newpass123',
    })
  })

  it('stays on the code step when the code is wrong', async () => {
    mockApi({ 'POST /v1/auth/forgot-password': ok(null), 'POST /v1/auth/verify-code': fail(400, 'Invalid or expired code') })
    const { user } = renderApp({ route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'pat@example.com')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('6-digit code'), '000000')
    await user.click(screen.getByRole('button', { name: 'Verify code' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid or expired code')
    expect(screen.getByLabelText('6-digit code')).toBeInTheDocument()
  })

  it('checks the email, the code format and the new password before asking the server', async () => {
    const api = mockApi({ 'POST /v1/auth/forgot-password': ok(null), 'POST /v1/auth/verify-code': ok({ resetToken: 't' }) })
    const { user } = renderApp({ route: '/forgot-password' })

    await user.click(screen.getByRole('button', { name: 'Send code' }))
    expect(screen.getByRole('alert')).toHaveTextContent('valid email')

    await user.type(screen.getByLabelText('Email'), 'pat@example.com')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('6-digit code'), '12')
    await user.click(screen.getByRole('button', { name: 'Verify code' }))
    expect(screen.getByRole('alert')).toHaveTextContent('6 digits')

    await user.clear(screen.getByLabelText('6-digit code'))
    await user.type(screen.getByLabelText('6-digit code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify code' }))
    await user.type(await screen.findByLabelText('New password'), 'short')
    await user.type(screen.getByLabelText('Confirm new password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(screen.getByRole('alert')).toHaveTextContent('at least 8')

    expect(api.to('POST /v1/auth/reset-password')).toHaveLength(0)
  })
})

describe('route guards', () => {
  it('sends a visitor from the app to the sign-in page', async () => {
    mockApi()
    const { location } = renderApp({ route: '/app/jobs' })
    await waitFor(() => expect(location()).toBe('/login'))
  })

  it('returns to the sign-in page when the stored token is rejected', async () => {
    mockApi({ 'GET /v1/users/me': fail(401, 'Invalid or expired token') })
    const { location } = renderApp({ route: '/app', signedIn: true })

    await waitFor(() => expect(location()).toBe('/login'))
    expect(tokenStore.get()).toBeNull()
  })

  it('keeps the token when the server is only unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    const { location } = renderApp({ route: '/app', signedIn: true })

    await waitFor(() => expect(location()).toBe('/login'))
    expect(tokenStore.get()).toBe('test-token')
  })

  it('keeps ordinary users out of the admin page', async () => {
    mockApi(signedInRoutes)
    const { location } = renderApp({ route: '/app/users', signedIn: true })
    await waitFor(() => expect(location()).toBe('/app'))
  })

  it('lets an admin see the users page and the menu link', async () => {
    mockApi({
      'GET /v1/users/me': ok(makeUser({ accountType: 'admin' })),
      'GET /v1/users': ok({ users: [makeUser({ accountType: 'admin' })], totalItems: 1 }),
    })
    renderApp({ route: '/app/users', signedIn: true })

    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument()
  })

  it('shows a not-found page for an unknown address', () => {
    mockApi()
    renderApp({ route: '/nowhere' })
    expect(screen.getByRole('heading', { name: /could not find that page/i })).toBeInTheDocument()
  })
})
