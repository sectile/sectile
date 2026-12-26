import { tryCreateCollectionWindowState } from '@sectile/core/collection-window'
import {
  applyPageAnswer, applyPageSourceEvent, EMPTY_PAGE_TRAIL, getPageCursor, getPageSourcePagination,
  type PageAnswer, type PagePosition, type PageSourcePagination, type PageTrail,
} from '@sectile/core/page-source'
import { createPaginationModel, createPaginationState, tryCreatePaginationState } from '@sectile/core/pagination'
import { fail, ok } from '../foundation.js'
import type {
  TabularAccessRange,
  TabularAccessState,
  TabularCount,
  TabularLimits,
  TabularPageCursors,
  TabularResult,
  TabularRow,
  TabularSnapshot,
  TabularState,
  TabularView,
} from '../tabular.contracts.js'

type PageAccessState = Extract<TabularAccessState, { readonly kind: 'page' }>
type WindowAccessState = Extract<TabularAccessState, { readonly kind: 'window' }>

const UNKNOWN_COUNT: TabularCount = Object.freeze({ kind: 'unknown' })

/** What is known about the pages of a source that has not answered yet. */
export const EMPTY_PAGE_CURSORS: TabularPageCursors = Object.freeze({
  sourceGeneration: 0,
  queryRevision: 0,
  expansionRevision: 0,
  itemsPerPage: 0,
  ...EMPTY_PAGE_TRAIL,
})

interface CursorScope {
  readonly sourceGeneration: number
  readonly queryRevision: number
}

/** The known pages of this source, query and page size. Another query or size keeps only that the source pages by cursor. */
function trailOf(cursors: TabularPageCursors, scope: CursorScope, itemsPerPage: number): PageTrail {
  if (cursors.sourceGeneration !== scope.sourceGeneration) return EMPTY_PAGE_TRAIL
  const sameQuery = cursors.queryRevision === scope.queryRevision
  if (sameQuery && cursors.itemsPerPage === itemsPerPage) return cursors
  const { active, resized } = cursors
  return { ...EMPTY_PAGE_TRAIL, active, pageCount: sameQuery && resized?.itemsPerPage === itemsPerPage ? resized.pageCount : 1 }
}

/** The known pages with the page that another page size led to. By cursor only the first page of that size is known. */
export function keepLandingPage(cursors: TabularPageCursors, scope: CursorScope, { page, itemsPerPage }: { readonly page: number; readonly itemsPerPage: number }): TabularPageCursors {
  return cursors.active || cursors.itemsPerPage === 0 || cursors.itemsPerPage === itemsPerPage || cursors.resized?.itemsPerPage === itemsPerPage
    || cursors.sourceGeneration !== scope.sourceGeneration || cursors.queryRevision !== scope.queryRevision
    ? cursors
    : Object.freeze({ ...cursors, resized: Object.freeze({ itemsPerPage, pageCount: page }) })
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
  return getPageCursor(trailOf(cursors, scope, access.itemsPerPage), access.page)
}

/** How many leading rows are context-only ancestors, which stand for no position of their own. */
export function leadingContextCount(rows: readonly TabularRow[]): number {
  let count = 0
  while (count < rows.length && (rows[count] as { readonly contextOnly?: boolean }).contextOnly === true) count += 1
  return count
}

/** What an answer tells about its page, in the terms of Core. */
export function pageAnswerOf({ rows, visibleRowCount, pageInfo }: Pick<TabularView, 'rows' | 'visibleRowCount'> & { readonly pageInfo?: TabularView['pageInfo'] }): PageAnswer {
  return {
    count: rows.length - leadingContextCount(rows),
    ...(visibleRowCount.kind === 'known' ? { total: visibleRowCount.value } : {}),
    ...pageInfo,
  }
}

type ViewCounts = Pick<TabularView, 'visibleRowCount' | 'matchingLeafCount'>

/** Refuses the answer for a page that contradicts itself, and settles a count that was taken at another moment than its rows. */
export function checkPageAnswer(
  { page, itemsPerPage, cursor }: Extract<TabularAccessRange, { readonly kind: 'page' }>,
  answer: Pick<TabularView, 'rows' | 'pageInfo'> & ViewCounts,
): TabularResult<ViewCounts> {
  const { visibleRowCount, matchingLeafCount } = answer
  const trail = cursor === null ? EMPTY_PAGE_TRAIL : { ...EMPTY_PAGE_TRAIL, active: true, entries: [{ page, cursor }] }
  const read = applyPageAnswer({ page, itemsPerPage, total: null, trail }, pageAnswerOf(answer))
  if (!read.ok) return fail('transition-rejection', 'response-envelope-mismatch', read.error.message, read.error.details)
  const { total } = read.value.position
  if (visibleRowCount.kind === 'unknown' || total === null || total === visibleRowCount.value) return ok({ visibleRowCount, matchingLeafCount })
  const settled = knownCount(total)
  return ok({ visibleRowCount: settled, matchingLeafCount: sameCount(matchingLeafCount, visibleRowCount) ? settled : matchingLeafCount })
}

