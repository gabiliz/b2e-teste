import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from './Pagination'

function renderPagination(page = 3) {
  const onPageChange = vi.fn<(page: number) => void>()
  render(
    <Pagination
      page={page}
      totalPages={1002}
      totalItems={10011}
      pageSize={10}
      onPageChange={onPageChange}
      onPageSizeChange={vi.fn<(size: number) => void>()}
    />,
  )
  return onPageChange
}

describe('Pagination', () => {
  it('shows the formatted range and totals', () => {
    renderPagination(3)
    expect(screen.getByText('21–30 de 10.011')).toBeInTheDocument()
    expect(screen.getByText('de 1.002')).toBeInTheDocument()
  })

  it('jumps straight to the typed page', async () => {
    const onPageChange = renderPagination(3)
    const input = screen.getByRole('textbox', { name: /Página atual/ })

    await userEvent.clear(input)
    await userEvent.type(input, '500{Enter}')

    expect(onPageChange).toHaveBeenCalledWith(500)
  })

  it('caps the typed page at the last page', async () => {
    const onPageChange = renderPagination(3)
    const input = screen.getByRole('textbox', { name: /Página atual/ })

    await userEvent.clear(input)
    await userEvent.type(input, '99999{Enter}')

    expect(onPageChange).toHaveBeenCalledWith(1002)
  })

  it('disables "previous" on the first page', () => {
    renderPagination(1)
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeEnabled()
  })
})
