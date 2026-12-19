const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '')

/** The Excel download does not use it, since it may take longer. */
const DEFAULT_TIMEOUT_MS = 20_000

/** HTTP error carrying the Portuguese message from the API's ProblemDetails. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let onUnauthorized: (() => void) | null = null

/** Called when a protected route answers 401: the session cookie expired or was removed. */
export function setOnUnauthorized(callback: () => void) {
  onUnauthorized = callback
}

interface ProblemDetails {
  title?: string
  errors?: Record<string, string[]>
}

/** The API's error body, or null when the response has none (e.g. a proxy's HTML error page). */
async function readProblem(response: Response): Promise<ProblemDetails | null> {
  if (!response.headers.get('Content-Type')?.includes('json')) return null
  try {
    return (await response.json()) as ProblemDetails
  } catch (error) {
    // Says JSON but the body is cut or malformed: treat it as no body. Anything else is a real bug.
    if (error instanceof SyntaxError) return null
    throw error
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  const problem = await readProblem(response)
  const fieldErrors = problem?.errors ? Object.values(problem.errors).flat() : []
  if (fieldErrors.length > 0) return fieldErrors.join(' ')
  if (problem?.title) return problem.title
  return response.status >= 500
    ? 'O servidor encontrou um erro. Tente novamente em instantes.'
    : `Não foi possível concluir a operação (erro ${response.status}).`
}

export interface ApiRequestInit extends RequestInit {
  /** In ms. `null` disables the timeout (e.g. large file downloads). */
  timeoutMs?: number | null
}

/**
 * fetch wrapper: builds the URL, sends the httpOnly session cookie, applies a timeout, honours cancellation
 * and turns HTTP errors into ApiError. Returns the raw Response for JSON or streaming.
 */
export async function apiFetch(path: string, { timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...init }: ApiRequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  // Whichever comes first aborts the request: the caller's signal or the timeout.
  const signals = [signal, timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined].filter((s): s is AbortSignal => !!s)
  const combinedSignal = signals.length > 0 ? AbortSignal.any(signals) : undefined

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include', signal: combinedSignal })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError(0, 'A conexão está lenta e a API demorou demais para responder. Tente novamente.')
    }
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Não foi possível conectar à API. Verifique sua internet ou se a API está rodando.')
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/')) onUnauthorized?.()
    throw new ApiError(response.status, await readErrorMessage(response))
  }
  return response
}

export async function apiJson<T>(path: string, init?: ApiRequestInit): Promise<T> {
  const response = await apiFetch(path, init)
  return (await response.json()) as T
}

export const isAbortError = (error: unknown) => error instanceof DOMException && error.name === 'AbortError'
