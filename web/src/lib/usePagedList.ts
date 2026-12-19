import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from './api'

interface Options {
  /** Cache key, also used to invalidate the list after a change. */
  key: string
  path: string
  /** Name of the array inside the response, e.g. 'jobs'. */
  listKey: string
  filters?: Record<string, string | undefined>
}

type ListResponse<T> = Record<string, unknown> & { totalItems: number } & { [k: string]: T[] | number | unknown }

/**
 * A paginated, searchable list. Changing the search or a filter goes back to
 * page 1, and the previous page stays on screen while the next one loads.
 */
export function usePagedList<T>({ key, path, listKey, filters = {} }: Options) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSizeState] = useState(5)
  const [keyword, setKeywordState] = useState('')

  // Reset to the first page whenever the question changes.
  const filterKey = JSON.stringify(filters)
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    setPage(1)
  }

  const query = useQuery({
    queryKey: [key, { page, pageSize, keyword, filters: filterKey }],
    queryFn: async () => {
      const data = await api.get<ListResponse<T>>(path, { page, limit: pageSize, keyword, ...filters })
      return { items: data[listKey] as T[], totalItems: data.totalItems }
    },
    placeholderData: keepPreviousData,
  })

  return {
    items: query.data?.items ?? [],
    totalItems: query.data?.totalItems ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    page,
    pageSize,
    setPage,
    setPageSize: (size: number) => {
      setPageSizeState(size)
      setPage(1)
    },
    setKeyword: (value: string) => {
      setKeywordState(value)
      setPage(1)
    },
  }
}
