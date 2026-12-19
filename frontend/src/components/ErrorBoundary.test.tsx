import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

let shouldThrow = true

function Unstable() {
  if (shouldThrow) throw new Error('boom')
  return <p>Tela funcionando</p>
}

function MissingChunk(): never {
  throw new TypeError('Failed to fetch dynamically imported module: /assets/ProductsPage-abc.js')
}

beforeEach(() => {
  shouldThrow = true
  // React reports caught render errors through console.error; keep the test output clean.
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => vi.restoreAllMocks())

describe('ErrorBoundary', () => {
  it('shows a recovery screen instead of a blank page, and reports the error', () => {
    const onError = vi.fn<(error: unknown) => void>()
    render(
      <ErrorBoundary onError={onError}>
        <Unstable />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Algo deu errado nesta tela')
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'boom' }), expect.anything())
  })

  it('renders the screen again after "Tentar de novo"', async () => {
    render(
      <ErrorBoundary>
        <Unstable />
      </ErrorBoundary>,
    )

    shouldThrow = false
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(screen.getByText('Tela funcionando')).toBeInTheDocument()
  })

  it('asks for a reload when a code chunk from an old deploy is missing', () => {
    render(
      <ErrorBoundary>
        <MissingChunk />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Há uma nova versão do sistema')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
  })
})
