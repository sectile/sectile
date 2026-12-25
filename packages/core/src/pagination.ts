import { unwrap } from './result.js'
import type { Result, SectileError } from './shared.js'
import { fail, ok, validateSafeCeiling } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'

export type PaginationControl = 'first-page' | 'previous-page' | 'next-page' | 'last-page'

export type PaginationEvent = PaginationControl
  | { readonly type: 'go-to-page'; readonly page: number }
  | { readonly type: 'set-items-per-page'; readonly itemsPerPage: number }

export type PaginationCommand =
  | { readonly type: 'page-changed'; readonly page: number }
  | { readonly type: 'items-per-page-changed'; readonly itemsPerPage: number }

export type PaginationItem =
  | { readonly type: 'page'; readonly page: number; readonly selected: boolean }
  | { readonly type: 'ellipsis'; readonly side: 'start' | 'end' }
  | {
      readonly type: 'control'
      readonly control: PaginationControl
      readonly targetPage: number
      readonly disabled: boolean
    }

/** The items of the shown page by their place in the list. An unknown total leaves the last one open. */
export type PaginationItemRange =
  | { readonly start: number; readonly end: number; readonly total: number }
  | { readonly start: number; readonly end: null; readonly total: null }

/**
 * How many items a list has, and which of its pages can be reached. The two are independent: a list may be read by
 * number without a total, and one that is read by cursor may tell its total and still offer only the pages it led to.
 */
export interface PaginationModelOptions {
  /** How many items there are, or null when that is unknown. */
  readonly total: number | null
  /** How many pages can be reached. Defaults to all of a total, and to 1 without one. The shown page always counts. */
  readonly pageCount?: number
  /** Whether the last of those pages ends the list. Defaults to whether they hold a known total. */
  readonly ended?: boolean
  /**
   * The earliest page that can be reached going back; defaults to 1. A list that is read by cursor and starts at
   * page 5 has no way to page 4, so only page 1 and the pages from here on are offered, from whichever page.
   */
  readonly firstPage?: number
  readonly itemsPerPage?: number
  readonly siblingCount?: number
  readonly showEdges?: boolean
  readonly showControls?: boolean
}

export interface PaginationModel {
  readonly total: number | null
  /** The pages that can be reached at `itemsPerPage`. */
  readonly pageCount: number
  /** Whether the last of them ends the list. */
  readonly ended: boolean
  /** The earliest page after the first one that can be reached, or 1 when all can. */
  readonly firstPage: number
  readonly itemsPerPage: number
  readonly siblingCount: number
  readonly showEdges: boolean
  readonly showControls: boolean
}

export interface PaginationState {
  readonly page: number
  readonly itemsPerPage: number
}
export interface PaginationUpdate {
  readonly state: PaginationState
  readonly commands: readonly PaginationCommand[]
}

export function createPaginationModel(options: PaginationModelOptions): PaginationModel {
  return unwrap(tryCreatePaginationModel(options))
}

export function tryCreatePaginationModel(options: PaginationModelOptions): Result<PaginationModel> {
  const itemsPerPage = options.itemsPerPage ?? 10
  const siblingCount = options.siblingCount ?? 2
  const { total } = options
  for (const [value, name, minimum] of [
    [total === null ? 0 : total, 'total', 0],
    [itemsPerPage, 'itemsPerPage', 1],
    [siblingCount, 'siblingCount', 0],
  ] as const) {
    const error = validateSafeCeiling(value, name, minimum)
    if (error !== null) return { ok: false, error }
  }
  const pagesOfTotal = total === null ? 1 : pagesOf(total, itemsPerPage)
  const { pageCount = pagesOfTotal, firstPage = 1 } = options
  const { ended = total !== null && pageCount >= pagesOfTotal } = options
  if (!isPage(pageCount, itemsPerPage) || !isPage(firstPage, itemsPerPage) || typeof ended !== 'boolean') {
    return fail('construction', 'invalid-pagination-pages', 'Pagination pageCount and firstPage must be pages whose items have safe positions, and ended must be boolean.', { pageCount, firstPage })
  }
  if (siblingCount > 1_000) {
    return fail(
      'resource-rejection',
      'pagination-sibling-ceiling-exceeded',
      'Pagination siblingCount exceeds its safety ceiling.',
      { siblingCount, ceiling: 1_000 },
    )
  }
  if (options.showEdges !== undefined && typeof options.showEdges !== 'boolean') {
    return fail('construction', 'invalid-pagination-show-edges', 'Pagination showEdges must be boolean.')
  }
  if (options.showControls !== undefined && typeof options.showControls !== 'boolean') {
    return fail('construction', 'invalid-pagination-show-controls', 'Pagination showControls must be boolean.')
  }
  return ok(Object.freeze({
    total,
    pageCount,
    ended,
    firstPage: firstPage === 2 ? 1 : firstPage,
    itemsPerPage,
    siblingCount,
    showEdges: options.showEdges ?? false,
    showControls: options.showControls ?? true,
  }))
}

