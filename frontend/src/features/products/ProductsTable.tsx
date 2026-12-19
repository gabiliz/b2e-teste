import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react'
import { Tooltip } from '@/components/Tooltip'
import { formatDateTime, formatDecimal } from '@/lib/format'
import type { Product, SortDirection } from './types'

interface ProductsTableProps {
  products: Product[]
  sort: SortDirection
  loading: boolean
  skeletonRows: number
  onToggleSort: () => void
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}

const th = 'h-10 px-4 text-xs font-medium text-zinc-500 first:pl-5 last:pr-5'
const td = 'px-4 first:pl-5 last:pr-5'

export function ProductsTable({ products, sort, loading, skeletonRows, onToggleSort, onEdit, onDelete }: ProductsTableProps) {
  const SortIcon = sort === 'asc' ? ArrowUp : ArrowDown

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Lista de produtos. Clique em uma linha para editar.</caption>
        <thead className="border-b border-zinc-200 bg-zinc-50/70 whitespace-nowrap">
          <tr>
            <th scope="col" aria-sort={sort === 'asc' ? 'ascending' : 'descending'} className={th}>
              <Tooltip
                text={sort === 'asc' ? 'Ordenado de A a Z. Clique para Z a A.' : 'Ordenado de Z a A. Clique para A a Z.'}
                kind="description"
              >
                <button
                  type="button"
                  onClick={onToggleSort}
                  className="-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-1 text-zinc-700 hover:bg-zinc-200/60 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  Nome
                  <SortIcon className="size-3.5" aria-hidden />
                  <span className="sr-only">{sort === 'asc' ? ', ordem crescente' : ', ordem decrescente'}</span>
                </button>
              </Tooltip>
            </th>
            <th scope="col" className={`${th} text-right`}>
              Valor (R$)
            </th>
            <th scope="col" className={`${th} hidden md:table-cell`}>
              Incluído em
            </th>
            <th scope="col" className={`${th} w-px text-right`}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {loading && products.length === 0
            ? Array.from({ length: skeletonRows }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholder rows that never reorder; the position is their identity
                <tr key={i} aria-hidden className="h-12">
                  <td className={td}>
                    <div className="h-3.5 w-44 animate-pulse rounded bg-zinc-200/80" />
                  </td>
                  <td className={td}>
                    <div className="ml-auto h-3.5 w-16 animate-pulse rounded bg-zinc-200/80" />
                  </td>
                  <td className={`${td} hidden md:table-cell`}>
                    <div className="h-3.5 w-28 animate-pulse rounded bg-zinc-200/80" />
                  </td>
                  <td className={td} />
                </tr>
              ))
            : products.map((product) => (
                <tr
                  key={product.id}
                  onClick={() => onEdit(product)}
                  // Background only: transition-colors also animated the border, which flashed on re-sort.
                  className="group h-12 cursor-pointer transition-[background-color] hover:bg-zinc-50"
                >
                  <td className={`${td} max-w-0 w-full`}>
                    {/* max-w-0 keeps long names from widening the table: 2 lines on mobile, ellipsis above sm */}
                    <span className="line-clamp-2 font-medium break-words text-zinc-900 sm:block sm:truncate" title={product.name}>
                      {product.name}
                    </span>
                  </td>
                  <td className={`${td} text-right whitespace-nowrap tabular-nums text-zinc-700`}>{formatDecimal(product.price)}</td>
                  <td className={`${td} hidden whitespace-nowrap tabular-nums text-zinc-500 md:table-cell`}>
                    {formatDateTime(product.createdAt)}
                  </td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    <div className="inline-flex gap-0.5">
                      <Tooltip text={`Editar ${product.name}`}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onEdit(product)
                          }}
                          aria-label={`Editar ${product.name}`}
                          // Hidden on mobile, where tapping the row already edits.
                          className="hidden size-8 items-center justify-center rounded-md text-zinc-500 sm:inline-flex hover:bg-zinc-200/70 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          <Pencil className="size-4" aria-hidden />
                        </button>
                      </Tooltip>
                      <Tooltip text={`Excluir ${product.name}`}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDelete(product)
                          }}
                          aria-label={`Excluir ${product.name}`}
                          className="inline-flex size-8 items-center justify-center rounded-md text-zinc-500 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-600"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
