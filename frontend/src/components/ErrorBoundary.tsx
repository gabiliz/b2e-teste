import { TriangleAlert } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from './Button'

interface ErrorBoundaryProps {
  children: ReactNode
  /** Where errors go in production (Sentry, Application Insights…). Defaults to nothing: React already logs them. */
  onError?: (error: unknown, info: ErrorInfo) => void
}

interface ErrorBoundaryState {
  error: unknown
}

/**
 * Last line of defence: a rendering error shows a recovery screen instead of a blank page.
 * API errors do not get here; each screen shows them in place. Error boundaries still need a
 * class component in React 19 (there is no hook for componentDidCatch).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError?.(error, info)
  }

  private readonly retry = () => this.setState({ error: null })

  render() {
    if (this.state.error === null) return this.props.children

    // After a deploy, an open tab may ask for a code chunk that no longer exists: only a reload fixes it.
    const staleChunk =
      this.state.error instanceof Error && /dynamically imported module|Importing a module script failed/i.test(this.state.error.message)

    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <div role="alert" className="flex max-w-sm flex-col items-center text-center">
          <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600">
            <TriangleAlert className="size-5" aria-hidden />
          </div>
          <h1 className="font-semibold text-zinc-950">{staleChunk ? 'Há uma nova versão do sistema' : 'Algo deu errado nesta tela'}</h1>
          <p className="mt-1 text-zinc-500">
            {staleChunk
              ? 'Recarregue a página para usar a versão mais recente.'
              : 'Seus dados estão salvos. Tente de novo ou recarregue a página.'}
          </p>
          <div className="mt-5 flex gap-2">
            {!staleChunk && (
              <Button variant="secondary" onClick={this.retry}>
                Tentar de novo
              </Button>
            )}
            <Button onClick={() => window.location.reload()}>Recarregar página</Button>
          </div>
        </div>
      </main>
    )
  }
}