/** Where a table of pages is after an answer. */
export interface TabularPageReading {
  readonly accessState: TabularAccessState
  readonly pageCursors: TabularPageCursors
  /** The counts of the view, as far as this answer and the ones before it tell them. */
  readonly counts: ViewCounts
  /** Whether the source does not have the page. The one of `accessState` is to be read in its place. */
  readonly redirected: boolean
}

/**
 * Reads the answer for a page by Core's rule for pages, which a list and a table share. What an earlier answer of the
 * same query told still holds where this one does not tell it. Cost: O(rows + maxRetainedCursors).
 */
export function readPageAnswer(
  state: Pick<TabularState, 'accessState' | 'pageCursors' | 'query'>,
  view: TabularView,
  limits: Pick<TabularLimits, 'maxRetainedCursors'>,
): TabularResult<TabularPageReading> {
  const { access, sourceGeneration, queryRevision, expansionRevision } = view
  if (access.kind !== 'page') return fail('transition-rejection', 'response-envelope-mismatch', 'A page answer needs page access.')
  const { page, itemsPerPage } = access
  const { accessState, pageCursors: known } = state
  const trail = trailOf(known, view, itemsPerPage)
  // Another expansion puts other rows on the pages, so only the way to them is kept.
  const sameRows = known.itemsPerPage !== 0 && known.sourceGeneration === sourceGeneration
    && known.queryRevision === queryRevision && known.expansionRevision === expansionRevision
  const read = applyPageAnswer({
    page, itemsPerPage,
    total: sameRows && accessState.kind === 'page' ? accessState.visibleRowCount : null,
    trail: sameRows ? trail : { ...trail, pageCount: 1, ended: false, emptyPage: null },
  }, pageAnswerOf(view), { maxCursors: limits.maxRetainedCursors })
  if (!read.ok) return fail('transition-rejection', 'response-envelope-mismatch', read.error.message, read.error.details)
  const { position, redirected } = read.value
  const settled = pageAccessState(position.page, itemsPerPage, position.total)
  return ok({
    accessState: accessState.kind === 'page' && accessState.visibleRowCount === settled.visibleRowCount && sameTabularAccess(accessState, settled) ? accessState : settled,
    pageCursors: Object.freeze({ sourceGeneration, queryRevision, expansionRevision, itemsPerPage, ...position.trail }),
    counts: settleCounts(view, position.total, state.query.groups.length > 0),
    redirected,
  })
}

/** A flat table shows every row that matches, so one count tells the other. A whole table without a closed group shows them too. */
function settleCounts(view: TabularView, total: number | null, grouped: boolean): ViewCounts {
  const visibleRowCount = total === null ? UNKNOWN_COUNT : knownCount(total)
  const { matchingLeafCount: told, rows } = view
  const leaves = countLeaves(rows)
  if (!grouped && leaves === rows.length) {
    return { visibleRowCount, matchingLeafCount: told.kind === 'unknown' || sameCount(told, view.visibleRowCount) ? visibleRowCount : told }
  }
  return { visibleRowCount, matchingLeafCount: told.kind === 'unknown' && total === rows.length && hasNoClosedGroup(rows) ? knownCount(leaves) : told }
}

function knownCount(value: number): TabularCount {
  return Object.freeze({ kind: 'known', value })
}

export function countLeaves(rows: readonly { readonly kind?: string | undefined }[]): number {
  let count = 0
  for (const row of rows) if (row.kind !== 'group') count += 1
  return count
}

/** A closed group holds rows that are not among these. */
export function hasNoClosedGroup(rows: readonly { readonly kind?: string | undefined; readonly expanded?: boolean }[]): boolean {
  return rows.every((row) => row.kind !== 'group' || row.expanded === true)
}

export function sameCount(left: TabularCount, right: TabularCount): boolean {
  return left.kind === 'known' ? right.kind === 'known' && left.value === right.value : right.kind === 'unknown'
}

