import { ApiError, apiFetch, apiJson } from '@/lib/api-client'

/** The token itself stays in an httpOnly cookie that JavaScript cannot read. */
export interface Session {
  username: string
  /** ISO date in UTC. */
  expiresAt: string
}

export const sessionKey = ['auth', 'session'] as const

export const sessionApi = {
  /** The current session, or null when the cookie is missing or expired. */
  async current(): Promise<Session | null> {
    try {
      return await apiJson<Session>('/api/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },

  signIn(username: string, password: string) {
    return apiJson<Session>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
  },

  /** Only the API can remove an httpOnly cookie. */
  async signOut() {
    await apiFetch('/api/auth/logout', { method: 'POST' })
  },
}
