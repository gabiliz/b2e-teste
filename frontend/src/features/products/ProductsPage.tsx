import { CloudOff, Download, PackageOpen, Plus, RotateCw, Search, SearchX, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { AppLayout } from '@/components/AppLayout'
import { Button } from '@/components/Button'
import { Tooltip } from '@/components/Tooltip'
import { ApiError, isAbortError } from '@/lib/api-client'
import { formatInteger } from '@/lib/format'
import { useDebounce } from '@/lib/use-debounce'
import { useDelayedFlag } from '@/lib/use-delayed-flag'
import type { ExportProgress } from './api'
import { DeleteProductModal } from './DeleteProductModal'
import { useExportExcel, usePrefetchPage, useProducts } from './hooks'
import { Pagination } from './Pagination'
import { ProductEditModal } from './ProductEditModal'
import { ProductsTable } from './ProductsTable'
import { CREATE_PATH, type CreatePageState } from './routes'
import { type ListFilters, PAGE_SIZES, type Product } from './types'

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

function exportLabel(progress: ExportProgress | null) {
  if (!progress) return 'Exportar Excel'
  if (progress.phase === 'generating') return 'Gerando planilha…'
  if (progress.total) return `Baixando ${Math.round((progress.received / progress.total) * 100)}%`
  return `Baixando ${formatBytes(progress.received)}`
}

/**
 * Filters live in the URL (?busca=caneca&pagina=2&tamanho=10&ordem=desc), in Portuguese because
 * users see and share it: reload and the back button keep the list as it was.
 */
function readFilters(params: URLSearchParams): ListFilters {
  const size = Number(params.get('tamanho'))
  return {
    search: params.get('busca')?.trim() ?? '',
    page: Math.max(1, Number(params.get('pagina')) || 1),
    pageSize: (PAGE_SIZES as readonly number[]).includes(size) ? size : 10,
    sort: params.get('ordem') === 'desc' ? 'desc' : 'asc',
  }
}

function toParams({ search, page, pageSize, sort }: ListFilters) {
  return { ...(search ? { busca: search } : {}), pagina: String(page), tamanho: String(pageSize), ordem: sort }
}

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const { data, isPending, isFetching, isError, error, refetch } = useProducts(filters)
  const prefetchPage = usePrefetchPage(filters)

  const navigate = useNavigate()

  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const excelExport = useExportExcel()

  // Only shown when a refresh takes longer than 300 ms, so fast responses do not flash it.
  const showRefreshBar = useDelayedFlag(isFetching && !isPending, 300)

  function updateFilters(changes: Partial<ListFilters>) {
    setParams(toParams({ ...filters, ...changes }))
  }

  // Search as you type, sent to the API 300 ms after the last keystroke.
  const [searchText, setSearchText] = useState(filters.search)
  const debouncedSearch = useDebounce(searchText.trim(), 300)
  const lastAppliedSearch = useRef(debouncedSearch)
  useEffect(() => {
    if (debouncedSearch === lastAppliedSearch.current) return
    lastAppliedSearch.current = debouncedSearch
    if (debouncedSearch !== filters.search) updateFilters({ search: debouncedSearch, page: 1 })
  })

  // "/" focuses the search field.
  const searchInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function clearSearch() {
    setSearchText('')
    lastAppliedSearch.current = ''
    updateFilters({ search: '', page: 1 })
  }

  // Deleted the last item of the last page: go back one page.
  useEffect(() => {
    if (data && data.totalPages > 0 && filters.page > data.totalPages) {
      updateFilters({ page: data.totalPages })
    }
  })

  async function downloadExcel() {
    try {
      const { fileName, size } = await excelExport.start()
      toast.success('Planilha baixada', { description: `${fileName} · ${formatBytes(size)}` })
    } catch (err) {
      if (isAbortError(err)) toast.info('Exportação cancelada')
      else toast.error(err instanceof ApiError ? err.message : 'Não foi possível gerar o Excel.')
    }
  }

  const openCreate = () => navigate(CREATE_PATH, { state: { listSearch: params.toString() } satisfies CreatePageState })
  const products = data?.items ?? []
  const noResults = !isPending && !isError && data?.totalItems === 0
  const emptyCatalog = noResults && !filters.search

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-950">Produtos</h1>
            <p className="mt-1 text-zinc-500">Cadastre, edite e exporte os produtos do catálogo.</p>
          </div>
          <div className="flex gap-2">
            <div className="flex">
              <Tooltip text="Baixa todos os produtos cadastrados em uma planilha .xlsx" kind="description">
                <Button
                  variant="secondary"
                  onClick={downloadExcel}
                  loading={excelExport.exporting}
                  disabled={emptyCatalog}
                  className={`relative min-w-36 overflow-hidden tabular-nums ${excelExport.exporting ? 'rounded-r-none' : ''}`}
                >
                  {!excelExport.exporting && <Download className="size-4 text-zinc-500" aria-hidden />}
                  <span aria-live="polite">{exportLabel(excelExport.progress)}</span>
                  {excelExport.progress?.phase === 'downloading' && excelExport.progress.total && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-brand transition-transform"
                      style={{ transform: `scaleX(${excelExport.progress.received / excelExport.progress.total})` }}
                      aria-hidden
                    />
                  )}
                </Button>
              </Tooltip>
              {excelExport.exporting && (
                <Tooltip text="Cancelar exportação">
                  <Button
                    variant="secondary"
                    size="icon"
                    onClick={excelExport.cancel}
                    className="h-9 w-9 rounded-l-none border-l-0"
                    aria-label="Cancelar exportação"
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </Tooltip>
              )}
            </div>
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden />
              Novo produto
            </Button>
          </div>
        </header>

        <section className="relative overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xs" aria-busy={isFetching}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-zinc-500" aria-hidden />
              <input
                ref={searchInput}
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Escape' || !searchText) return
                  e.preventDefault()
                  clearSearch()
                }}
                placeholder="Buscar por nome…"
                aria-label="Buscar produto por nome"
                aria-keyshortcuts="/"
                maxLength={150}
                className="h-9 w-full rounded-md border border-zinc-300 bg-white pr-9 pl-8.5 shadow-xs placeholder:text-zinc-500 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {searchText ? (
                <Tooltip text="Limpar busca (Esc)">
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Limpar busca"
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </Tooltip>
              ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-zinc-200 bg-zinc-50 px-1.5 font-sans text-[11px] text-zinc-500 sm:block">
                  /
                </kbd>
              )}
            </div>
            <p className="text-zinc-500 tabular-nums" aria-live="polite">
              {data
                ? `${formatInteger(data.totalItems)} ${data.totalItems === 1 ? 'produto' : 'produtos'}${filters.search ? (data.totalItems === 1 ? ' encontrado' : ' encontrados') : ''}`
                : isError
                  ? ''
                  : 'Carregando…'}
            </p>
          </div>

          {showRefreshBar && (
            // An animated indeterminate bar: <progress> cannot hold the sliding inner element.
            <div
              className="absolute inset-x-0 top-[3.75rem] z-10 h-0.5 overflow-hidden"
              role="progressbar"
              aria-label="Atualizando a lista"
            >
              <div className="indeterminate-bar h-full w-1/3 bg-brand/70" />
            </div>
          )}

          {isError ? (
            <EmptyState
              icon={<CloudOff className="size-5" aria-hidden />}
              tone="error"
              title="Não foi possível carregar os produtos"
              description={error instanceof ApiError ? error.message : 'Tente novamente em instantes.'}
              action={
                <Button variant="secondary" onClick={() => refetch()} loading={isFetching}>
                  {!isFetching && <RotateCw className="size-4" aria-hidden />}
                  Tentar novamente
                </Button>
              }
            />
          ) : emptyCatalog ? (
            <EmptyState
              icon={<PackageOpen className="size-5" aria-hidden />}
              title="Nenhum produto cadastrado"
              description="Cadastre o primeiro produto para começar."
              action={
                <Button onClick={openCreate}>
                  <Plus className="size-4" aria-hidden />
                  Novo produto
                </Button>
              }
            />
          ) : noResults ? (
            <EmptyState
              icon={<SearchX className="size-5" aria-hidden />}
              title="Nenhum produto encontrado"
              description={`Nenhum nome contém “${filters.search}”. Confira a grafia ou tente outro termo.`}
              action={
                <Button variant="secondary" onClick={clearSearch}>
                  Limpar busca
                </Button>
              }
            />
          ) : (
            <>
              <ProductsTable
                products={products}
                sort={filters.sort}
                loading={isPending}
                skeletonRows={Math.min(filters.pageSize, 10)}
                onToggleSort={() => updateFilters({ sort: filters.sort === 'asc' ? 'desc' : 'asc', page: 1 })}
                onEdit={setEditing}
                onDelete={setDeleting}
              />
              {data && (
                <Pagination
                  page={filters.page}
                  totalPages={data.totalPages}
                  totalItems={data.totalItems}
                  pageSize={filters.pageSize}
                  onPageChange={(page) => updateFilters({ page })}
                  onPageSizeChange={(pageSize) => updateFilters({ pageSize, page: 1 })}
                  onPageIntent={prefetchPage}
                />
              )}
            </>
          )}
        </section>
      </div>

      <ProductEditModal product={editing} onClose={() => setEditing(null)} onReload={setEditing} />
      <DeleteProductModal product={deleting} onClose={() => setDeleting(null)} />
    </AppLayout>
  )
}

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
  tone?: 'neutral' | 'error'
}

/** Empty, no results and error states share one layout so the page does not jump. */
function EmptyState({ icon, title, description, action, tone = 'neutral' }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center" role={tone === 'error' ? 'alert' : undefined}>
      <div
        className={`mb-4 flex size-10 items-center justify-center rounded-lg border ${
          tone === 'error' ? 'border-red-200 bg-red-50 text-red-600' : 'border-zinc-200 bg-zinc-50 text-zinc-500'
        }`}
      >
        {icon}
      </div>
      <p className="font-medium text-zinc-950">{title}</p>
      <p className="mt-1 max-w-sm text-zinc-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
