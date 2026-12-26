import { unwrap } from './result.js'
import type { Result } from './shared.js'
import { fail, ok, rejectTransition, validateSafeCeiling } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import {
  applyPaginationEvent, clampPaginationPage, createPaginationModel, createPaginationState, pageOfFirstItem,
  tryCreatePaginationModel, tryCreatePaginationState,
} from './pagination.js'

/** The cursors kept for the pages of one list. Going back further starts over at the first page. */
const MAX_CURSORS = 64

/** What the answers for single pages have told about the list they belong to. */
export interface PageTrail {
  /** True once an answer carried a cursor; from then on a page needs its cursor. */
  readonly active: boolean
  /** The cursors kept, ascending by page. The first page never needs one. */
  readonly entries: readonly { readonly page: number; readonly cursor: string }[]
  /** How many pages are known to exist. */
  readonly pageCount: number
  /** Whether no page can be read after the last of them. */
  readonly ended: boolean
  /**
   * Whether the place of an item follows from its page: every page that others follow was full, and in a list that is
   * read by cursor no answer told another total since.
   */
  readonly even: boolean
  /**
   * The page that was found empty just before, with the cursor that led to it. An answer for the page before it that
   * still names this one tells of nothing more. Any other answer clears it.
   */
  readonly emptyPage: { readonly page: number; readonly cursor: string | null } | null
}

export const EMPTY_PAGE_TRAIL: PageTrail = Object.freeze({
  active: false, entries: Object.freeze([]), pageCount: 1, ended: false, even: true, emptyPage: null,
})

/** Where a list is, and what its answers have told so far. */
export interface PagePosition {
  readonly page: number
  readonly itemsPerPage: number
  /** How many items the list has, as the server told it or as its end showed. Null while neither is known. */
  readonly total: number | null
  readonly trail: PageTrail
}

/** What a server is asked for: one page, and the cursor that leads to it where the list is read by cursor. */
export interface PageRequest {
  readonly page: number
  readonly itemsPerPage: number
  readonly cursor: string | null
}

/**
 * What a server tells about the list beside the items of a page. It gives what it knows: a total, a cursor, or whether
 * a page follows. Without any of it no page follows, unless the list is read by number and an earlier page told a
 * total that says so.
 */
export interface PageAnswer {
  /** How many items the page holds. In a list that is read by number every page but the last is full. */
  readonly count: number
  /** How many items the whole list has. An answer that leaves it out keeps what is known, as long as it agrees. */
  readonly total?: number | undefined
  /** The cursor of the next page, or null when none follows. Leave it out for a list that is read by page number. */
  readonly nextCursor?: string | null | undefined
  readonly previousCursor?: string | null | undefined
  /** Whether a page follows. A cursor beside `false`, such as the one of the last item, leads nowhere. */
  readonly hasNextPage?: boolean | undefined
}

/** A list that is read page by page. */
export interface PageSourceState extends PagePosition {
  /** Counts the moves of the list. An answer names the one it was asked for, so one the list has left is refused. */
  readonly generation: number
  /**
   * Where the list was when its last page arrived, which is where a canceled move goes back to. Null until this source
   * answered: then a cancel leaves the list where it is, and a later request asks for the same page.
   */
  readonly arrived: PagePosition | null
}

export interface PageSourceStateInput {
  readonly page?: number
  readonly itemsPerPage?: number
  /** The cursor of the `page` to start with, such as one from an address. The first page has none. */
  readonly cursor?: string | null
}

export type PageSourceEvent =
  | { readonly type: 'go-to-page'; readonly page: number }
  | { readonly type: 'set-items-per-page'; readonly itemsPerPage: number }
  /** The same source answers another list: its filters or its order changed. */
  | { readonly type: 'restart' }
  /** Another source: nothing that is known holds for it, and there is no page to go back to. */
  | { readonly type: 'replace-source' }
  /** Gives up the page that is awaited. */
  | { readonly type: 'cancel' }
  | { readonly type: 'receive-page'; readonly generation: number; readonly answer: PageAnswer }