/** A page of a list, with the pagination a known count gives. The page must lie within that count. */
export function pageAccessState(page: number, itemsPerPage: number, visibleRowCount: number | null): PageAccessState {
  return Object.freeze({
    kind: 'page', page, itemsPerPage, visibleRowCount,
    pagination: visibleRowCount === null ? null : createPaginationState(createPaginationModel({ total: visibleRowCount, itemsPerPage }), page),
  })
}

const fullSizes = new WeakMap<WindowAccessState, number>()

/** A window that shows `size` rows where there are enough of them. Core cuts a window to the rows there are, so the size is kept beside it. */
function windowAccessState(window: WindowAccessState['window']): WindowAccessState {
  const { start, size, total } = window
  const access: WindowAccessState = Object.freeze({ kind: 'window', window: Object.freeze({ ...window, size: total === null ? size : Math.min(size, total - start) }) })
  if (access.window.size < size) fullSizes.set(access, size)
  return access
}

function fullSizeOf(access: WindowAccessState): number {
  return fullSizes.get(access) ?? access.window.size
}

/** The window without the request that Core added to it, once that request is answered, failed or needs no answer. */
export function settleWindowRequest(access: TabularAccessState): TabularAccessState {
  return access.kind === 'window' && access.window.pending !== null
    ? windowAccessState({ ...access.window, size: fullSizeOf(access), pending: null })
    : access
}

/** Whether two access states ask a source for the same rows. The count beside them is what the source told, not a wish. */
export function sameTabularAccess(left: TabularAccessState, right: TabularAccessState): boolean {
  if (left === right) return true
  if (left.kind === 'page') return right.kind === 'page' && left.page === right.page && left.itemsPerPage === right.itemsPerPage
  if (right.kind === 'page') return false
  const former = left.window
  const next = right.window
  return former.start === next.start && fullSizeOf(left) === fullSizeOf(right)
    && former.revision === next.revision && former.requestGeneration === next.requestGeneration
    && former.pending?.direction === next.pending?.direction && former.pending?.anchor === next.pending?.anchor
}

/** The access without the count, which another query leaves unknown. */
export function forgetTabularCount(access: TabularAccessState): TabularAccessState {
  if (access.kind === 'page') return access.visibleRowCount === null ? access : pageAccessState(access.page, access.itemsPerPage, null)
  return access.window.total === null ? access : windowAccessState({ ...access.window, size: fullSizeOf(access), total: null })
}

/**
 * Takes the rows an owner or an event asks for and keeps the count that the source told. Rows past that count are
 * asked for without it, because the source may have more by now. A window that ends with the list may have been cut
 * there, so it goes on showing as many rows as before. A request of Core that was answered is not asked again.
 */
export function takeTabularAccess(current: TabularAccessState, given: TabularAccessState): TabularAccessState {
  if (given.kind === 'page') {
    const total = (current.kind === 'page' ? current.visibleRowCount : null) ?? given.visibleRowCount
    const { page, itemsPerPage } = given
    return pageAccessState(page, itemsPerPage, total !== null && page <= Math.max(1, Math.ceil(total / itemsPerPage)) ? total : null)
  }
  const { window } = given
  const { start, size } = window
  const held = current.kind === 'window' ? current.window : null
  const total = held?.total ?? window.total
  return windowAccessState({
    ...window,
    size: current.kind === 'window' && window.total !== null && start + size === window.total ? Math.max(size, fullSizeOf(current)) : size,
    total: total === null || start > total || (start === total && size > 0 && total > 0) ? null : total,
    pending: held !== null && held.pending === null && held.requestGeneration === window.requestGeneration ? null : window.pending,
  })
}

/** The access without the count of a window, for rows that are read anew. The pages of a table decide it by their own rule. */
export function forgetWindowCount(access: TabularAccessState): TabularAccessState {
  return access.kind === 'window' ? forgetTabularCount(access) : access
}

/**
 * Takes the count that an answer settled into a window. A window past the end of the rows goes back to the last ones,
 * and to the start when an empty answer only says that they end before it.
 */
export function settleWindowAccess(
  access: WindowAccessState,
  answer: Pick<TabularView, 'access' | 'rows'>,
  { visibleRowCount }: Pick<TabularView, 'visibleRowCount'>,
): WindowAccessState {
  const { window } = access
  const { start } = window
  const size = fullSizeOf(access)
  let next = start
  const total = visibleRowCount.kind === 'known' ? visibleRowCount.value : null
  if (total !== null) next = start >= total && total > 0 && size > 0 ? Math.max(0, total - size) : Math.min(start, total)
  else if (answer.access.kind === 'window' && answer.access.start > 0 && start >= answer.access.start && answer.rows.length === leadingContextCount(answer.rows)) next = 0
  return next === start && total === window.total ? access : windowAccessState({ ...window, start: next, size, total })
}

