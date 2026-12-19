import { fileProblem, keyFromUrl, uploadFile } from './upload'
import { fail, mockApi, ok } from '../test/mockApi'

const file = (name: string, type: string, size = 100) => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('fileProblem', () => {
  it('accepts a PDF résumé and a PNG avatar', () => {
    expect(fileProblem('resume', file('a.pdf', 'application/pdf'))).toBe('')
    expect(fileProblem('avatar', file('a.png', 'image/png'))).toBe('')
  })

  it('rejects the wrong type for the category', () => {
    expect(fileProblem('resume', file('a.png', 'image/png'))).toMatch(/Unsupported/)
    expect(fileProblem('avatar', file('a.pdf', 'application/pdf'))).toMatch(/Unsupported/)
  })

  it('rejects a file over the size limit', () => {
    expect(fileProblem('resume', file('a.pdf', 'application/pdf', 10 * 1024 * 1024 + 1))).toMatch(/too large/)
  })

  it('asks for a file when there is none', () => {
    expect(fileProblem('resume', undefined)).toMatch(/choose a file/)
  })
})

describe('keyFromUrl', () => {
  it('takes the key out of a full URL and leaves a bare key alone', () => {
    expect(keyFromUrl('https://cdn.example.com/avatar/u1/a%20b.png')).toBe('avatar/u1/a b.png')
    expect(keyFromUrl('avatar/u1/a.png')).toBe('avatar/u1/a.png')
    expect(keyFromUrl(undefined)).toBe('')
  })
})

describe('uploadFile', () => {
  const presigned = { url: 'https://storage.test/bucket', fields: { key: 'k1', 'Content-Type': 'application/pdf' }, fileKey: 'k1' }

  it('posts the signed form to storage with the file last, and returns the key', async () => {
    const mock = mockApi({ 'POST /v1/upload/presigned-url': ok(presigned) })
    const storage = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    const apiFetch = vi.mocked(fetch)
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).startsWith('https://storage.test') ? storage(input, init) : apiFetch(input, init),
    )

    const key = await uploadFile('resume', file('cv.pdf', 'application/pdf'))

    expect(key).toBe('k1')
    expect(mock.calls[0].body).toEqual({ category: 'resume', contentType: 'application/pdf' })
    const [url, init] = storage.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://storage.test/bucket')
    expect(Array.from((init.body as FormData).keys())).toEqual(['key', 'Content-Type', 'file'])
    // Storage must not receive our API token.
    expect((init.headers as Record<string, string> | undefined)?.Authorization).toBeUndefined()
  })

  it('passes on the API message when the signed form cannot be made', async () => {
    mockApi({ 'POST /v1/upload/presigned-url': fail(400, 'File type not allowed') })
    await expect(uploadFile('resume', file('cv.pdf', 'application/pdf'))).rejects.toThrow('File type not allowed')
  })

  it('reports a rejected or failed upload to storage', async () => {
    mockApi({ 'POST /v1/upload/presigned-url': ok(presigned) })
    const real = vi.mocked(fetch)

    const route = (storage: () => Promise<Response>) =>
      vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
        String(input).startsWith('https://storage.test') ? storage() : real(input, init),
      )

    route(() => Promise.resolve(new Response(null, { status: 403 })))
    await expect(uploadFile('resume', file('cv.pdf', 'application/pdf'))).rejects.toThrow(/rejected the upload/)

    route(() => Promise.reject(new TypeError('offline')))
    await expect(uploadFile('resume', file('cv.pdf', 'application/pdf'))).rejects.toThrow(/upload failed/)
  })
})
