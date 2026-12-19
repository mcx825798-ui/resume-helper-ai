import { screen, waitFor, within } from '@testing-library/react'
import { emptyStats, makeAnalysis, makeUser } from '../../test/factories'
import { mockApi, ok, type Handler } from '../../test/mockApi'
import { renderApp } from '../../test/render'

const listOf = (analyses: ReturnType<typeof makeAnalysis>[]) => ok({ analyses, totalItems: analyses.length })

const open = (routes: Record<string, Handler> = {}) => {
  const api = mockApi({
    'GET /v1/users/me': ok(makeUser()),
    'GET /v1/stats': ok(emptyStats),
    'GET /v1/analyses': listOf([
      makeAnalysis({ _id: 'a1', jobTitle: 'Frontend Developer' }),
      makeAnalysis({ _id: 'a2', jobTitle: 'Writer', status: 'pending', matchScore: undefined }),
      makeAnalysis({ _id: 'a3', jobTitle: 'Analyst', status: 'failed', matchScore: undefined }),
    ]),
    ...routes,
  })
  return { api, ...renderApp({ route: '/app/analyses', signedIn: true }) }
}

describe('Analyses', () => {
  it('lists analyses with their result and a link to each', async () => {
    open()

    const link = await screen.findByRole('link', { name: 'Frontend Developer' })
    expect(link).toHaveAttribute('href', '/app/analyses/a1')
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('78 / 100')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Running')).toBeInTheDocument()
    expect(within(rows[3]).getByText('Failed')).toBeInTheDocument()
  })

  it('shows an empty state that points at the Jobs page', async () => {
    open({ 'GET /v1/analyses': listOf([]) })
    expect(await screen.findByText('No analyses yet')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Jobs' })).toHaveAttribute('href', '/app/jobs')
  })

  it('asks before deleting, and deletes only once confirmed', async () => {
    const { api, user } = open({ 'DELETE /v1/analyses/a1': ok(null) })
    const row = (await screen.findByText('Frontend Developer')).closest('tr')!

    await user.click(within(row).getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.to('DELETE /v1/analyses/a1')).toHaveLength(0)

    await user.click(within(row).getByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.to('DELETE /v1/analyses/a1')).toHaveLength(1))
  })
})