/** A page to read. After `receive-page` it stands for the received one, which the list does not have. */
export interface PageSourceCommand {
  readonly type: 'request-page'
  readonly generation: number
  readonly request: PageRequest
}

export type PageSourceUpdate = MachineUpdate<PageSourceState, PageSourceCommand>

export function createPageSourceState(input: PageSourceStateInput = {}): PageSourceState {
  return unwrap(tryCreatePageSourceState(input))
}

export function tryCreatePageSourceState({ page = 1, itemsPerPage = 10, cursor = null }: PageSourceStateInput = {}): Result<PageSourceState> {
  const model = tryCreatePaginationModel({ total: null, itemsPerPage })
  if (!model.ok) return model
  const start = tryCreatePaginationState(model.value, page)
  if (!start.ok) return start
  if (!isCursor(cursor) || (cursor !== null && page === 1)) {
    return fail('construction', 'invalid-page-cursor', 'The cursor of a page must be text or null, and it needs the page it leads to, which is not the first one.', { page, cursor })
  }
  const position = createPosition(page, model.value.itemsPerPage, null, cursor === null
    ? EMPTY_PAGE_TRAIL
    // Nothing is known of the pages before this one, so its number is no place.
    : Object.freeze({ ...startTrail(true), entries: Object.freeze([Object.freeze({ page, cursor })]), even: false }))
  return ok(createState(position, 0, null))
}

/**
 * The cursor that reaches a page: null for the first page and for a list that is read by page number, undefined when
 * the list is read by cursor and none is known for that page.
 */
export function getPageCursor(trail: Pick<PageTrail, 'active' | 'entries'>, page: number): string | null | undefined {
  if (page === 1 || !trail.active) return null
  return trail.entries.find((entry) => entry.page === page)?.cursor
}

/** The request that reads the page the list is on, also to read it again. */
export function getPageRequest({ page, itemsPerPage, trail }: PagePosition): PageRequest {
  return Object.freeze({ page, itemsPerPage, cursor: getPageCursor(trail, page) ?? null })
}

/** What a pagination model of the list is made from. */
export interface PageSourcePagination {
  readonly itemsPerPage: number
  readonly total: number | null
  readonly firstPage: number
  readonly pageCount: number
  readonly ended: boolean
}

/**
 * The pages a pager may offer: all of a known total for a list that is read by page number, those that are known so
 * far without one, and for a list that is read by cursor those that neighbouring cursors lead to.
 * Cost: O(cursors kept).
 */
export function getPageSourcePagination({ page, itemsPerPage, total, trail }: PagePosition): PageSourcePagination {
  const { active, entries, pageCount, ended, even } = trail
  if (!active) {
    return Object.freeze(total === null
      ? { itemsPerPage, total, firstPage: 1, pageCount: Math.max(page, pageCount), ended }
      : { itemsPerPage, total, firstPage: 1, pageCount: pagesOf(total, itemsPerPage), ended: true })
  }
  let first = page, last = page
  for (const entry of entries) if (entry.page === last + 1) last = entry.page
  for (let index = entries.length - 1; index >= 0; index -= 1) if (entries[index]!.page === first - 1) first -= 1
  return Object.freeze({
    itemsPerPage, total, firstPage: first === 2 ? 1 : first, pageCount: last,
    ended: (ended && last === pageCount) || (even && total !== null && last >= pagesOf(total, itemsPerPage)),
  })
}

export interface PageAnswerOptions {
  /** How many cursors to keep; 64 when left out. Those of the pages farthest from the one that was read go first. */
  readonly maxCursors?: number
}

/** Where a list is after an answer. */
export interface PageArrival {
  readonly position: PagePosition
  /** Whether the list does not have the page that was read. The page of `position` is to be read in its place. */
  readonly redirected: boolean
}

