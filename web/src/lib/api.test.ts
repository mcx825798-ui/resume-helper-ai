import { ApiError, api, setUnauthorizedHandler, tokenStore } from './api'
import { fail, mockApi, ok } from '../test/mockApi'

describe('api client', () => {
  afterEach(() => setUnauthorizedHandler(undefined))

  it('returns the data of a successful response', async () => {
    mockApi({ 'GET /v1/stats': ok({ jobs: 3 }) })
    await expect(api.get('/v1/stats')).resolves.toEqual({ jobs: 3 })
  })

  it('sends query parameters, skipping empty ones', async () => {
    const mock = mockApi({ 'GET /v1/jobs': ok({}) })
    await api.get('/v1/jobs', { page: 2, keyword: '', status: undefined, limit: 5 })
    expect(mock.calls[0].query).toEqual({ page: '2', limit: '5' })
  })

  it('sends a JSON body with the right method', async () => {
    const mock = mockApi({ 'POST /v1/jobs': ok({}), 'PATCH /v1/jobs/1': ok({}), 'DELETE /v1/jobs/1': ok({}) })
    await api.post('/v1/jobs', { title: 'Dev' })
    await api.patch('/v1/jobs/1', { title: 'Dev 2' })
    await api.delete('/v1/jobs/1')
    expect(mock.calls.map((c) => c.method)).toEqual(['POST', 'PATCH', 'DELETE'])
    expect(mock.calls[0].body).toEqual({ title: 'Dev' })
  })

  it('adds the bearer token when there is one, and not otherwise', async () => {
    const mock = mockApi({ 'GET /v1/stats': ok({}) })
    await api.get('/v1/stats')
    tokenStore.set('abc')
    await api.get('/v1/stats')

    const headers = (n: number) => (vi.mocked(fetch).mock.calls[n][1] as RequestInit).headers as Record<string, string>
    expect(headers(0).Authorization).toBeUndefined()
    expect(headers(1).Authorization).toBe('Bearer abc')
    expect(mock.calls).toHaveLength(2)
  })

  it('throws an ApiError with the server message and status', async () => {
    mockApi({ 'POST /v1/jobs': fail(400, 'Title is required') })
    const error = await api.post('/v1/jobs', {}).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, message: 'Title is required' })
  })

  it('gives a friendly message when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    await expect(api.get('/v1/stats')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Cannot reach the server/) })
  })

  it('copes with a response that is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad gateway', { status: 502 })))
    await expect(api.get('/v1/stats')).rejects.toMatchObject({ status: 502, message: expect.stringMatching(/Something went wrong/) })
  })

  it('signs the user out when a signed-in request is rejected with 401', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    tokenStore.set('expired')
    mockApi({ 'GET /v1/stats': fail(401, 'Invalid or expired token') })

    await expect(api.get('/v1/stats')).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('does not treat a wrong password as an expired session', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    mockApi({ 'POST /v1/auth/login': fail(401, 'Invalid email or password') })

    await expect(api.post('/v1/auth/login', {})).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})
