import { act, screen } from '@testing-library/react'
import { makeAnalysis, makeResult, makeUser } from '../../test/factories'
import { fail, mockApi, ok } from '../../test/mockApi'
import { renderApp } from '../../test/render'
import type { Rewrite } from '../../lib/types'

const rewrite = (overrides: Partial<Rewrite> = {}): Rewrite => ({
  section: 'Experience',
  original: 'Led a team of 5',
  rewritten: 'Led 5 engineers',
  reason: 'A stronger verb',
  guidelineId: '',
  verified: true,
  newNumbers: [],
  newTerms: [],
  newClaims: [],
  ...overrides,
})

const open = (analysis: ReturnType<typeof makeAnalysis> | ReturnType<typeof fail>) => {
  const api = mockApi({
    'GET /v1/users/me': ok(makeUser()),
    'GET /v1/analyses/an1': 'success' in (analysis as object) || '_id' in analysis ? ok(analysis) : (analysis as ReturnType<typeof fail>),
  })
  return { api, ...renderApp({ route: '/app/analyses/an1', signedIn: true }) }
}

describe('AnalysisDetail', () => {
  it('shows the score, the keywords, strengths and gaps', async () => {
    open(makeAnalysis())

    expect(await screen.findByRole('img', { name: 'Match score 78 out of 100' })).toBeInTheDocument()
    expect(screen.getByText('A good fit with a few gaps.')).toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('Kubernetes')).toBeInTheDocument()
    expect(screen.getByText('Leads teams')).toBeInTheDocument()
    expect(screen.getByText('No cloud work')).toBeInTheDocument()
    expect(screen.getByText('Have you used Docker?')).toBeInTheDocument()
    expect(screen.getByText(/can be wrong or too generous/i)).toBeInTheDocument()
  })

  it('shows what the AI could not back up, so nothing is copied blindly', async () => {
    open(
      makeAnalysis({
        result: makeResult({
          warnings: ['2 suggested rewrites contain numbers, names or claims that are not in your résumé.'],
          rewrites: [
            rewrite({ newNumbers: ['40'], newTerms: ['Kubernetes'], newClaims: ['led'] }),
            rewrite({ original: 'Made this up', verified: false }),
          ],
        }),
      }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('2 suggested rewrites contain numbers')
    expect(screen.getByText('Not in your résumé: Kubernetes, 40')).toBeInTheDocument()
    expect(screen.getByText('Stronger claim than your text: led')).toBeInTheDocument()
    expect(screen.getByText('We could not find this text in your résumé')).toBeInTheDocument()
  })

  it('says which advice shaped a rewrite, and lists the advice that was used', async () => {
    open(
      makeAnalysis({
        result: makeResult({
          guidelines: [
            { id: 'bullets#numbers', title: 'Bullet points: Use numbers only when true' },
            { id: 'ats#keywords', title: 'ATS: Mirror the posting' },
          ],
          rewrites: [rewrite({ guidelineId: 'bullets#numbers' })],
        }),
      }),
    )

    expect(await screen.findByText('Based on: Bullet points: Use numbers only when true')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Résumé advice used' })).toBeInTheDocument()
    expect(screen.getByText('ATS: Mirror the posting')).toBeInTheDocument()
  })

  it('has no advice section when the guide was not available', async () => {
    open(makeAnalysis({ result: makeResult({ guidelines: [], rewrites: [rewrite()] }) }))

    await screen.findByText('Led a team of 5')
    expect(screen.queryByRole('heading', { name: 'Résumé advice used' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Based on:/)).not.toBeInTheDocument()
  })

  it('copies a suggested rewrite', async () => {
    const { user } = open(makeAnalysis({ result: makeResult({ rewrites: [rewrite()] }) }))

    await user.click(await screen.findByRole('button', { name: 'Copy suggestion' }))

    // user-event provides a working clipboard for tests.
    expect(await navigator.clipboard.readText()).toBe('Led 5 engineers')
    expect(await screen.findByText('Copied.')).toBeInTheDocument()
  })

  it('shows a failed analysis with its message', async () => {
    open(makeAnalysis({ status: 'failed', result: undefined, error: 'No readable text found in this PDF.' }))

    expect(await screen.findByText('The analysis did not finish')).toBeInTheDocument()
    expect(screen.getByText('No readable text found in this PDF.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to jobs' })).toHaveAttribute('href', '/app/jobs')
  })

  it('says so when the analysis does not exist', async () => {
    open(fail(404, 'Analysis not found'))

    expect(await screen.findByRole('heading', { name: 'Analysis not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to analyses' })).toHaveAttribute('href', '/app/analyses')
  })

  describe('while it is running', () => {
    beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
    afterEach(() => vi.useRealTimers())

    it('keeps asking until it finishes, then stops', async () => {
      const pending = makeAnalysis({ status: 'pending', result: undefined })
      let answers = [pending, pending, makeAnalysis()]
      const { api } = open(pending)
      api.on('GET /v1/analyses/an1', () => ok(answers.length > 1 ? answers.shift() : answers[0]))

      expect(await screen.findByText('Analysing your résumé…')).toBeInTheDocument()
      const asked = () => api.to('GET /v1/analyses/an1').length

      await act(() => vi.advanceTimersByTimeAsync(2100))
      expect(screen.getByText('Analysing your résumé…')).toBeInTheDocument()
      await act(() => vi.advanceTimersByTimeAsync(2100))
      expect(await screen.findByRole('img', { name: /Match score 78/ })).toBeInTheDocument()
      expect(screen.queryByText('Analysing your résumé…')).not.toBeInTheDocument()

      const finished = asked()
      await act(() => vi.advanceTimersByTimeAsync(10000))
      expect(asked()).toBe(finished)
    })

    it('stops asking when the page is left', async () => {
      const { api, unmount } = open(makeAnalysis({ status: 'pending', result: undefined }))
      await screen.findByText('Analysing your résumé…')
      unmount()

      const asked = api.to('GET /v1/analyses/an1').length
      await act(() => vi.advanceTimersByTimeAsync(10000))
      expect(api.to('GET /v1/analyses/an1').length).toBe(asked)
    })
  })
})