/**
 * Reads the answer for the page a list is on. It is the one rule for lists and tables alike:
 *
 * - An answer that contradicts itself is refused, such as a page that is not full although its own total goes on after it.
 * - A list that is read by cursor goes on where its answers say so. Its page numbers only count the steps that led there,
 *   so items that came or left on the pages before change neither its total nor the way on, and its pages need not be full.
 * - A last page ends the list where its items end. A server counts the total at another moment than it reads the items,
 *   so the two may differ by what was added or removed in between.
 * - An answer that says that a page follows is right about it, also beside a total that ends with this one. A server that
 *   stops counting somewhere tells that, so the total is unknown then.
 * - An answer that contradicts what an earlier one told is right, so a total that no longer agrees is dropped.
 * - The end of the list tells its total when the pages before were full.
 * - An empty page past the end gives way to the last page a total names, else to the page before it when an answer had
 *   told of it, else to the first page. Without a total nothing else is known any more, so a list that shrank by many
 *   pages starts over after one step instead of asking for each of them. A redirect leads to a lower page, so reading
 *   ends. That page ends the list although it names the empty one again, as servers do that only see that it is full.
 * - A list that is read by cursor answers a request without one with its first page, so a later page that was asked for
 *   by its number alone gives way to the first one too.
 *
 * Cost: O(cursors kept).
 */
export function applyPageAnswer(position: PagePosition, answer: PageAnswer, { maxCursors = MAX_CURSORS }: PageAnswerOptions = {}): Result<PageArrival> {
  const { page, itemsPerPage, trail, total: former } = position
  const { count, previousCursor, hasNextPage } = answer
  const limit = validateSafeCeiling(maxCursors, 'maxCursors')
  if (limit !== null) return { ok: false, error: limit }
  if (!Number.isSafeInteger(count) || count < 0 || count > itemsPerPage) {
    return refuseAnswer('A page answer must hold at most as many items as were asked for.', { count, itemsPerPage })
  }
  if (answer.total !== undefined && (!Number.isSafeInteger(answer.total) || answer.total < 0)) {
    return refuseAnswer('The total of a page answer must be a non-negative safe integer.', { total: answer.total })
  }
  if (!isCursor(answer.nextCursor ?? null) || !isCursor(previousCursor ?? null) || (hasNextPage !== undefined && typeof hasNextPage !== 'boolean')) {
    return refuseAnswer('The cursors of a page answer must be text or null, and hasNextPage must be boolean.', { nextCursor: answer.nextCursor, previousCursor, hasNextPage })
  }

  const before = (page - 1) * itemsPerPage
  const end = page * itemsPerPage
  const counted = before + count
  const { cursor } = getPageRequest(position)
  const carriesCursor = answer.nextCursor !== undefined || previousCursor !== undefined
  const active = trail.active || carriesCursor
  if (carriesCursor && page > 1 && cursor === null) {
    return ok(redirectTo(createPosition(1, itemsPerPage, answer.total ?? former, startTrail(true))))
  }
  // The page after this one was read just before and held nothing, so an answer that leads there again ends the list.
  const { emptyPage } = trail
  const last = emptyPage !== null && emptyPage.page === page + 1 && emptyPage.cursor === (answer.nextCursor ?? null)
  const told = answer.total === undefined ? undefined
    : active ? Math.max(answer.total, trail.even && count > 0 ? counted : count)
    : answer.total > end && !last ? answer.total
    : count === 0 ? Math.min(answer.total, before) : counted

  // By cursor a page number only counts steps. It names a place while the pages before were full and no answer told of a change.
  const steady = trail.even && (!active || told === undefined || former === null || told === former || answer.total === former)
  const placed = steady || page === 1
  // Whether the total ends with this page although the answer says that another one follows.
  const uncounted = hasNextPage === true && !last && told !== undefined && counted >= told && (placed || !active)
  // What the answer itself says about a next page. A list that is read by cursor names the next one if there is any,
  // and some servers name one after the last page too, which only a total can tell.
  const claim = last ? false : hasNextPage ?? (answer.nextCursor !== undefined
    ? answer.nextCursor !== null && !(placed && told !== undefined && counted >= told)
    : active ? told !== undefined && count === itemsPerPage && end < told : undefined)
  const itemsWithin = (total: number): number => Math.max(0, Math.min(itemsPerPage, total - before))
  if (!active && told !== undefined && count !== (uncounted ? itemsPerPage : itemsWithin(told))) {
    return fail('transition-rejection', 'inconsistent-page-answer', 'A page answer must hold as many items as its own total leaves for the page.', { page, itemsPerPage, count, total: answer.total })
  }
  const agrees = former !== null && (active
    ? !placed || (claim === true ? counted < former : counted === former)
    : count === itemsWithin(former) && (claim === undefined || claim === end < former))
  const known = uncounted ? null : told ?? (agrees ? former : null)
  // A total proves the pages of a list that is read by number. By cursor only the way there leads to a page.
  const goesOn = active || known === null ? claim === true : end < known
  const nextCursor = goesOn ? answer.nextCursor : active ? null : undefined
  if (goesOn && active && typeof nextCursor !== 'string') {
    return refuseAnswer('An answer that carries cursors must name the one of the page that follows. Leave the cursors out for a list that is read by page number.', { nextCursor: answer.nextCursor, previousCursor, hasNextPage, total: known })
  }
  if (goesOn && !Number.isSafeInteger(end + 1)) {
    return refuseAnswer('The items of the page that follows must have safe positions.', { page, itemsPerPage })
  }

  if (count === 0 && page > 1 && !goesOn) {
    const lastPage = known === null ? null : Math.min(page - 1, pagesOf(known, itemsPerPage))
    const remaining = lastPage ?? page - 1
    const entries = Object.freeze(trail.entries.filter((entry) => entry.page <= remaining))
    const reachable = (lastPage !== null || trail.pageCount >= page) && getPageCursor({ active, entries }, remaining) !== undefined
    const target = reachable ? remaining : 1
    return ok(redirectTo(createPosition(target, itemsPerPage, known, Object.freeze({
      active, entries, pageCount: lastPage ?? 1, ended: lastPage !== null, even: steady,
      emptyPage: target === page - 1 ? Object.freeze({ page, cursor }) : null,
    }))))
  }

  const full = count === itemsPerPage || !goesOn
  const total = known ?? (goesOn || !placed || !Number.isSafeInteger(counted) ? null : counted)
  const lastPage = !goesOn ? page : total === null || !placed || !full ? Infinity : Math.max(page + 1, pagesOf(total, itemsPerPage))
  const entries = active ? extendCursors(trail.entries, { page, cursor, nextCursor, previousCursor, lastPage }, maxCursors) : trail.entries
  return ok(Object.freeze({
    redirected: false,
    position: createPosition(page, itemsPerPage, total, Object.freeze({
      active,
      entries,
      pageCount: goesOn ? Math.min(lastPage, Math.max(trail.pageCount, page + 1)) : page,
      // An end that was found earlier stays while the list still goes on towards it and counts the same.
      ended: !goesOn || (trail.ended && page < trail.pageCount && total === former),
      // The first page has its place. The later ones have theirs again when none of the cursors is from before a change.
      even: full && (steady || (page === 1 && entries.length < 2)),
      emptyPage: null,
    })),
  }))
}

