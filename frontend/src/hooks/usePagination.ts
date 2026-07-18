import { useState, useCallback, useMemo } from 'react'

interface PaginationState {
  page: number
  pageSize: number
}

export function usePagination(defaultPageSize = 50) {
  const [state, setState] = useState<PaginationState>({
    page: 1,
    pageSize: defaultPageSize,
  })

  const setPage = useCallback((page: number) => {
    setState((prev) => ({ ...prev, page }))
  }, [])

  const setPageSize = useCallback((pageSize: number) => {
    setState({ page: 1, pageSize })
  }, [])

  const offset = useMemo(() => (state.page - 1) * state.pageSize, [state.page, state.pageSize])

  return {
    page: state.page,
    pageSize: state.pageSize,
    offset,
    setPage,
    setPageSize,
  }
}
