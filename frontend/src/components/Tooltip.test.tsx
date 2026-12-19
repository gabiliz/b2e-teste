import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Tooltip } from './Tooltip'

function DeleteButton() {
  return (
    <Tooltip text="Excluir Caneca">
      <button type="button" aria-label="Excluir Caneca">
        🗑
      </button>
    </Tooltip>
  )
}

describe('Tooltip', () => {
  it('shows the button name on hover and hides it on leave', async () => {
    render(<DeleteButton />)
    const button = screen.getByRole('button', { name: 'Excluir Caneca' })

    await userEvent.hover(button)
    expect(await screen.findByText('Excluir Caneca', { selector: '.tooltip' })).toBeInTheDocument()

    await userEvent.unhover(button)
    await waitFor(() => expect(document.querySelector('.tooltip')).toBeNull())
  })

  it('closes on Esc', async () => {
    render(<DeleteButton />)

    await userEvent.hover(screen.getByRole('button', { name: 'Excluir Caneca' }))
    await screen.findByText('Excluir Caneca', { selector: '.tooltip' })
    await userEvent.keyboard('{Escape}')

    expect(document.querySelector('.tooltip')).toBeNull()
  })

  it('links the text with aria-describedby in "description" mode', () => {
    render(
      <Tooltip text="Baixa todos os produtos em .xlsx" kind="description">
        <button type="button">Exportar Excel</button>
      </Tooltip>,
    )

    expect(screen.getByRole('button', { name: 'Exportar Excel' })).toHaveAccessibleDescription('Baixa todos os produtos em .xlsx')
  })
})
