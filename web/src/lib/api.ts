// A small typed client for the Resume Helper AI API.
//
// Every response is { success, data } or { success: false, error: { message } }.
// `api.get<T>()` and friends return `data`, or throw an `ApiError` carrying the
// message the server wrote for the user.

const TOKEN_KEY = 'resume-helper-ai.token'

export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:3000'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// Called when the server says our token is no longer valid.
let onUnauthorized: (() => void) | undefined
export const setUnauthorizedHandler = (handler: (() => void) | undefined) => {
  onUnauthorized = handler
}

type Params = Record<string, string | number | undefined>

const buildUrl = (path: string, params?: Params) => {
  const url = new URL(`${API_URL}${path}`)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

async function request<T>(method: string, path: string, body?: unknown, params?: Params): Promise<T> {
  const headers: Record<string, string> = {}
  const token = tokenStore.get()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok || payload?.success === false) {
    const message: string = payload?.error?.message ?? 'Something went wrong. Please try again.'
    // A 401 on a signed-in request means the token expired. A 401 from the
    // login form is just a wrong password, so only react when we had a token.
    if (response.status === 401 && token) {
      onUnauthorized?.()
    }
    throw new ApiError(response.status, message)
  }

  return (payload?.data ?? payload) as T
}

export const api = {
  get: <T>(path: string, params?: Params) => request<T>('GET', path, undefined, params),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}
