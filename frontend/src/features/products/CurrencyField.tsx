import { TextField } from '@/components/TextField'

interface CurrencyFieldProps {
  label: string
  /** Amount in BRL (e.g. 1234.5), or null when empty. */
  value: number | null
  onChange: (value: number | null) => void
  error?: string
  hint?: string
}

const formatter = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const MAX_DIGITS = 15 // fits DECIMAL(18,2)

/**
 * ATM-style input: only digits are typed and the decimal comma moves by itself
 * (1 → 0,01 → 0,12 → 1,23), so the value is never ambiguous or invalid.
 */
export function CurrencyField({ label, value, onChange, error, hint }: CurrencyFieldProps) {
  return (
    <TextField
      label={label}
      leading="R$"
      inputMode="numeric"
      placeholder="0,00"
      value={value === null ? '' : formatter.format(value)}
      error={error}
      hint={hint}
      className="[&_input]:tabular-nums"
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '')
        if (digits === '') return onChange(null)
        // "0" stays a value (0,00) so validation says "greater than zero" instead of "required".
        const withoutLeadingZeros = digits.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS)
        onChange(Number(withoutLeadingZeros) / 100)
      }}
    />
  )
}