export function createPaginationState(
  model: PaginationModel,
  page = 1,
  itemsPerPage: number = model.itemsPerPage,
): PaginationState {
  return unwrap(tryCreatePaginationState(model, page, itemsPerPage))
}

export function tryCreatePaginationState(
  model: PaginationModel,
  page = 1,
  itemsPerPage: number = model.itemsPerPage,
): Result<PaginationState> {
  const modelError = validatePaginationModel(model)
  if (modelError !== null) return { ok: false, error: modelError }
  const sizeError = validateSafeCeiling(itemsPerPage, 'itemsPerPage', 1)
  if (sizeError !== null) return { ok: false, error: sizeError }
  const lastPage = lastPageOf(model, itemsPerPage)
  // A page past the known ones is shown before the list has told about it. Only an end rules it out.
  if (!isPage(page, itemsPerPage) || (lastPage !== null && page > lastPage)) {
    return fail(
      'construction',
      'pagination-page-out-of-range',
      'Pagination page must be a safe integer inside the page range.',
      { page, pageCount: derivePageCount(model, itemsPerPage) },
    )
  }
  return ok(Object.freeze({ page, itemsPerPage }))
}

/** The page that takes the place of one past the end of the list, such as after its last items were removed. */
export function clampPaginationPage(model: PaginationModel, page: number, itemsPerPage: number = model.itemsPerPage): number {
  if (validatePaginationModel(model) !== null || !Number.isSafeInteger(page) || !Number.isSafeInteger(itemsPerPage) || itemsPerPage < 1) return page
  return Math.max(1, Math.min(page, lastPageOf(model, itemsPerPage) ?? page))
}

export function applyPaginationEvent(
  model: PaginationModel,
  state: PaginationState,
  event: PaginationEvent,
): Result<PaginationUpdate> {
  const validState = tryCreatePaginationState(model, state.page, state.itemsPerPage)
  if (!validState.ok) return transitionFailure(validState)
  if (!isPaginationEvent(event)) {
    return fail(
      'transition-rejection',
      'invalid-pagination-event',
      'Pagination event must select a page or request a page boundary movement.',
      { event },
    )
  }
  if (typeof event === 'object' && event.type === 'set-items-per-page') {
    const sizeError = validateSafeCeiling(event.itemsPerPage, 'itemsPerPage', 1)
    if (sizeError !== null) return { ok: false, error: { ...sizeError, class: 'transition-rejection' } }
  }
  if (event === 'last-page' && !model.ended) {
    return fail('transition-rejection', 'pagination-end-unknown', 'Pagination has no last page while its end is unknown.')
  }
  const firstPage = reachedFirstPage(model, state.itemsPerPage)
  if (typeof event === 'object' && event.type === 'go-to-page' && event.page > 1 && event.page < firstPage && event.page !== state.page) {
    return fail('transition-rejection', 'pagination-page-unreachable', 'Nothing leads to a page before the first one that can be reached.', { page: event.page, firstPage })
  }
  const nextState = typeof event === 'object' && event.type === 'set-items-per-page'
    ? tryCreatePaginationState(
        model,
        clampPaginationPage(model, pageOfFirstItem(state, event.itemsPerPage), event.itemsPerPage),
        event.itemsPerPage,
      )
    : tryCreatePaginationState(
        model,
        typeof event === 'object' ? event.page
          : event === 'first-page' ? 1
            : event === 'last-page' ? shownPageCount(model, state)
              : event === 'previous-page' ? previousPage(model, state) : nextPage(model, state),
        state.itemsPerPage,
      )
  if (!nextState.ok) return transitionFailure(nextState)
  if (nextState.value.page === state.page && nextState.value.itemsPerPage === state.itemsPerPage) return createMachineUpdate(state)
  const commands: PaginationCommand[] = []
  if (nextState.value.itemsPerPage !== state.itemsPerPage) {
    commands.push({ type: 'items-per-page-changed', itemsPerPage: nextState.value.itemsPerPage })
  }
  if (nextState.value.page !== state.page) commands.push({ type: 'page-changed', page: nextState.value.page })
  return createMachineUpdate(nextState.value, commands)
}

