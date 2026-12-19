import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { useState } from 'react'
import { Tooltip } from '@/components/Tooltip'
import { formatInteger } from '@/lib/format'
import { PAGE_SIZES } from './types'

interface PaginationProps {
  page: number
  totalPages: number
  totalItems: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  /** Hover or focus on a navigation button, so the target page can be prefetched. */
  onPageIntent?: (page: number) => void
}

// No "display" here: each button sets inline-flex always or only from sm up.
const navButton =
  'size-8 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 shadow-xs enabled:hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40'

/** "Página [ 3 ] de 1.002" instead of a row of numbers: works the same for 2 or 2,000 pages. */
export function Pagination({ page, totalPages, totalItems, pageSize, onPageChange, onPageSizeChange, onPageIntent }: PaginationProps) {
  const first = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, totalItems)
  const lastPage = Math.max(totalPages, 1)
  const intent = (target: number) => ({
    onMouseEnter: () => onPageIntent?.(target),
    onFocus: () => onPageIntent?.(target),
  })

  const buttons = [
    { label: 'Primeira página', target: 1, disabled: page <= 1, Icon: ChevronsLeft, display: 'hidden sm:inline-flex' },
    { label: 'Página anterior', target: page - 1, disabled: page <= 1, Icon: ChevronLeft, display: 'inline-flex' },
    { label: 'Próxima página', target: page + 1, disabled: page >= lastPage, Icon: ChevronRight, display: 'inline-flex' },
    { label: 'Última página', target: lastPage, disabled: page >= lastPage, Icon: ChevronsRight, display: 'hidden sm:inline-flex' },
  ]

  const renderButton = ({ label, target, disabled, Icon, display }: (typeof buttons)[number]) => (
    <Tooltip key={label} text={label}>
      <button
        type="button"
        className={`${navButton} ${display}`}
        onClick={() => onPageChange(target)}
        {...intent(target)}
        disabled={disabled}
        aria-label={label}
      >
        <Icon className="size-4" aria-hidden />
      </button>
    </Tooltip>
  )

  return (
    <nav
      aria-label="Paginação"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-zinc-200 px-5 py-3 whitespace-nowrap text-zinc-600"
    >
      <div className="flex items-center gap-6">
        <span className="tabular-nums">
          {formatInteger(first)}–{formatInteger(last)} de {formatInteger(totalItems)}
        </span>
        <label className="hidden items-center gap-2 sm:flex">
          Linhas por página
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 rounded-md border border-zinc-300 bg-white pr-1 pl-2 text-zinc-900 shadow-xs focus-visible:outline-2 focus-visible:outline-brand"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-start">
        {buttons.slice(0, 2).map(renderButton)}
        {/* key: resets the input whenever the page changes */}
        <GoToPage key={page} page={page} totalPages={lastPage} onPageChange={onPageChange} />
        {buttons.slice(2).map(renderButton)}
      </div>
    </nav>
  )
}

function GoToPage({ page, totalPages, onPageChange }: Pick<PaginationProps, 'page' | 'totalPages' | 'onPageChange'>) {
  const [value, setValue] = useState(String(page))

  function go() {
    const target = Math.min(Math.max(1, Math.trunc(Number(value)) || 1), totalPages)
    setValue(String(target))
    if (target !== page) onPageChange(target)
  }

  return (
    <form
      className="flex items-center gap-1.5 px-1"
      onSubmit={(e) => {
        e.preventDefault()
        go()
      }}
    >
      <label htmlFor="go-to-page">Página</label>
      <input
        id="go-to-page"
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
        onBlur={go}
        onFocus={(e) => e.target.select()}
        aria-label={`Página atual, de 1 a ${totalPages}`}
        style={{ width: `${Math.max(String(totalPages).length, 2) + 2}ch` }}
        className="h-8 rounded-md border border-zinc-300 bg-white text-center text-zinc-900 tabular-nums shadow-xs focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
      />
      <span className="tabular-nums">de {formatInteger(totalPages)}</span>
    </form>
  )
}
