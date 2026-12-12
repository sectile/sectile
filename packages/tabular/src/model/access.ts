import { tryCreateCollectionWindowState } from '@sectile/core/collection-window'
import { createPaginationModel, tryCreatePaginationState } from '@sectile/core/pagination'
import { fail, ok } from '../foundation.js'
import type {
  TabularAccessState,
  TabularLimits,
  TabularPageCursors,
  TabularPageInfo,
  TabularRequest,
  TabularResult,
  TabularSnapshot,
} from '../tabular.contracts.js'

/** The cursor map of a source that has not answered yet. */
export const EMPTY_PAGE_CURSORS: TabularPageCursors = Object.freeze({
  sourceGeneration: 0,
  queryRevision: 0,
  itemsPerPage: 0,
  active: false,
  entries: Object.freeze([]),
})

interface CursorScope {
  readonly sourceGeneration: number
  readonly queryRevision: number
}

function inCursorScope(cursors: TabularPageCursors, scope: CursorScope, itemsPerPage: number): boolean {
  return cursors.sourceGeneration === scope.sourceGeneration
    && cursors.queryRevision === scope.queryRevision
    && cursors.itemsPerPage === itemsPerPage
}

/**
 * The cursor that reaches a page: null for the first page and for sources that never sent a
 * cursor, undefined when this source pages by cursor and none is known for that page.
 */
export function cursorForPage(
  cursors: TabularPageCursors,
  scope: CursorScope,
  access: { readonly page: number; readonly itemsPerPage: number },
): string | null | undefined {
  if (access.page === 1 || !cursors.active) return null
  if (!inCursorScope(cursors, scope, access.itemsPerPage)) return undefined
  return cursors.entries.find((entry) => entry.page === access.page)?.cursor
}

/**
 * Records the cursors an accepted page response named, keeping at most `maxRetainedCursors` entries
 * and evicting the pages farthest from the one just loaded. A change of source, query or page size
 * starts the map over. Cost: O(maxRetainedCursors) per accepted page response.
 */
export function updatePageCursors(
  cursors: TabularPageCursors,
  request: TabularRequest,
  pageInfo: TabularPageInfo | null,
  limits: Pick<TabularLimits, 'maxRetainedCursors'>,
): TabularPageCursors {
  const access = request.access
  if (access.kind !== 'page') return cursors
  const named = pageInfo !== null && (pageInfo.nextCursor !== undefined || pageInfo.previousCursor !== undefined)
  if (!cursors.active && !named) return cursors
  const scope = { sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision }
  const kept = new Map<number, string>()
  if (inCursorScope(cursors, scope, access.itemsPerPage)) for (const entry of cursors.entries) kept.set(entry.page, entry.cursor)
  if (access.cursor !== null) kept.set(access.page, access.cursor)
  const neighbours = [[access.page + 1, pageInfo?.nextCursor], [access.page - 1, access.page > 1 ? pageInfo?.previousCursor : undefined]] as const
  for (const [page, cursor] of neighbours) {
    if (typeof cursor === 'string') kept.set(page, cursor)
    else if (cursor === null) kept.delete(page)
  }
  const pages = [...kept.keys()].sort((left, right) => left - right)
  while (pages.length > limits.maxRetainedCursors) {
    const farthest = Math.abs(access.page - pages[0]!) >= Math.abs(pages[pages.length - 1]! - access.page) ? 0 : pages.length - 1
    kept.delete(pages[farthest]!)
    pages.splice(farthest, 1)
  }
  return Object.freeze({
    ...scope,
    itemsPerPage: access.itemsPerPage,
    active: true,
    entries: Object.freeze(pages.map((page) => Object.freeze({ page, cursor: kept.get(page)! }))),
  })
}

/** Where a page-access table stands, for pagers: counts only while the source reports them. */
export interface TabularPageNavigation {
  readonly page: number
  readonly itemsPerPage: number
  /** Null while the source reports no total. */
  readonly total: number | null
  readonly pageCount: number | null
  readonly hasPrevious: boolean
  readonly hasNext: boolean
}

/**
 * What a pager may offer. A page is reachable when its number is valid and, for a source that pages
 * by cursor, when a cursor for it is known. Null for window access.
 */
