import { vi } from 'vitest'

// A tiny stand-in for the network. Tests describe the API they expect:
//
//   const api = mockApi({
//     'GET /v1/jobs': ok({ jobs: [], totalItems: 0 }),
//     'POST /v1/jobs': (call) => ok({ ...call.body, _id: 'j1' }),
//   })
//
// and afterwards can check api.calls. A request with no matching route fails
// the test, so a forgotten endpoint is noticed instead of silently ignored.

export interface Call {
  method: string
  path: string
  query: Record<string, string>
  body: unknown
}

type Result = { status: number; payload: unknown }
export type Handler = Result | ((call: Call) => Result)

export const ok = (data: unknown, status = 200): Result => ({ status, payload: { success: true, data } })
export const fail = (status: number, message: string): Result => ({
  status,
  payload: { success: false, error: { message } },
})

export function mockApi(routes: Record<string, Handler> = {}) {
  const table = new Map<string, Handler>(Object.entries(routes))
  const calls: Call[] = []
  const unmatched: string[] = []

  const stub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const method = (init?.method ?? 'GET').toUpperCase()
    const call: Call = {
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
    }
    calls.push(call)

    const handler = table.get(`${method} ${url.pathname}`)
    if (!handler) {
      unmatched.push(`${method} ${url.pathname}`)
      throw new Error(`Unexpected request: ${method} ${url.pathname}`)
    }
    const { status, payload } = typeof handler === 'function' ? handler(call) : handler
    return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
  })

  vi.stubGlobal('fetch', stub)

  return {
    calls,
    unmatched,
    /** Add or replace a route after creating the mock. */
    on: (key: string, handler: Handler) => table.set(key, handler),
    /** Calls to one endpoint, e.g. api.to('POST /v1/jobs'). */
    to: (key: string) => calls.filter((call) => `${call.method} ${call.path}` === key),
  }
}
