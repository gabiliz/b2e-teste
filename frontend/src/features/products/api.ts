import { ApiError, apiFetch, apiJson } from '@/lib/api-client'
import type { ListFilters, PagedResult, Product, ProductInput } from './types'

const XLSX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export type ExportProgress =
  | { phase: 'generating' } // the API is building the file
  | { phase: 'downloading'; received: number; total: number | null }

export const productsApi = {
  list({ search, page, pageSize, sort }: ListFilters, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort })
    if (search) params.set('search', search)
    return apiJson<PagedResult<Product>>(`/api/products?${params}`, { signal })
  },

  get(id: number) {
    return apiJson<Product>(`/api/products/${id}`)
  },

  create(input: ProductInput) {
    return apiJson<Product>('/api/products', { method: 'POST', body: JSON.stringify(input) })
  },

  /** Sends the version that was loaded: the API answers 409 if someone saved in between. */
  update(id: number, input: ProductInput, version: string) {
    return apiJson<Product>(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify({ ...input, version }) })
  },

  async remove(id: number) {
    await apiFetch(`/api/products/${id}`, { method: 'DELETE' })
  },

  /**
   * Streams the .xlsx to report progress. Uses fetch (not an <a href>) to send the token,
   * and no timeout, since large catalogs on slow connections can take a while.
   */
  async exportExcel(onProgress: (p: ExportProgress) => void, signal: AbortSignal) {
    onProgress({ phase: 'generating' })
    const response = await apiFetch('/api/products/export', { signal, timeoutMs: null })

    const total = Number(response.headers.get('Content-Length')) || null
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let received = 0

    // Cancelling stops reading right away instead of waiting for the next chunk.
    if (!response.body) throw new ApiError(0, 'A API não devolveu o arquivo. Tente novamente.')
    const reader = response.body.getReader()
    const stopReading = () => void reader.cancel(signal.reason)
    signal.addEventListener('abort', stopReading, { once: true })
    try {
      for (;;) {
        // Chunks of one stream arrive in order: reading them one at a time is the point.
        const { done, value } = await reader.read()
        signal.throwIfAborted()
        if (done) break
        chunks.push(value)
        received += value.length
        onProgress({ phase: 'downloading', received, total })
      }
    } finally {
      signal.removeEventListener('abort', stopReading)
    }

    const disposition = response.headers.get('Content-Disposition') ?? ''
    const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? 'produtos.xlsx'

    const url = URL.createObjectURL(new Blob(chunks, { type: XLSX_MIME_TYPE }))
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    // Revoked later: Safari cancels the download if the URL disappears immediately.
    setTimeout(() => URL.revokeObjectURL(url), 1000)

    return { fileName, size: received }
  },
}