export function getTabularPageNavigation(snapshot: Pick<TabularSnapshot, 'state'>): TabularPageNavigation | null {
  const { accessState, acceptedViewState, pageCursors, sourceGeneration, queryRevision } = snapshot.state
  if (accessState.kind !== 'page') return null
  const { page, itemsPerPage, visibleRowCount } = accessState
  const reachable = (target: number): boolean => cursorForPage(pageCursors, { sourceGeneration, queryRevision }, { page: target, itemsPerPage }) !== undefined
  const pageCount = visibleRowCount === null ? null : Math.max(1, Math.ceil(visibleRowCount / itemsPerPage))
  const view = acceptedViewState.kind === 'none' ? null : acceptedViewState.view
  const reported = view !== null && view.access.kind === 'page' && view.access.page === page ? view.pageInfo?.hasNextPage === true : false
  return Object.freeze({
    page,
    itemsPerPage,
    total: visibleRowCount,
    pageCount,
    hasPrevious: page > 1 && reachable(page - 1),
    hasNext: (pageCount === null ? reported : page < pageCount) && reachable(page + 1),
  })
}

export function deriveSafeTabularPageStart(page: number, itemsPerPage: number): number | null {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(itemsPerPage) || itemsPerPage < 1) return null
  const pageIndex = page - 1
  if (pageIndex > Math.floor(Number.MAX_SAFE_INTEGER / itemsPerPage)) return null
  return pageIndex * itemsPerPage
}

export function canonicalizeTabularAccessState(
  state: TabularAccessState,
): TabularResult<TabularAccessState> {
  if (state === null || typeof state !== 'object' || Array.isArray(state)) {
    return fail('construction', 'invalid-controlled-shape', 'Access state must be an object.')
  }
  try {
    const kind = state.kind
    if (kind === 'window') {
      const windowInput = state.window
      const window = tryCreateCollectionWindowState(windowInput)
      return window.ok
        ? ok(Object.freeze({ kind, window: window.value }))
        : fail('construction', 'invalid-controlled-shape', window.error.message, window.error.details)
    }
    if (kind !== 'page') {
      return fail('construction', 'invalid-controlled-shape', 'Access state kind must be page or window.')
    }
    const page = state.page
    const itemsPerPage = state.itemsPerPage
    const visibleRowCount = state.visibleRowCount
    const currentPagination = state.pagination
    if (!Number.isSafeInteger(page) || page <= 0 || !Number.isSafeInteger(itemsPerPage) || itemsPerPage <= 0) {
      return fail('construction', 'invalid-controlled-shape', 'Page and itemsPerPage must be positive safe integers.')
    }
    if (deriveSafeTabularPageStart(page, itemsPerPage) === null) {
      return fail('construction', 'invalid-controlled-shape', 'Page access must have a safe derived start.')
    }
    if (visibleRowCount === null) {
      return currentPagination === null
        ? ok(Object.freeze({ kind, page, itemsPerPage, visibleRowCount, pagination: null }))
        : fail('construction', 'invalid-controlled-shape', 'Unknown visible row count cannot carry pagination state.')
    }
    if (!Number.isSafeInteger(visibleRowCount) || visibleRowCount < 0) {
      return fail('construction', 'invalid-controlled-shape', 'Visible row count must be null or a non-negative safe integer.')
    }
    const pagination = tryCreatePaginationState(
      createPaginationModel({ total: visibleRowCount, itemsPerPage }),
      page,
      itemsPerPage,
    )
    if (!pagination.ok) {
      return fail('construction', 'invalid-controlled-shape', pagination.error.message, pagination.error.details)
    }
    if (currentPagination === null
      || currentPagination.page !== pagination.value.page
      || currentPagination.itemsPerPage !== pagination.value.itemsPerPage) {
      return fail('construction', 'invalid-controlled-shape', 'Visible row count and pagination state must describe the same page.')
    }
    return ok(Object.freeze({ kind, page, itemsPerPage, visibleRowCount, pagination: pagination.value }))
  } catch {
    return fail('construction', 'invalid-controlled-shape', 'Access state properties must be readable.')
  }
}