/** The page that keeps the first item of the shown one in view when pages get another size. */
export function pageOfFirstItem(state: PaginationState, itemsPerPage: number): number {
  return Math.floor(((state.page - 1) * state.itemsPerPage) / itemsPerPage) + 1
}

/** Which of the two values an owner holds. It takes a proposed one by handing it back. */
export interface PaginationHeldValues {
  readonly page: boolean
  readonly itemsPerPage: boolean
}

export interface PaginationProposal {
  readonly previous: PaginationState
  readonly proposed: PaginationState
}

/** Whether a proposal moves the page now. A page meant for another size waits until the owner of that size takes it. */
export function movesPaginationPage({ previous, proposed }: PaginationProposal, held: PaginationHeldValues): boolean {
  return previous.page !== proposed.page
    && (held.page || !held.itemsPerPage || previous.itemsPerPage === proposed.itemsPerPage)
}

/** The state a proposal leads to: a value that has an owner stays until the owner hands back another one. */
export function holdPaginationState(
  model: PaginationModel,
  proposal: PaginationProposal,
  held: PaginationHeldValues,
): Result<PaginationState> {
  const { previous, proposed } = proposal
  const itemsPerPage = held.itemsPerPage ? previous.itemsPerPage : proposed.itemsPerPage
  const page = !held.page && movesPaginationPage(proposal, held) ? proposed.page : previous.page
  return tryCreatePaginationState(model, clampPaginationPage(model, page, itemsPerPage), itemsPerPage)
}

/**
 * The state after owners handed values back. A page without an owner keeps its first item in view at the new size, and
 * a page past the end gives way to the last one, whoever owns it. An owner is told when that is not the page it gave.
 */
export function takePaginationValues(
  model: PaginationModel,
  state: PaginationState,
  values: { readonly page?: number; readonly itemsPerPage?: number },
): Result<PaginationState> {
  const { page, itemsPerPage = state.itemsPerPage } = values
  if (page !== undefined && !(page >= 1)) return tryCreatePaginationState(model, page, itemsPerPage)
  return tryCreatePaginationState(model, clampPaginationPage(model, page ?? pageOfFirstItem(state, itemsPerPage), itemsPerPage), itemsPerPage)
}

/** How many pages can be reached, which are all of a list that is read by number and tells its total. */
export function getPaginationPageCount(
  model: PaginationModel,
  state: PaginationState,
): Result<number> {
  const validState = tryCreatePaginationState(model, state.page, state.itemsPerPage)
  return validState.ok
    ? ok(shownPageCount(model, validState.value))
    : transitionFailure(validState)
}

export function getPaginationItems(
  model: PaginationModel,
  state: PaginationState,
): Result<readonly PaginationItem[]> {
  const validState = tryCreatePaginationState(model, state.page, state.itemsPerPage)
  if (!validState.ok) return transitionFailure(validState)
  const pageCount = shownPageCount(model, state)
  const pages = reachablePages(model, state, model.ended || !model.showEdges
    ? getVisiblePages(state.page, pageCount, model.siblingCount, model.showEdges)
    : getOpenPages(state.page, pageCount, model.siblingCount))
  const items: PaginationItem[] = []
  if (model.showControls) {
    const previous = previousPage(model, state)
    items.push(
      control('first-page', 1, state.page === 1),
      control('previous-page', previous, previous === state.page),
    )
  }
  for (const page of pages) {
    items.push(typeof page === 'number'
      ? Object.freeze({ type: 'page', page, selected: page === state.page })
      : Object.freeze({ type: 'ellipsis', side: page }))
  }
  if (model.showControls) {
    const next = nextPage(model, state)
    items.push(control('next-page', next, next === state.page))
    // A list whose end is unknown has no last page to go to.
    if (model.ended) items.push(control('last-page', pageCount, state.page === pageCount))
  }
  return ok(Object.freeze(items))
}

