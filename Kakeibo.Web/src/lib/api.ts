// Empty string → same-origin requests (nginx proxies /api in the container).
const API_URL = import.meta.env.VITE_API_URL ?? ''

export class ApiError extends Error {
  status: number
  body?: unknown

  constructor(status: number, message: string, body?: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem('authToken') ?? sessionStorage.getItem('authToken')

  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetch(`${API_URL}${path}`, { ...options, headers })

  if (res.status === 401) {
    const wasAuthed = !!(localStorage.getItem('authToken') ?? sessionStorage.getItem('authToken'))
    localStorage.removeItem('authToken')
    sessionStorage.removeItem('authToken')
    if (wasAuthed) sessionStorage.setItem('kakeibo:session-expired', '1')
    window.dispatchEvent(new Event('kakeibo:signout'))
    throw new ApiError(401, 'Your session expired. Please sign in again.')
  }

  const contentType = res.headers.get('Content-Type') ?? ''
  const isJson = contentType.includes('application/json')
  const body = isJson ? await res.json().catch(() => null) : await res.text()

  if (!res.ok) {
    const msg = typeof body === 'string' && body ? body : `Request failed (${res.status})`
    throw new ApiError(res.status, msg, body)
  }

  return body as T
}