interface PageNeighbours {
  readonly page: number
  readonly cursor: string | null
  readonly nextCursor: string | null | undefined
  readonly previousCursor: string | null | undefined
  /** The last page the list can have. */
  readonly lastPage: number
}

function extendCursors(entries: PageTrail['entries'], { page, cursor, nextCursor, previousCursor, lastPage }: PageNeighbours, limit: number): PageTrail['entries'] {
  const kept = new Map<number, string>()
  for (const entry of entries) if (entry.page <= lastPage) kept.set(entry.page, entry.cursor)
  if (cursor !== null) kept.set(page, cursor)
  for (const [neighbour, next] of [[page + 1, nextCursor], [page - 1, page > 1 ? previousCursor : undefined]] as const) {
    if (typeof next === 'string') kept.set(neighbour, next)
    else if (next === null) kept.delete(neighbour)
  }
  const pages = [...kept.keys()].sort((left, right) => left - right)
  while (pages.length > limit) {
    const farthest = Math.abs(page - pages[0]!) >= Math.abs(pages[pages.length - 1]! - page) ? 0 : pages.length - 1
    kept.delete(pages[farthest]!)
    pages.splice(farthest, 1)
  }
  return Object.freeze(pages.map((page) => Object.freeze({ page, cursor: kept.get(page)! })))
}

