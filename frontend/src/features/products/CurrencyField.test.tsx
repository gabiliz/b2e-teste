import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { CurrencyField } from './CurrencyField'

function Example({ initial = null }: { initial?: number | null }) {
  const [value, setValue] = useState<number | null>(initial)
  return (
    <>
      <CurrencyField label="Valor" value={value} onChange={setValue} />
      <output data-testid="value">{String(value)}</output>
    </>
  )
}

describe('CurrencyField', () => {
  it('moves the decimal comma while typing (ATM style)', async () => {
    render(<Example />)
    await userEvent.type(screen.getByLabelText('Valor'), '123456')

    expect(screen.getByLabelText('Valor')).toHaveValue('1.234,56')
    expect(screen.getByTestId('value')).toHaveTextContent('1234.56')
  })

  it('ignores letters and symbols', async () => {
    render(<Example />)
    await userEvent.type(screen.getByLabelText('Valor'), 'a1b,2-5')

    expect(screen.getByLabelText('Valor')).toHaveValue('1,25')
  })

  it('keeps a typed zero as 0 (not empty), so validation can say "greater than zero"', async () => {
    render(<Example />)
    await userEvent.type(screen.getByLabelText('Valor'), '0')

    expect(screen.getByTestId('value')).toHaveTextContent('0')
  })

  it('clearing the field sets the value to null', async () => {
    render(<Example initial={1.5} />)
    await userEvent.clear(screen.getByLabelText('Valor'))

    expect(screen.getByTestId('value')).toHaveTextContent('null')
  })
})
