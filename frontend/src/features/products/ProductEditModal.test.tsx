import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithQuery } from '@/test/render'
import { ProductEditModal } from './ProductEditModal'
import type { Product } from './types'

const product: Product = {
  id: 7,
  name: 'Caneca',
  price: 39.9,
  createdAt: '2026-12-18T12:00:00Z',
  version: 'AAAAAAAAB9E=',
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

afterEach(() => vi.unstubAllGlobals())

describe('ProductEditModal', () => {
  it('sends the loaded version when editing and closes on success', async () => {
    const fetchMock = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(jsonResponse(200, { ...product, name: 'Caneca azul', version: 'new' }))
    vi.stubGlobal('fetch', fetchMock)
    const onClose = vi.fn<() => void>()
    renderWithQuery(<ProductEditModal product={product} onClose={onClose} onReload={vi.fn<(p: Product) => void>()} />)

    const name = screen.getByLabelText('Nome')
    await userEvent.clear(name)
    await userEvent.type(name, 'Caneca azul')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/products\/7$/)
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Caneca azul', price: 39.9, version: product.version })
    expect(onClose).toHaveBeenCalled()
  })

  it('warns on 409 (changed by someone else) and stays open', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(409, { title: 'Conflito', status: 409 })))
    const onClose = vi.fn<() => void>()
    renderWithQuery(<ProductEditModal product={product} onClose={onClose} onReload={vi.fn<(p: Product) => void>()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Este produto foi alterado por outra pessoa')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Carregar versão atual' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('asks before discarding unsaved changes', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>())
    const onClose = vi.fn<() => void>()
    renderWithQuery(<ProductEditModal product={product} onClose={onClose} onReload={vi.fn<(p: Product) => void>()} />)

    await userEvent.type(screen.getByLabelText('Nome'), ' azul')
    await userEvent.click(screen.getByText('Fechar', { selector: 'button' }))
    expect(screen.getByText('Descartar as alterações?')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(screen.getByLabelText('Nome')).toHaveValue('Caneca azul')

    await userEvent.click(screen.getByText('Fechar', { selector: 'button' }))
    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('closes right away when nothing changed', async () => {
    const onClose = vi.fn<() => void>()
    renderWithQuery(<ProductEditModal product={product} onClose={onClose} onReload={vi.fn<(p: Product) => void>()} />)

    await userEvent.click(screen.getByText('Fechar', { selector: 'button' }))

    expect(onClose).toHaveBeenCalled()
  })
})
