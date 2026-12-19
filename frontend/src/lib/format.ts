const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat('pt-BR')
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** 1234.5 → "R$ 1.234,50" */
export const formatCurrency = (value: number) => currency.format(value)

/** For columns whose header already names the currency, such as "Valor (R$)". */
export const formatDecimal = (value: number) => decimal.format(value)

/** 10011 → "10.011" */
export const formatInteger = (value: number) => integer.format(value)

/** "2026-12-19T00:22:30Z" → "18/12/2026, 21:22" in the browser's time zone. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
