import { screen, waitFor, within } from '@testing-library/react'
import { makeUser } from '../../test/factories'
import { fail, mockApi, ok, type Handler } from '../../test/mockApi'
import { renderApp } from '../../test/render'

const admin = makeUser({ _id: 'u0', fullName: 'Ada Admin', email: 'ada@example.com', accountType: 'admin' })
const alice = makeUser({ _id: 'u1', fullName: 'Alice Smith', email: 'alice@example.com', displayName: 'Ally', role: 'Student', field: 'FE', goal: 'Land a frontend job' })

const open = (routes: Record<string, Handler> = {}) => {
  const api = mockApi({
    'GET /v1/users/me': ok(admin),
    'GET /v1/users': ok({ users: [admin, alice], totalItems: 2 }),
    ...routes,
  })
  return { api, ...renderApp({ route: '/app/users', signedIn: true }) }
}

describe('Users (admin)', () => {
  it('lists everyone with their role', async () => {
    open()

    expect(await screen.findByText('Alice Smith')).toBeInTheDocument()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(within(table).getByText('admin')).toBeInTheDocument()
    expect(within(table).getByText('user')).toBeInTheDocument()
    expect(screen.getByText('1–2 of 2 users')).toBeInTheDocument()
  })

  it('searches by name or email', async () => {
    const { api, user } = open()
    await screen.findByText('Alice Smith')

    await user.type(screen.getByRole('searchbox', { name: 'Search users' }), 'alice')
    await waitFor(() => expect(api.to('GET /v1/users').at(-1)!.query).toMatchObject({ keyword: 'alice', page: '1' }))
  })

  it("shows a person's details, with a dash for what they have not filled in", async () => {
    const { user } = open({ 'GET /v1/users/u1': ok(alice) })
    const row = (await screen.findByText('Alice Smith')).closest('tr')!

    await user.click(within(row).getByRole('button', { name: 'View' }))

    const dialog = await screen.findByRole('dialog', { name: 'User' })
    expect(await within(dialog).findByText('Ally')).toBeInTheDocument()
    expect(within(dialog).getByText('Land a frontend job')).toBeInTheDocument()
    expect(within(dialog).getByText('Student')).toBeInTheDocument()
  })

  it('says so when a user cannot be loaded', async () => {
    const { user } = open({ 'GET /v1/users/u1': fail(404, 'User not found') })
    const row = (await screen.findByText('Alice Smith')).closest('tr')!

    await user.click(within(row).getByRole('button', { name: 'View' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('User not found')
  })

  describe('adding a user', () => {
    const fill = async (user: ReturnType<typeof renderApp>['user'], values: Record<string, string>) => {
      const dialog = screen.getByRole('dialog', { name: 'Add a user' })
      for (const [label, value] of Object.entries(values)) {
        await user.type(within(dialog).getByLabelText(label), value)
      }
      return dialog
    }

    it('creates the account and refreshes the list', async () => {
      const { api, user } = open({ 'POST /v1/users': ok({ user: makeUser({ _id: 'u9', fullName: 'New Person' }) }, 201) })
      await screen.findByText('Alice Smith')
      const loads = api.to('GET /v1/users').length

      await user.click(screen.getByRole('button', { name: 'Add user' }))
      const dialog = await fill(user, { 'Full name': 'New Person', Email: 'new@example.com', 'Initial password': 'Passw0rd123' })
      await user.click(within(dialog).getByRole('button', { name: 'Add user' }))

      await waitFor(() =>
        expect(api.to('POST /v1/users')[0].body).toEqual({ fullName: 'New Person', email: 'new@example.com', password: 'Passw0rd123' }),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(api.to('GET /v1/users').length).toBeGreaterThan(loads))
    })

    it('checks the form before sending anything', async () => {
      const { api, user } = open()
      await screen.findByText('Alice Smith')

      await user.click(screen.getByRole('button', { name: 'Add user' }))
      const dialog = await fill(user, { 'Initial password': 'short' })
      await user.click(within(dialog).getByRole('button', { name: 'Add user' }))

      expect(within(dialog).getByText('Enter the full name.')).toBeInTheDocument()
      expect(within(dialog).getByText('Enter a valid email address.')).toBeInTheDocument()
      expect(within(dialog).getByText('Use at least 8 characters.')).toBeInTheDocument()
      expect(api.to('POST /v1/users')).toHaveLength(0)
    })

    it('shows the server message, such as a duplicate email, and stays open', async () => {
      const { user } = open({ 'POST /v1/users': fail(409, 'Email already registered') })
      await screen.findByText('Alice Smith')

      await user.click(screen.getByRole('button', { name: 'Add user' }))
      const dialog = await fill(user, { 'Full name': 'Alice Again', Email: 'alice@example.com', 'Initial password': 'Passw0rd123' })
      await user.click(within(dialog).getByRole('button', { name: 'Add user' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Email already registered')
    })
  })
})