export function getPaginationItemRange(
  model: PaginationModel,
  state: PaginationState,
): Result<PaginationItemRange> {
  const validState = tryCreatePaginationState(model, state.page, state.itemsPerPage)
  if (!validState.ok) return transitionFailure(validState)
  const { total } = model
  const start = (state.page - 1) * state.itemsPerPage + 1
  if (total === 0 && state.page === 1) return ok(Object.freeze({ start: 0, end: 0, total }))
  // A page that can be reached past the total proves the total wrong.
  if (total === null || start > total) return ok(Object.freeze({ start, end: null, total: null }))
  return ok(Object.freeze({ start, end: start + Math.min(state.itemsPerPage, total - start + 1) - 1, total }))
}

type VisiblePage = number | 'start' | 'end'

function getVisiblePages(
  currentPage: number,
  pageCount: number,
  siblingCount: number,
  showEdges: boolean,
): readonly VisiblePage[] {
  const leftSibling = Math.max(currentPage - siblingCount, 1)
  const rightSibling = Math.min(currentPage + siblingCount, pageCount)
  if (!showEdges) {
    const itemCount = siblingCount * 2 + 1
    if (pageCount <= itemCount) return range(1, pageCount)
    if (currentPage <= siblingCount + 1) return range(1, itemCount)
    if (pageCount - currentPage <= siblingCount) return range(pageCount - itemCount + 1, pageCount)
    return range(leftSibling, rightSibling)
  }

  const totalPageNumbers = Math.min(siblingCount * 2 + 5, pageCount)
  const interiorCount = totalPageNumbers - 2
  const showStartEllipsis = leftSibling > 3
    && Math.abs(pageCount - interiorCount) > 2
    && Math.abs(leftSibling - 1) > 2
  const showEndEllipsis = rightSibling < pageCount - 2
    && Math.abs(pageCount - interiorCount) > 2
    && Math.abs(pageCount - rightSibling) > 2

  if (!showStartEllipsis && showEndEllipsis) {
    return [...range(1, interiorCount), 'end', pageCount]
  }
  if (showStartEllipsis && !showEndEllipsis) {
    return [1, 'start', ...range(pageCount - interiorCount + 1, pageCount)]
  }
  if (showStartEllipsis && showEndEllipsis) {
    return [1, 'start', ...range(leftSibling, rightSibling), 'end', pageCount]
  }
  return range(1, pageCount)
}

/**
 * The pages of a list whose end is unknown: the last ellipsis stands for the known pages that are left out and for
 * those that may follow, so it stays until the end is found.
 */
function getOpenPages(currentPage: number, pageCount: number, siblingCount: number): readonly VisiblePage[] {
  const left = currentPage - siblingCount, right = Math.min(currentPage + siblingCount, pageCount)
  return left > 3
    ? [1, 'start', ...range(left, right), 'end']
    : [...range(1, Math.max(right, Math.min(pageCount, siblingCount * 2 + 3))), 'end']
}

/**
 * Leaves out the pages that nothing leads to: those between the first page, which can always be reached, and
 * `firstPage`. An ellipsis stands for them.
 */
function reachablePages(model: PaginationModel, { page, itemsPerPage }: PaginationState, pages: readonly VisiblePage[]): readonly VisiblePage[] {
  const first = reachedFirstPage(model, itemsPerPage)
  if (first === 1) return pages
  const kept = pages.filter((entry) => typeof entry !== 'number' || entry === 1 || entry === page || entry >= first)
  if (!model.showEdges || kept.includes('start')) return kept
  const gap = kept.findIndex((entry, index) => {
    const next = kept[index + 1]
    return typeof entry === 'number' && typeof next === 'number' && next > entry + 1
  })
  return gap < 0 ? kept : [...kept.slice(0, gap + 1), 'start', ...kept.slice(gap + 1)]
}

