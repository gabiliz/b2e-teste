import { describe, expect, it } from 'vitest'
import { formatCurrency, formatDateTime, formatDecimal, formatInteger } from './format'

// Intl puts a non-breaking space between "R$" and the number.
const withoutNbsp = (text: string) => text.replace(/ /g, ' ')

describe('format', () => {
  it('formats currency and numbers the Brazilian way', () => {
    expect(withoutNbsp(formatCurrency(1234.5))).toBe('R$ 1.234,50')
    expect(formatDecimal(0.1)).toBe('0,10')
    expect(formatInteger(10011)).toBe('10.011')
  })

  it('shows the UTC date from the API in the browser time zone', () => {
    const iso = '2026-12-19T02:30:00Z'
    const expected = new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    expect(formatDateTime(iso)).toBe(expected)
  })
})
