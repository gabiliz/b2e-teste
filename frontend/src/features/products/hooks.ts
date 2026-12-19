import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/lib/api-client'
import { type ExportProgress, productsApi } from './api'
import type { ListFilters, ProductInput } from './types'

export const productKeys = {
  all: ['products'] as const,
  list: (filters: ListFilters) => ['products', 'list', filters] as const,
}

const STALE_TIME_MS = 30_000

export function useProducts(filters: ListFilters) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: ({ signal }) => productsApi.list(filters, signal),
    placeholderData: keepPreviousData, // keeps the current page on screen while the next one loads
    staleTime: STALE_TIME_MS,
  })
}

/**
 * Prefetches a page when the user shows intent (hover or focus on a pagination button).
 * The 100–300 ms between hover and click is usually enough to have it cached.
 */
export function usePrefetchPage(filters: ListFilters) {
  const queryClient = useQueryClient()
  return useCallback(
    (page: number) => {
      const target = { ...filters, page }
      void queryClient.prefetchQuery({
        queryKey: productKeys.list(target),
        queryFn: ({ signal }) => productsApi.list(target, signal),
        staleTime: STALE_TIME_MS,
      })
    },
    [queryClient, filters],
  )
}

/**
 * Invalidating the cache after a change makes the list reload by itself. A 404 or 409
 * also means the list on screen is out of date.
 */
function useInvalidateProducts() {
  const queryClient = useQueryClient()
  const invalidate = () => queryClient.invalidateQueries({ queryKey: productKeys.all })
  return {
    onSuccess: invalidate,
    onError: (error: Error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) void invalidate()
    },
  }
}

/** Lets the form modal know (useIsMutating) that a save is in flight. */
export const saveProductKey = ['products', 'save'] as const

export function useCreateProduct() {
  return useMutation({
    mutationKey: saveProductKey,
    mutationFn: (input: ProductInput) => productsApi.create(input),
    ...useInvalidateProducts(),
  })
}

export function useUpdateProduct() {
  return useMutation({
    mutationKey: saveProductKey,
    mutationFn: ({ id, input, version }: { id: number; input: ProductInput; version: string }) => productsApi.update(id, input, version),
    ...useInvalidateProducts(),
  })
}

export function useDeleteProduct() {
  return useMutation({
    mutationFn: (id: number) => productsApi.remove(id),
    ...useInvalidateProducts(),
  })
}

export function useExportExcel() {
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const controller = useRef<AbortController | null>(null)

  useEffect(() => () => controller.current?.abort(), []) // leaving the page cancels the download

  const start = useCallback(async () => {
    controller.current = new AbortController()
    try {
      return await productsApi.exportExcel(setProgress, controller.current.signal)
    } finally {
      controller.current = null
      setProgress(null)
    }
  }, [])

  const cancel = useCallback(() => controller.current?.abort(), [])

  return { start, cancel, progress, exporting: progress !== null }
}