function previousPage(model: PaginationModel, { page, itemsPerPage }: PaginationState): number {
  return page <= reachedFirstPage(model, itemsPerPage) ? page : page - 1
}

function nextPage(model: PaginationModel, state: PaginationState): number {
  const { page, itemsPerPage } = state
  return page + 1 < reachedFirstPage(model, itemsPerPage) || page >= shownPageCount(model, state) ? page : page + 1
}

function range(start: number, end: number): readonly number[] {
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index)
}

function pagesOf(items: number, itemsPerPage: number): number {
  return Math.max(1, Math.ceil(items / itemsPerPage))
}

/** The pages that can be reached at any page size: those of the model cover the items of their own size. */
function derivePageCount({ total, pageCount, itemsPerPage: ownSize }: PaginationModel, itemsPerPage: number): number {
  return itemsPerPage === ownSize ? pageCount : pagesOf(Math.min(total ?? Number.MAX_SAFE_INTEGER, pageCount * ownSize), itemsPerPage)
}

/** The first page of the reachable run at any page size: one that holds none of the items before it. */
function reachedFirstPage({ firstPage, itemsPerPage: ownSize }: PaginationModel, itemsPerPage: number): number {
  const first = itemsPerPage === ownSize ? firstPage : Math.ceil(((firstPage - 1) * ownSize) / itemsPerPage) + 1
  return first === 2 ? 1 : first
}

/** The page nothing can follow, or null while that is unknown. */
function lastPageOf(model: PaginationModel, itemsPerPage: number): number | null {
  const reached = derivePageCount(model, itemsPerPage)
  if (model.ended) return reached
  return model.total === null ? null : Math.max(reached, pagesOf(model.total, itemsPerPage))
}

function shownPageCount(model: PaginationModel, state: PaginationState): number {
  return Math.max(state.page, derivePageCount(model, state.itemsPerPage))
}

function control(
  controlType: PaginationControl,
  targetPage: number,
  disabled: boolean,
): PaginationItem {
  return Object.freeze({ type: 'control', control: controlType, targetPage, disabled })
}

function validatePaginationModel(model: PaginationModel): SectileError | null {
  if (typeof model !== 'object' || model === null) {
    return {
      class: 'construction',
      code: 'invalid-pagination-model',
      message: 'Pagination model must be an object.',
    }
  }
  if ((model.total !== null && (!Number.isSafeInteger(model.total) || model.total < 0))
    || !Number.isSafeInteger(model.itemsPerPage) || model.itemsPerPage < 1
    || !isPage(model.pageCount, model.itemsPerPage) || !isPage(model.firstPage, model.itemsPerPage)
    || typeof model.ended !== 'boolean'
    || !Number.isSafeInteger(model.siblingCount) || model.siblingCount < 0
    || typeof model.showEdges !== 'boolean' || typeof model.showControls !== 'boolean') {
    return {
      class: 'construction',
      code: 'invalid-pagination-model',
      message: 'Pagination model fields must agree with a valid pagination domain.',
    }
  }
  return null
}

/** Whether a value is a page whose first item has a safe position, which any page of a known total has. */
function isPage(value: unknown, itemsPerPage: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 1 && Number.isSafeInteger(((value as number) - 1) * itemsPerPage + 1)
}

function isPaginationEvent(value: unknown): value is PaginationEvent {
  if (typeof value === 'string') {
    return value === 'first-page' || value === 'previous-page'
      || value === 'next-page' || value === 'last-page'
  }
  if (typeof value !== 'object' || value === null || !('type' in value)) return false
  return value.type === 'go-to-page'
    ? 'page' in value && Number.isSafeInteger(value.page)
    : value.type === 'set-items-per-page'
      && 'itemsPerPage' in value && typeof value.itemsPerPage === 'number'
}

function transitionFailure<T>(result: Result<T>): Result<never> {
  if (result.ok) {
    return fail('internal-invariant', 'unexpected-pagination-success', 'Expected a pagination failure.')
  }
  return { ok: false, error: { ...result.error, class: 'transition-rejection' } }
}
