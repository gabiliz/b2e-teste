import { Eye, EyeOff } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/Button'
import { PageLoader } from '@/components/PageLoader'
import { TextField } from '@/components/TextField'
import { Tooltip } from '@/components/Tooltip'
import { ApiError } from '@/lib/api-client'
import { useAuth } from './auth-context'

export function LoginPage() {
  const { session, loading, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/produtos'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <PageLoader />
  if (session) return <Navigate to={redirectTo} replace />

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Preencha o usuário e a senha.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await signIn(username.trim(), password)
      await navigate(redirectTo, { replace: true })
    } catch (err) {
      // Includes the API's 429 message (too many attempts).
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const passwordToggleLabel = showPassword ? 'Ocultar senha' : 'Mostrar senha'

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Brand />
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-lg font-semibold tracking-tight text-zinc-950">Entrar</h1>
          <p className="mt-1 text-zinc-500">Acesse com seu usuário e senha.</p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <TextField
              label="Usuário"
              name="username"
              autoComplete="username"
              // The page exists only to sign in, and the field is the first thing on it.
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <TextField
              label="Senha"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              trailing={
                <Tooltip text={passwordToggleLabel}>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={passwordToggleLabel}
                    aria-pressed={showPassword}
                    className="mr-1 rounded p-1.5 text-zinc-500 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                </Tooltip>
              }
            />

            {error && (
              <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-red-700">
                {error}
              </p>
            )}

            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500">B2E Group · Teste técnico</p>
      </div>
    </div>
  )
}