function pagePositionOf(state: Pick<TabularState, 'pageCursors' | 'sourceGeneration' | 'queryRevision'>, access: PageAccessState): PagePosition {
  const { page, itemsPerPage, visibleRowCount: total } = access
  return { page, itemsPerPage, total, trail: trailOf(state.pageCursors, state, itemsPerPage) }
}

/** Moves a page access by Core's rules for pages. The count stays, because the query is the same. */
export function applyPageEvent(
  state: Pick<TabularState, 'accessState' | 'pageCursors' | 'sourceGeneration' | 'queryRevision'>,
  event: { readonly type: 'set-page'; readonly page: number } | { readonly type: 'set-items-per-page'; readonly itemsPerPage: number },
  limits: Pick<TabularLimits, 'maxRows'>,
): TabularResult<TabularAccessState> {
  const { accessState } = state
  if (accessState.kind !== 'page') return fail('transition-rejection', 'invalid-data-table-event', 'A page event needs page access.')
  if (event.type === 'set-items-per-page' && event.itemsPerPage > limits.maxRows) return pageTooLarge(event.itemsPerPage, limits.maxRows)
  const position = pagePositionOf(state, accessState)
  const moved = applyPageSourceEvent({ ...position, generation: 0, arrived: position }, event.type === 'set-page' ? { type: 'go-to-page', page: event.page } : event)
  if (!moved.ok) {
    const code = moved.error.code === 'page-cursor-unknown' ? 'cursor-unavailable' : 'invalid-data-table-event'
    return fail('transition-rejection', code, moved.error.message, moved.error.details)
  }
  const { page, itemsPerPage, total } = moved.value.state
  return ok(page === accessState.page && itemsPerPage === accessState.itemsPerPage ? accessState : pageAccessState(page, itemsPerPage, total))
}

/**
 * The page whose rows a table still shows, for a move to another page that is given up. Null when the query, the
 * expansion or the source changed too, because the page of another list means nothing here.
 */
export function getShownPageAccess(state: TabularState): TabularAccessState | null {
  const { acceptedViewState, accessState } = state
  if (acceptedViewState.kind === 'none' || accessState.kind !== 'page') return null
  const { access, visibleRowCount, sourceGeneration, queryRevision, expansionRevision } = acceptedViewState.view
  if (access.kind !== 'page' || sourceGeneration !== state.sourceGeneration || queryRevision !== state.queryRevision || expansionRevision !== state.expansionRevision
    || (access.page === accessState.page && access.itemsPerPage === accessState.itemsPerPage)) return null
  return pageAccessState(access.page, access.itemsPerPage, visibleRowCount.kind === 'known' ? visibleRowCount.value : null)
}

/** Where a page-access table stands, which is also what a pager is made from. The total is null while none is known. */
export interface TabularPageNavigation extends PageSourcePagination {
  readonly page: number
  readonly hasPrevious: boolean
  readonly hasNext: boolean
}

/**
 * What a pager may offer: every page of a known total, and otherwise the pages from `firstPage` to `pageCount` that
 * are known so far, where `ended` says whether the last of them is the last page. A source that pages by cursor
 * reaches a page only by a cursor it was given. Null for window access.
 */
export function getTabularPageNavigation(snapshot: Pick<TabularSnapshot, 'state'>): TabularPageNavigation | null {
  const { accessState } = snapshot.state
  if (accessState.kind !== 'page') return null
  const { page } = accessState
  const pages = getPageSourcePagination(pagePositionOf(snapshot.state, accessState))
  return Object.freeze({ page, ...pages, hasPrevious: page > pages.firstPage, hasNext: page < pages.pageCount })
}

export function deriveSafeTabularPageStart(page: number, itemsPerPage: number): number | null {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(itemsPerPage) || itemsPerPage < 1) return null
  const pageIndex = page - 1
  if (pageIndex > Math.floor(Number.MAX_SAFE_INTEGER / itemsPerPage)) return null
  return pageIndex * itemsPerPage
}

/** An answer may not hold more rows than the ceiling, so a larger page could never be filled. */
function pageTooLarge(itemsPerPage: number, ceiling: number): TabularResult<never> {
  return fail('resource-rejection', 'row-ceiling-exceeded', 'A page cannot hold more rows than one answer may.', { actual: itemsPerPage, ceiling })
}

export function canonicalizeTabularAccessState(
  state: TabularAccessState,
  limits: Pick<TabularLimits, 'maxRows'>,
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
    if (itemsPerPage > limits.maxRows) return pageTooLarge(itemsPerPage, limits.maxRows)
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
