import { screen, waitFor, within } from '@testing-library/react'
import { emptyStats, makeAnalysis, makeJob, makeResume, makeUser } from '../../test/factories'
import { fail, mockApi, ok, type Call, type Handler } from '../../test/mockApi'
import { renderApp } from '../../test/render'

const listOf = (jobs: ReturnType<typeof makeJob>[], total = jobs.length) => ok({ jobs, totalItems: total })

const open = (routes: Record<string, Handler> = {}) => {
  const api = mockApi({
    'GET /v1/users/me': ok(makeUser()),
    'GET /v1/jobs': listOf([makeJob()]),
    'GET /v1/stats': ok(emptyStats),
    ...routes,
  })
  return { api, ...renderApp({ route: '/app/jobs', signedIn: true }) }
}

const row = (title: string) => screen.getByText(title).closest('tr')!

describe('Jobs', () => {
  it('lists saved jobs, linking to the posting', async () => {
    const { api } = open()

    const link = await screen.findByRole('link', { name: 'Frontend Developer' })
    expect(link).toHaveAttribute('href', 'https://acme.example.com/jobs/1')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(screen.getByText('Acme · Sydney')).toBeInTheDocument()
    expect(screen.getByText('1–1 of 1 job')).toBeInTheDocument()
    expect(api.to('GET /v1/jobs')[0].query).toEqual({ page: '1', limit: '5' })
  })

  it('shows an empty state', async () => {
    open({ 'GET /v1/jobs': listOf([]) })
    expect(await screen.findByText('No jobs yet')).toBeInTheDocument()
  })

  it('searches after typing stops, and goes back to the first page', async () => {
    const { api, user } = open()
    await screen.findByText('Acme · Sydney')

    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), 'react')
    await waitFor(() => expect(api.to('GET /v1/jobs').at(-1)!.query).toMatchObject({ keyword: 'react', page: '1' }))
  })

  it('moves between pages', async () => {
    const { api, user } = open({
      'GET /v1/jobs': (call: Call) =>
        call.query.page === '2' ? listOf([makeJob({ _id: 'j6', title: 'Sixth job' })], 6) : listOf([makeJob()], 6),
    })
    await screen.findByText('1–5 of 6 jobs')

    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Sixth job')).toBeInTheDocument()
    expect(screen.getByText('6–6 of 6 jobs')).toBeInTheDocument()
    expect(api.to('GET /v1/jobs').at(-1)!.query.page).toBe('2')
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  describe('adding a job', () => {
    it('saves it and refreshes the list', async () => {
      const { api, user } = open({ 'POST /v1/jobs': ok(makeJob({ _id: 'j2' }), 201) })
      await screen.findByText('Acme · Sydney')
      const loads = api.to('GET /v1/jobs').length

      await user.click(screen.getByRole('button', { name: 'Add job' }))
      const dialog = screen.getByRole('dialog', { name: 'Add a job' })
      await user.type(within(dialog).getByLabelText('Job title'), 'Designer')
      await user.type(within(dialog).getByLabelText('Company'), 'Globex')
      await user.type(within(dialog).getByLabelText('Link to the posting'), 'https://globex.example.com')
      await user.click(within(dialog).getByRole('button', { name: 'Save job' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(api.to('POST /v1/jobs')[0].body).toEqual({
        title: 'Designer',
        company: 'Globex',
        location: '',
        url: 'https://globex.example.com',
        description: '',
      })
      await waitFor(() => expect(api.to('GET /v1/jobs').length).toBeGreaterThan(loads))
    })

    it('checks the form before sending anything', async () => {
      const { api, user } = open()
      await screen.findByText('Acme · Sydney')

      await user.click(screen.getByRole('button', { name: 'Add job' }))
      const dialog = screen.getByRole('dialog')
      await user.click(within(dialog).getByRole('button', { name: 'Save job' }))
      expect(within(dialog).getByText('Enter the job title.')).toBeInTheDocument()
      expect(within(dialog).getByText('Enter the company.')).toBeInTheDocument()

      await user.type(within(dialog).getByLabelText('Job title'), 'Designer')
      await user.type(within(dialog).getByLabelText('Company'), 'Globex')
      await user.type(within(dialog).getByLabelText('Link to the posting'), 'not a link')
      await user.click(within(dialog).getByRole('button', { name: 'Save job' }))
      expect(within(dialog).getByText(/must start with http/)).toBeInTheDocument()

      expect(api.to('POST /v1/jobs')).toHaveLength(0)
    })

    it('keeps the form open and shows the server message when saving fails', async () => {
      const { user } = open({ 'POST /v1/jobs': fail(400, 'Invalid URL') })
      await screen.findByText('Acme · Sydney')

      await user.click(screen.getByRole('button', { name: 'Add job' }))
      const dialog = screen.getByRole('dialog')
      await user.type(within(dialog).getByLabelText('Job title'), 'Designer')
      await user.type(within(dialog).getByLabelText('Company'), 'Globex')
      await user.click(within(dialog).getByRole('button', { name: 'Save job' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Invalid URL')
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  it('edits a job with the form filled in, and can clear the link', async () => {
    const { api, user } = open({ 'PATCH /v1/jobs/j1': ok(makeJob()) })
    await screen.findByText('Acme · Sydney')

    await user.click(within(row('Frontend Developer')).getByRole('button', { name: 'Edit' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit job' })
    expect(within(dialog).getByLabelText('Job title')).toHaveValue('Frontend Developer')
    expect(within(dialog).getByLabelText('Link to the posting')).toHaveValue('https://acme.example.com/jobs/1')

    await user.clear(within(dialog).getByLabelText('Job title'))
    await user.type(within(dialog).getByLabelText('Job title'), 'Senior Frontend Developer')
    await user.clear(within(dialog).getByLabelText('Link to the posting'))
    await user.click(within(dialog).getByRole('button', { name: 'Save job' }))

    await waitFor(() =>
      expect(api.to('PATCH /v1/jobs/j1')[0].body).toEqual({
        title: 'Senior Frontend Developer',
        company: 'Acme',
        location: 'Sydney',
        url: '',
        description: 'Build React apps',
      }),
    )
  })

  describe('deleting a job', () => {
    it('asks first, and does nothing if cancelled', async () => {
      const { api, user } = open()
      await screen.findByText('Acme · Sydney')

      await user.click(within(row('Frontend Developer')).getByRole('button', { name: 'Delete' }))
      expect(screen.getByRole('dialog', { name: 'Delete this job?' })).toHaveTextContent('Applications you already added')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(api.to('DELETE /v1/jobs/j1')).toHaveLength(0)
    })

    it('deletes once confirmed', async () => {
      const { api, user } = open({ 'DELETE /v1/jobs/j1': ok(null) })
      await screen.findByText('Acme · Sydney')

      await user.click(within(row('Frontend Developer')).getByRole('button', { name: 'Delete' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

      await waitFor(() => expect(api.to('DELETE /v1/jobs/j1')).toHaveLength(1))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })
  })

  it('adds a job to the applications when Track is pressed', async () => {
    const { api, user } = open({ 'POST /v1/applications': ok({ _id: 'a1' }, 201) })
    await screen.findByText('Acme · Sydney')

    await user.click(within(row('Frontend Developer')).getByRole('button', { name: 'Track' }))

    await waitFor(() =>
      expect(api.to('POST /v1/applications')[0].body).toEqual({ company: 'Acme', position: 'Frontend Developer', jobId: 'j1' }),
    )
  })

  describe('analysing a job', () => {
    const openDialog = async (routes: Record<string, Handler> = {}) => {
      const view = open(routes)
      await screen.findByText('Acme · Sydney')
      await view.user.click(within(row('Frontend Developer')).getByRole('button', { name: 'Analyse' }))
      return { ...view, dialog: screen.getByRole('dialog', { name: 'Analyse with AI' }) }
    }

    it('points to the Résumés page when there are none', async () => {
      const { dialog } = await openDialog({ 'GET /v1/resumes': ok([]) })

      expect(await within(dialog).findByText(/no résumés yet/i)).toBeInTheDocument()
      expect(within(dialog).getByRole('link', { name: 'Upload a PDF résumé' })).toHaveAttribute('href', '/app/resumes')
      expect(within(dialog).getByRole('button', { name: 'Start analysis' })).toBeDisabled()
    })

    it('will not start until the notice has been accepted', async () => {
      const { api, user, dialog } = await openDialog({ 'GET /v1/resumes': ok([makeResume()]) })

      expect(await within(dialog).findByLabelText('Résumé')).toHaveValue('r1')
      expect(within(dialog).getByText(/will be sent to an AI service/)).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Start analysis' }))

      expect(within(dialog).getByRole('alert')).toHaveTextContent(/please confirm/i)
      expect(api.to('POST /v1/analyses')).toHaveLength(0)
    })

    it('starts the analysis for the chosen résumé and opens it', async () => {
      const { api, user, dialog, location } = await openDialog({
        'GET /v1/resumes': ok([makeResume(), makeResume({ _id: 'r2', fileName: 'cv-v2.pdf' })]),
        'POST /v1/analyses': ok({ _id: 'an1' }, 202),
        'GET /v1/analyses/an1': ok(makeAnalysis({ status: 'pending', result: undefined })),
      })

      await user.selectOptions(await within(dialog).findByLabelText('Résumé'), 'r2')
      await user.click(within(dialog).getByLabelText('I understand and want to continue'))
      await user.click(within(dialog).getByRole('button', { name: 'Start analysis' }))

      await waitFor(() => expect(location()).toBe('/app/analyses/an1'))
      expect(api.to('POST /v1/analyses')[0].body).toEqual({ resumeId: 'r2', jobId: 'j1' })
      expect(await screen.findByText('Analysing your résumé…')).toBeInTheDocument()
    })

    it('remembers the notice was accepted', async () => {
      const first = await openDialog({
        'GET /v1/resumes': ok([makeResume()]),
        'POST /v1/analyses': ok({ _id: 'an1' }, 202),
        'GET /v1/analyses/an1': ok(makeAnalysis({ status: 'pending', result: undefined })),
      })
      await first.user.click(await within(first.dialog).findByLabelText('I understand and want to continue'))
      await first.user.click(within(first.dialog).getByRole('button', { name: 'Start analysis' }))
      await waitFor(() => expect(first.location()).toBe('/app/analyses/an1'))
      first.unmount()

      const second = await openDialog({ 'GET /v1/resumes': ok([makeResume()]) })
      expect(await within(second.dialog).findByLabelText('I understand and want to continue')).toBeChecked()
    })

    it("shows the server's reason when it cannot start", async () => {
      const { user, dialog, location } = await openDialog({
        'GET /v1/resumes': ok([makeResume()]),
        'POST /v1/analyses': fail(429, 'Daily limit of 20 analyses reached. Try again tomorrow.'),
      })

      await user.click(await within(dialog).findByLabelText('I understand and want to continue'))
      await user.click(within(dialog).getByRole('button', { name: 'Start analysis' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Daily limit of 20')
      expect(location()).toBe('/app/jobs')
    })
  })
})
