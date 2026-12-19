import { screen, within } from '@testing-library/react'
import { emptyStats, makeAnalysis, makeApplication, makeUser } from '../test/factories'
import { fail, mockApi, ok } from '../test/mockApi'
import { renderApp } from '../test/render'

const stats = (overrides = {}) => ({
  ...emptyStats,
  ...overrides,
})

const open = (routes: Record<string, ReturnType<typeof ok>>) => {
  mockApi({
    'GET /v1/users/me': ok(makeUser({ fullName: 'Pat Tester' })),
    'GET /v1/applications': ok({ applications: [], totalItems: 0 }),
    'GET /v1/analyses': ok({ analyses: [], totalItems: 0 }),
    ...routes,
  })
  return renderApp({ route: '/app', signedIn: true })
}

describe('Dashboard', () => {
  it('greets the person by first name and shows their numbers', async () => {
    open({
      'GET /v1/stats': ok(
        stats({
          jobs: 7,
          resumes: 2,
          applications: { total: 5, byStatus: { applied: 2, interviewing: 3, offer: 0, rejected: 0, withdrawn: 0 } },
          analyses: { total: 4, averageScore: 81 },
        }),
      ),
    })

    expect(await screen.findByRole('heading', { name: 'Hello, Pat' })).toBeInTheDocument()
    // "Applications" is also in the sidebar, so look inside the stat list.
    const stat = within(screen.getByRole('main')).getAllByRole('list')[0]
    const card = (label: string) => within(stat).getByText(label).closest('a')!
    expect(within(card('Saved jobs')).getByText('7')).toBeInTheDocument()
    expect(within(card('Applications')).getByText('5')).toBeInTheDocument()
    expect(within(card('Interviewing')).getByText('3')).toBeInTheDocument()
    expect(within(card('Average match')).getByText('81')).toBeInTheDocument()
  })

  it('shows a dash instead of a score when there are no completed analyses', async () => {
    open({ 'GET /v1/stats': ok(stats()) })
    await screen.findByRole('heading', { name: /hello/i })
    expect(within(screen.getByText('Average match').closest('a')!).getByText('—')).toBeInTheDocument()
  })

  it('walks a new person through the first steps, ticking off what is done', async () => {
    open({ 'GET /v1/stats': ok(stats({ resumes: 1 })) })

    expect(await screen.findByRole('heading', { name: 'Get started' })).toBeInTheDocument()
    // Done steps are plain text; the next ones are links.
    expect(screen.getByText('Upload your résumé')).not.toHaveAttribute('href')
    expect(screen.getByRole('link', { name: 'Save a job you are interested in' })).toHaveAttribute('href', '/app/jobs')
    expect(screen.getByRole('link', { name: 'Analyse your résumé against that job' })).toBeInTheDocument()
  })

  it('hides the first steps once everything has been done', async () => {
    open({
      'GET /v1/stats': ok(stats({ jobs: 1, resumes: 1, analyses: { total: 1, averageScore: 70 } })),
    })
    await screen.findByRole('heading', { name: /hello/i })
    expect(screen.queryByRole('heading', { name: 'Get started' })).not.toBeInTheDocument()
  })

  it('lists recent applications and analyses', async () => {
    open({
      'GET /v1/stats': ok(stats({ jobs: 1 })),
      'GET /v1/applications': ok({ applications: [makeApplication({ position: 'Staff Engineer', company: 'Globex', status: 'offer' })], totalItems: 1 }),
      'GET /v1/analyses': ok({
        analyses: [
          makeAnalysis({ _id: 'a1', jobTitle: 'Designer', matchScore: 64 }),
          makeAnalysis({ _id: 'a2', jobTitle: 'Writer', status: 'pending' }),
          makeAnalysis({ _id: 'a3', jobTitle: 'Analyst', status: 'failed' }),
        ],
        totalItems: 3,
      }),
    })

    expect(await screen.findByText('Staff Engineer')).toBeInTheDocument()
    expect(screen.getByText('Offer')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Designer' })).toHaveAttribute('href', '/app/analyses/a1')
    expect(screen.getByText('64 / 100')).toBeInTheDocument()
    expect(screen.getByText('Running')).toBeInTheDocument()
    expect(screen.getByText('Failed')).toBeInTheDocument()
  })

  it('says so when it cannot load', async () => {
    open({ 'GET /v1/stats': fail(500, 'boom') })
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load your dashboard/i)
  })
})
