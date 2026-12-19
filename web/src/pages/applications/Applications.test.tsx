import { screen, waitFor, within } from '@testing-library/react'
import { emptyStats, makeApplication, makeUser } from '../../test/factories'
import { fail, mockApi, ok, type Handler } from '../../test/mockApi'
import { renderApp } from '../../test/render'

const listOf = (applications: ReturnType<typeof makeApplication>[], total = applications.length) =>
  ok({ applications, totalItems: total })

const open = (routes: Record<string, Handler> = {}) => {
  const api = mockApi({
    'GET /v1/users/me': ok(makeUser()),
    'GET /v1/applications': listOf([makeApplication()]),
    'GET /v1/stats': ok(emptyStats),
    ...routes,
  })
  return { api, ...renderApp({ route: '/app/applications', signedIn: true }) }
}

const row = () => screen.getByText('Frontend Developer').closest('tr')!

describe('Applications', () => {
  it('lists applications with a status badge, the date and the notes', async () => {
    open()

    expect(await screen.findByText('Frontend Developer')).toBeInTheDocument()
    expect(within(row()).getByText('Interviewing')).toBeInTheDocument()
    expect(within(row()).getByText('Phone screen on Friday')).toBeInTheDocument()
    expect(within(row()).getByText('Acme')).toBeInTheDocument()
    expect(screen.getByText('1–1 of 1 application')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    open({ 'GET /v1/applications': listOf([]) })
    expect(await screen.findByText('No applications found')).toBeInTheDocument()
  })

  it('filters by status, returning to the first page, and can clear the filter', async () => {
    const { api, user } = open()
    await screen.findByText('Frontend Developer')

    await user.selectOptions(screen.getByLabelText('Status'), 'offer')
    await waitFor(() => expect(api.to('GET /v1/applications').at(-1)!.query).toMatchObject({ status: 'offer', page: '1' }))

    await user.selectOptions(screen.getByLabelText('Status'), '')
    await waitFor(() => expect(api.to('GET /v1/applications').at(-1)!.query.status).toBeUndefined())
  })

  it('searches by keyword together with the status filter', async () => {
    const { api, user } = open()
    await screen.findByText('Frontend Developer')

    await user.selectOptions(screen.getByLabelText('Status'), 'offer')
    await user.type(screen.getByRole('searchbox', { name: 'Search applications' }), 'acme')

    await waitFor(() => expect(api.to('GET /v1/applications').at(-1)!.query).toMatchObject({ status: 'offer', keyword: 'acme' }))
  })

  describe('adding an application', () => {
    it('saves the chosen status, date and notes', async () => {
      const { api, user } = open({ 'POST /v1/applications': ok(makeApplication(), 201) })
      await screen.findByText('Frontend Developer')

      await user.click(screen.getByRole('button', { name: 'Add application' }))
      const dialog = screen.getByRole('dialog', { name: 'Add an application' })
      await user.type(within(dialog).getByLabelText('Company'), 'Globex')
      await user.type(within(dialog).getByLabelText('Position'), 'Designer')
      await user.selectOptions(within(dialog).getByLabelText('Status'), 'offer')
      await user.clear(within(dialog).getByLabelText('Applied on'))
      await user.type(within(dialog).getByLabelText('Applied on'), '2026-11-30')
      await user.type(within(dialog).getByLabelText('Notes'), 'Referred by Sam')
      await user.click(within(dialog).getByRole('button', { name: 'Save application' }))

      await waitFor(() =>
        expect(api.to('POST /v1/applications')[0].body).toEqual({
          company: 'Globex',
          position: 'Designer',
          status: 'offer',
          appliedAt: '2026-11-30',
          notes: 'Referred by Sam',
        }),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('checks the required fields first', async () => {
      const { api, user } = open()
      await screen.findByText('Frontend Developer')

      await user.click(screen.getByRole('button', { name: 'Add application' }))
      const dialog = screen.getByRole('dialog')
      await user.click(within(dialog).getByRole('button', { name: 'Save application' }))

      expect(within(dialog).getByText('Enter the company.')).toBeInTheDocument()
      expect(within(dialog).getByText('Enter the position.')).toBeInTheDocument()
      expect(api.to('POST /v1/applications')).toHaveLength(0)
    })

    it('shows the server message and stays open on failure', async () => {
      const { user } = open({ 'POST /v1/applications': fail(400, 'Invalid status') })
      await screen.findByText('Frontend Developer')

      await user.click(screen.getByRole('button', { name: 'Add application' }))
      const dialog = screen.getByRole('dialog')
      await user.type(within(dialog).getByLabelText('Company'), 'Globex')
      await user.type(within(dialog).getByLabelText('Position'), 'Designer')
      await user.click(within(dialog).getByRole('button', { name: 'Save application' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Invalid status')
    })
  })

  it('edits an application with the form filled in', async () => {
    const { api, user } = open({ 'PATCH /v1/applications/a1': ok(makeApplication()) })
    await screen.findByText('Frontend Developer')

    await user.click(within(row()).getByRole('button', { name: 'Edit' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit application' })
    expect(within(dialog).getByLabelText('Status')).toHaveValue('interviewing')
    expect(within(dialog).getByLabelText('Applied on')).toHaveValue('2026-12-01')

    await user.selectOptions(within(dialog).getByLabelText('Status'), 'offer')
    await user.click(within(dialog).getByRole('button', { name: 'Save application' }))

    await waitFor(() =>
      expect(api.to('PATCH /v1/applications/a1')[0].body).toEqual({
        company: 'Acme',
        position: 'Frontend Developer',
        status: 'offer',
        appliedAt: '2026-12-01',
        notes: 'Phone screen on Friday',
      }),
    )
  })

  it('asks before deleting, and deletes only once confirmed', async () => {
    const { api, user } = open({ 'DELETE /v1/applications/a1': ok(null) })
    await screen.findByText('Frontend Developer')

    await user.click(within(row()).getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.to('DELETE /v1/applications/a1')).toHaveLength(0)

    await user.click(within(row()).getByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.to('DELETE /v1/applications/a1')).toHaveLength(1))
  })
})
