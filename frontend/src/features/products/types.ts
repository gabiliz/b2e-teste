/** Mirror the API DTOs (B2e.Products.Application/Dtos). */
export interface Product {
  id: number
  name: string
  price: number
  /** ISO date in UTC (ends with "Z"). */
  createdAt: string
  /** Row version (base64), sent back on update to detect concurrent edits. */
  version: string
}

export interface ProductInput {
  name: string
  price: number
}

export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

export type SortDirection = 'asc' | 'desc'

export interface ListFilters {
  /** Part of the name; empty returns everything. */
  search: string
  page: number
  pageSize: number
  sort: SortDirection
}

export const PAGE_SIZES = [5, 10, 20, 50] as const
