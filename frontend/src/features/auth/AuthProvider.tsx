import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useCallback, useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import { setOnUnauthorized } from '@/lib/api-client'
import { AuthContext } from './auth-context'
import { sessionApi, sessionKey } from './session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const { data: session = null, isPending } = useQuery({
    queryKey: sessionKey,
    queryFn: sessionApi.current,
    staleTime: Infinity,
    retry: false,
  })

  // Drops every other cached query (no data from the previous user) and marks the user as signed out.
  // The session query itself is kept and set to null, so its observer here re-renders.
  const clearSession = useCallback(() => {
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] })
    queryClient.setQueryData(sessionKey, null)
  }, [queryClient])

  const signIn = useCallback(
    async (username: string, password: string) => {
      queryClient.setQueryData(sessionKey, await sessionApi.signIn(username, password))
    },
    [queryClient],
  )

  const signOut = useCallback(async () => {
    try {
      await sessionApi.signOut()
    } finally {
      clearSession()
    }
  }, [clearSession])

  useEffect(() => {
    setOnUnauthorized(() => {
      if (!queryClient.getQueryData(sessionKey)) return
      clearSession()
      toast.warning('Sua sessão expirou. Entre novamente.')
    })
  }, [queryClient, clearSession])

  const value = useMemo(() => ({ session, loading: isPending, signIn, signOut }), [session, isPending, signIn, signOut])
  return <AuthContext value={value}>{children}</AuthContext>
}
