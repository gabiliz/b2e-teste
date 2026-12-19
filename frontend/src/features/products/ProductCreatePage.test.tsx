import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'
import { renderWithQuery } from '@/test/render'
import { ProductCreatePage } from './ProductCreatePage'
import { CREATE_PATH, LIST_PATH } from './routes'

const auth: AuthContextValue = {
  session: { username: 'admin', expiresAt: '2099-01-01T00:00:00Z' },
  loading: false,
  signIn: vi.fn<AuthContextValue['signIn']>(),
  signOut: vi.fn<AuthContextValue['signOut']>(),
}

function renderPage() {
  return renderWithQuery(
    <AuthContext value={auth}>
      <MemoryRouter initialEntries={[{ pathname: CREATE_PATH, state: { listSearch: 'pagina=3&ordem=desc' } }]}>
        <Routes>
          <Route path={CREATE_PATH} element={<ProductCreatePage />} />
          <Route path={LIST_PATH} element={<ListLocation />} />
        </Routes>
      </MemoryRouter>
    </AuthContext>,
  )
}

/** Stands in for the list page and shows where the user was sent. */
function ListLocation() {
  return <p>Lista: {useLocation().search}</p>
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

afterEach(() => vi.unstubAllGlobals())

describe('ProductCreatePage', () => {
  it('is a page with Nome, Valor, Fechar and Salvar', () => {
    renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Novo produto' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveFocus()
    expect(screen.getByLabelText('Valor')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument()
  })

  it('does not submit an empty name and price, and explains what is missing', async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>()
    vi.stubGlobal('fetch', fetchMock)
    renderPage()

    await userEvent.type(screen.getByLabelText('Nome'), '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(screen.getByText('Informe o nome do produto.')).toBeInTheDocument()
    expect(screen.getByText('Informe o valor.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a zero price', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>())
    renderPage()

    await userEvent.type(screen.getByLabelText('Nome'), 'Caneca')
    await userEvent.type(screen.getByLabelText('Valor'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(screen.getByText('O valor deve ser maior que zero.')).toBeInTheDocument()
  })

  it('creates the product and goes back to the list', async () => {
    const fetchMock = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(jsonResponse(201, { id: 9, name: 'Caneca', price: 49.9, createdAt: '2026-12-19T12:00:00Z', version: 'AA==' }))
    vi.stubGlobal('fetch', fetchMock)
    renderPage()

    await userEvent.type(screen.getByLabelText('Nome'), 'Caneca')
    await userEvent.type(screen.getByLabelText('Valor'), '4990')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toMatch(/\/api\/products$/)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Caneca', price: 49.9 })
    expect(await screen.findByText('Lista: ?pagina=3&ordem=desc')).toBeInTheDocument()
  })

  it('asks before discarding what was typed, and leaves right away when nothing was', async () => {
    renderPage()

    await userEvent.type(screen.getByLabelText('Nome'), 'Caneca')
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.getByText('Descartar as alterações?')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(screen.getByLabelText('Nome')).toHaveValue('Caneca')

    await userEvent.clear(screen.getByLabelText('Nome'))
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(await screen.findByText('Lista: ?pagina=3&ordem=desc')).toBeInTheDocument()
  })
})