export function applyPageSourceEvent(state: PageSourceState, event: PageSourceEvent): Result<PageSourceUpdate> {
  const { page, itemsPerPage, total, trail } = state
  switch (event?.type) {
    case 'go-to-page': {
      const model = createPaginationModel(getPageSourcePagination(state))
      const moved = applyPaginationEvent(model, createPaginationState(model, page), event)
      if (!moved.ok) return moved
      if (event.page === page) return createMachineUpdate(state)
      if (getPageCursor(trail, event.page) === undefined) {
        return fail('transition-rejection', 'page-cursor-unknown', 'The list is read by cursor, and none is known for this page.', { page: event.page })
      }
      return move(state, createPosition(event.page, itemsPerPage, total, trail))
    }
    case 'set-items-per-page': {
      const error = validateSafeCeiling(event.itemsPerPage, 'itemsPerPage', 1)
      if (error !== null) return rejectTransition(error)
      if (event.itemsPerPage === itemsPerPage) return createMachineUpdate(state)
      // A cursor belongs to the page size it was given for, so only a list read by number can stay where it is.
      const first = trail.active ? 1 : pageOfFirstItem(state, event.itemsPerPage)
      const next = total === null ? first : lastPageWithin(first, event.itemsPerPage, total)
      return move(state, createPosition(next, event.itemsPerPage, total, startTrail(trail.active, next)))
    }
    case 'restart':
      return move(state, createPosition(1, itemsPerPage, null, startTrail(trail.active)))
    case 'replace-source':
      return move(state, createPosition(1, itemsPerPage, null, EMPTY_PAGE_TRAIL), null)
    case 'cancel':
      return createMachineUpdate(createState(state.arrived ?? state, state.generation + 1, state.arrived))
    case 'receive-page':
      return receivePage(state, event.generation, event.answer)
    default:
      return fail('transition-rejection', 'invalid-page-source-event', 'Unknown page source event.', { event })
  }
}

function receivePage(state: PageSourceState, generation: number, answer: PageAnswer): Result<PageSourceUpdate> {
  if (generation !== state.generation) {
    return fail('transition-rejection', 'stale-page-answer', 'The answer is for a page the list has left.', { generation, current: state.generation })
  }
  const read = applyPageAnswer(state, answer)
  if (!read.ok) return read
  const { position, redirected } = read.value
  return redirected ? move(state, position) : createMachineUpdate(createState(position, generation, position))
}

function refuseAnswer(message: string, details: Readonly<Record<string, unknown>>): Result<never> {
  return fail('transition-rejection', 'invalid-page-answer', message, details)
}

function isCursor(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && value !== '')
}

function pagesOf(total: number, itemsPerPage: number): number {
  return Math.max(1, Math.ceil(total / itemsPerPage))
}

function lastPageWithin(page: number, itemsPerPage: number, total: number): number {
  const model = tryCreatePaginationModel({ total, itemsPerPage })
  return model.ok ? clampPaginationPage(model.value, page) : page
}

/** What is known of a list that has not answered yet, where only the way it is read may be known from before. */
function startTrail(active: boolean, pageCount = 1): PageTrail {
  return Object.freeze({ ...EMPTY_PAGE_TRAIL, active, pageCount })
}

function redirectTo(position: PagePosition): PageArrival {
  return Object.freeze({ position, redirected: true })
}

function createPosition(page: number, itemsPerPage: number, total: number | null, trail: PageTrail): PagePosition {
  return Object.freeze({ page, itemsPerPage, total, trail })
}

function createState({ page, itemsPerPage, total, trail }: PagePosition, generation: number, arrived: PagePosition | null): PageSourceState {
  return Object.freeze({ page, itemsPerPage, total, trail, generation, arrived })
}

function move(state: PageSourceState, position: PagePosition, arrived: PagePosition | null = state.arrived): Result<PageSourceUpdate> {
  const generation = state.generation + 1
  return createMachineUpdate(createState(position, generation, arrived), [{ type: 'request-page', generation, request: getPageRequest(position) }])
}
