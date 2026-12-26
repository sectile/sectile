import assert from 'node:assert/strict'
import test from 'node:test'

import {
  applyPageAnswer,
  applyPageSourceEvent,
  createPageSourceState,
  getPageCursor,
  getPageRequest,
  getPageSourcePagination,
  tryCreatePageSourceState,
} from '../../.verification-dist/page-source.js'
import { createPaginationModel, createPaginationState, getPaginationItemRange, getPaginationItems } from '../../.verification-dist/pagination.js'
import { unwrap } from '../support.mjs'

/** Applies an event and returns the state with the page it asks for, if any. */
const apply = (state, event) => {
  const { state: next, commands } = unwrap(applyPageSourceEvent(state, event))
  return { next, asked: commands[0]?.request ?? null }
}
const receive = (state, answer) => apply(state, { type: 'receive-page', generation: state.generation, answer })
const refusal = (state, answer) => {
  const result = applyPageSourceEvent(state, { type: 'receive-page', generation: state.generation, answer })
  return result.ok ? null : result.error.code
}
const goTo = (state, page) => apply(state, { type: 'go-to-page', page })
/** A list of 10 items per page that was read up to `page`, where each answer comes from the page number. */
const readUpTo = (page, answer) => {
  let state = receive(createPageSourceState(), answer(1)).next
  for (let next = 2; next <= page; next += 1) state = receive(goTo(state, next).next, answer(next)).next
  return state
}
/** What a pager with every item shows, as one line. */
const pager = (state) => {
  const model = createPaginationModel({ ...getPageSourcePagination(state), siblingCount: 1, showEdges: true })
  return unwrap(getPaginationItems(model, createPaginationState(model, state.page)))
    .filter((item) => item.type !== 'control' || !item.disabled)
    .map((item) => item.type === 'page' ? (item.selected ? `[${item.page}]` : `${item.page}`)
      : item.type === 'ellipsis' ? '…' : item.control.replace('-page', ''))
    .join(' ')
}
const range = (state) => {
  const model = createPaginationModel(getPageSourcePagination(state))
  const { start, end, total } = unwrap(getPaginationItemRange(model, createPaginationState(model, state.page)))
  return [start, end, total]
}

test('a list read by cursor walks forward and back with the cursors its answers gave', () => {
  let state = createPageSourceState({ itemsPerPage: 20 })
  assert.deepEqual(getPageRequest(state), { page: 1, itemsPerPage: 20, cursor: null })
  state = receive(state, { count: 20, nextCursor: 'b' }).next
  assert.equal(pager(state), '[1] 2 … next')

  const second = goTo(state, 2)
  assert.deepEqual(second.asked, { page: 2, itemsPerPage: 20, cursor: 'b' })
  // The way on from page 2 is not known before it answers.
  assert.equal(pager(second.next), 'first previous 1 [2] …')
  state = receive(second.next, { count: 20, nextCursor: 'c' }).next
  state = receive(goTo(state, 3).next, { count: 4, nextCursor: null }).next
  assert.equal(pager(state), 'first previous 1 2 [3]')

  const back = goTo(state, 2)
  assert.equal(back.asked.cursor, 'b')
  // The end that was found stays known on the way back.
  assert.equal(pager(receive(back.next, { count: 20, nextCursor: 'c' }).next), 'first previous 1 [2] 3 next last')
  assert.equal(goTo(back.next, 1).asked.cursor, null)
})

test('a page without a known cursor is refused and not offered', () => {
  const state = receive(createPageSourceState(), { count: 10, nextCursor: 'b' }).next
  assert.equal(applyPageSourceEvent(state, { type: 'go-to-page', page: 3 }).error.code, 'page-cursor-unknown')

  // An address that names page 5 leads to page 5 and to the first page, until the server names a way back.
  const linked = createPageSourceState({ page: 5, cursor: 'e' })
  assert.deepEqual(getPageRequest(linked), { page: 5, itemsPerPage: 10, cursor: 'e' })
  assert.equal(pager(receive(linked, { count: 10, nextCursor: 'f' }).next), 'first 1 … [5] 6 … next')
  assert.equal(pager(receive(linked, { count: 10, nextCursor: 'f', previousCursor: 'd' }).next), 'first previous 1 … 4 [5] 6 … next')
  assert.equal(applyPageSourceEvent(linked, { type: 'go-to-page', page: 3 }).error.code, 'pagination-page-unreachable')
  assert.equal(applyPageSourceEvent(state, { type: 'go-to-page' }).error.code, 'invalid-pagination-event')
})

test('a list read by number offers every page of a total and keeps the total of an earlier answer', () => {
  let state = receive(createPageSourceState(), { count: 10, total: 45 }).next
  const all = { itemsPerPage: 10, total: 45, firstPage: 1, pageCount: 5, ended: true }
  assert.deepEqual(getPageSourcePagination(state), all)
  const jump = goTo(state, 5)
  assert.deepEqual(jump.asked, { page: 5, itemsPerPage: 10, cursor: null })
  state = receive(jump.next, { count: 5 }).next
  assert.deepEqual(getPageSourcePagination(state), all)
  assert.equal(applyPageSourceEvent(state, { type: 'go-to-page', page: 6 }).error.code, 'pagination-page-out-of-range')
})

test('a list that only tells whether a page follows is read by number and counted at its end', () => {
  let state = receive(createPageSourceState(), { count: 10, hasNextPage: true }).next
  assert.equal(pager(state), '[1] 2 … next')
  assert.deepEqual(range(state), [1, null, null])
  state = receive(goTo(state, 2).next, { count: 4, hasNextPage: false }).next
  assert.equal(pager(state), 'first previous 1 [2]')
  assert.deepEqual(range(state), [11, 14, 14])
})

test('an answer without any page information is the whole list on page 1 and its end on a later one', () => {
  assert.deepEqual(range(receive(createPageSourceState(), { count: 7 }).next), [1, 7, 7])
  const later = receive(createPageSourceState({ page: 3 }), { count: 7 })
  assert.equal(later.asked, null)
  assert.deepEqual(getPageSourcePagination(later.next), { itemsPerPage: 10, total: 27, firstPage: 1, pageCount: 3, ended: true })
})

test('every way to say that no page follows tells the number of items', () => {
  for (const end of [{}, { nextCursor: null }, { hasNextPage: false }, { nextCursor: null, hasNextPage: false }]) {
    assert.deepEqual(range(receive(createPageSourceState(), { count: 0, ...end }).next), [0, 0, 0])
    assert.deepEqual(range(receive(createPageSourceState(), { count: 7, ...end }).next), [1, 7, 7])
    assert.deepEqual(range(receive(createPageSourceState({ page: 3 }), { count: 7, hasNextPage: false }).next), [21, 27, 27])
  }
})

test('pages that were not full leave the number of items unknown', () => {
  let state = receive(createPageSourceState(), { count: 6, nextCursor: 'b' }).next
  state = receive(goTo(state, 2).next, { count: 3, nextCursor: null }).next
  assert.deepEqual(getPageSourcePagination(state), { itemsPerPage: 10, total: null, firstPage: 1, pageCount: 2, ended: true })
  // The other list of a changed filter may be read in full pages.
  assert.equal(receive(apply(state, { type: 'restart' }).next, { count: 3, nextCursor: null }).next.total, 3)
})

test('the newest answer is right about the end of the list', () => {
  // What page 1 told of itself is no promise: the list is read again after items left or came.
  const whole = receive(createPageSourceState(), { count: 3 }).next
  assert.deepEqual([2, 0, 8].map((count) => receive(whole, { count }).next.total), [2, 0, 8])

  const told = readUpTo(3, (page) => ({ count: 10, ...(page === 1 ? { total: 30 } : {}) }))
  assert.equal(told.total, 30)
  const shrunk = receive(told, { count: 0, hasNextPage: false })
  assert.deepEqual([shrunk.asked.page, shrunk.next.total], [2, null], 'an empty page inside the total')
  assert.deepEqual(range(receive(told, { count: 4 }).next), [21, 24, 24], 'a page that is shorter than the total leaves')
  assert.deepEqual(getPageSourcePagination(receive(told, { count: 10, hasNextPage: true }).next),
    { itemsPerPage: 10, total: null, firstPage: 1, pageCount: 4, ended: false }, 'a page after the last one')
  assert.deepEqual(range(receive(goTo(told, 2).next, { count: 10, hasNextPage: false }).next), [11, 20, 20], 'an end before the last page')

  const cursors = readUpTo(3, (page) => ({ count: 10, nextCursor: page === 3 ? null : `c${page + 1}`, total: 30 }))
  // The list grew while page 1 is read again, so the end that was found is none any more.
  const grown = receive(goTo(cursors, 1).next, { count: 10, nextCursor: 'c2', total: 60 }).next
  assert.equal(pager(grown), '[1] 2 3 … next')
  // It shrank to two pages, so page 3 is gone with its cursor.
  assert.equal(pager(receive(goTo(cursors, 1).next, { count: 10, nextCursor: 'c2', total: 12 }).next), '[1] 2 next last')
})

test('a total and the way through a list read by cursor may end apart', () => {
  // The total proves the last page although a cursor follows it, which some servers send until a page is empty.
  const second = receive(createPageSourceState(), { count: 10, total: 20, nextCursor: 'b' }).next
  assert.equal(pager(second), '[1] 2 next last')
  assert.equal(pager(receive(goTo(second, 2).next, { count: 10, total: 20, nextCursor: 'c' }).next), 'first previous 1 [2]')
  // A server may count more items than it lets anyone reach.
  const capped = readUpTo(2, (page) => ({ count: 10, total: 1000, nextCursor: page === 2 ? null : 'b' }))
  assert.equal(pager(capped), 'first previous 1 [2]')
  assert.deepEqual(range(capped), [11, 20, 1000])
})

test('items that come or leave on the pages before do not stop the walk of a list read by cursor', () => {
  const pages = (total, last) => readUpTo(4, (page) => ({ count: 10, total, nextCursor: page === last ? null : `c${page + 1}` }))
  // Six items came on top of 45, so page 5 holds five of 51.
  const grown = receive(goTo(pages(45), 5).next, { count: 5, total: 51, hasNextPage: false, nextCursor: null })
  assert.deepEqual([grown.asked, grown.next.total, pager(grown.next)], [null, 51, 'first previous 1 2 3 4 [5]'])
  // Six of 65 left there, and the server names the next page although a page number would say that 60 items were read.
  let shrunk = receive(goTo(pages(65), 5).next, { count: 10, total: 59, nextCursor: 'c6' }).next
  shrunk = receive(goTo(shrunk, 6).next, { count: 10, total: 59, nextCursor: 'c7' }).next
  assert.equal(pager(shrunk), 'first previous 1 … 5 [6] 7 … next')
  shrunk = receive(goTo(shrunk, 7).next, { count: 5, total: 59, nextCursor: null }).next
  assert.deepEqual([shrunk.total, pager(shrunk)], [59, 'first previous 1 2 3 4 5 6 [7]'])
  // The items of page 5 left, so the page before is the last one although the total would leave room for page 5.
  const emptied = receive(goTo(pages(45), 5).next, { count: 0, total: 45, nextCursor: null })
  assert.deepEqual([emptied.asked.page, emptied.asked.cursor], [4, 'c4'])
})

test('the pages of a list read by cursor need not be full', () => {
  let state = receive(createPageSourceState(), { count: 8, total: 45, nextCursor: 'b' }).next
  assert.deepEqual([state.total, pager(state)], [45, '[1] 2 … next'])
  state = receive(goTo(state, 2).next, { count: 7, nextCursor: 'c' }).next
  assert.equal(state.total, 45, 'the total stands until another one is told')
})

test('a page past the end moves to the last page that remains', () => {
  const state = goTo(receive(createPageSourceState(), { count: 10, total: 41 }).next, 5).next
  const moved = receive(state, { count: 0, total: 23 })
  assert.deepEqual([moved.next.page, moved.asked], [3, { page: 3, itemsPerPage: 10, cursor: null }])

  // Page 2 told of page 3, whose rows are gone since.
  const second = receive(createPageSourceState({ page: 2 }), { count: 10, hasNextPage: true }).next
  const third = receive(goTo(second, 3).next, { count: 0, hasNextPage: false })
  assert.equal(third.asked.page, 2)
  // Many pages may have gone, or an address may name one that never was: the first page ends the search.
  assert.equal(receive(third.next, { count: 0, hasNextPage: false }).asked.page, 1)
  assert.equal(receive(createPageSourceState({ page: 1000 }), { count: 0, hasNextPage: false }).asked.page, 1)

  const cursors = goTo(receive(createPageSourceState(), { count: 10, nextCursor: 'b' }).next, 2).next
  assert.deepEqual(receive(cursors, { count: 0, nextCursor: null }).asked, { page: 1, itemsPerPage: 10, cursor: null })
  // An empty list has a first page, and an empty page that others follow is one of the list.
  assert.equal(receive(createPageSourceState(), { count: 0, total: 0 }).asked, null)
  assert.equal(receive(cursors, { count: 0, nextCursor: 'c' }).asked, null)
})

test('another page size keeps the first item in view, or starts over where cursors lead', () => {
  const numbered = goTo(receive(createPageSourceState(), { count: 10, total: 100 }).next, 4).next
  const larger = apply(numbered, { type: 'set-items-per-page', itemsPerPage: 25 })
  assert.deepEqual(larger.asked, { page: 2, itemsPerPage: 25, cursor: null })
  assert.equal(larger.next.total, 100)

  const cursors = goTo(receive(createPageSourceState(), { count: 10, nextCursor: 'b' }).next, 2).next
  const restarted = apply(cursors, { type: 'set-items-per-page', itemsPerPage: 25 })
  assert.deepEqual(restarted.asked, { page: 1, itemsPerPage: 25, cursor: null })
  assert.equal(getPageCursor(restarted.next.trail, 2), undefined)
  assert.equal(apply(numbered, { type: 'set-items-per-page', itemsPerPage: 10 }).asked, null)
  assert.equal(applyPageSourceEvent(numbered, { type: 'set-items-per-page', itemsPerPage: 0 }).ok, false)
})

test('another list starts at page 1 and forgets the former one, but not how the source is read', () => {
  const state = goTo(receive(createPageSourceState(), { count: 10, total: 45, nextCursor: 'b' }).next, 2).next
  const { next, asked } = apply(state, { type: 'restart' })
  assert.deepEqual(asked, { page: 1, itemsPerPage: 10, cursor: null })
  assert.deepEqual(getPageSourcePagination(next), { itemsPerPage: 10, total: null, firstPage: 1, pageCount: 1, ended: false })
  // Page 2 asked for without its cursor would hold the first page again.
  assert.equal(applyPageSourceEvent(next, { type: 'go-to-page', page: 2 }).error.code, 'page-cursor-unknown')

  const other = apply(state, { type: 'replace-source' }).next
  assert.equal(goTo(other, 2).asked.cursor, null, 'another source may be read by number')
  assert.equal(apply(other, { type: 'cancel' }).next.page, 1, 'nothing of the former source is left to go back to')
})

test('a list that is read by cursor keeps the total its answers tell', () => {
  let state = receive(createPageSourceState(), { count: 10, total: 95, nextCursor: 'b' }).next
  assert.deepEqual(getPageSourcePagination(state), { itemsPerPage: 10, total: 95, firstPage: 1, pageCount: 2, ended: false })
  assert.equal(pager(state), '[1] 2 … next')
  state = receive(goTo(state, 2).next, { count: 10, nextCursor: 'c' }).next
  assert.deepEqual(range(state), [11, 20, 95])
})

test('a later page that was asked for by its number alone gives way to the first page of a list read by cursor', () => {
  // The answer is the first page, so its items need not fit the page that was asked for.
  const linked = receive(createPageSourceState({ page: 5 }), { count: 10, total: 45, nextCursor: 'b' })
  assert.deepEqual(linked.asked, { page: 1, itemsPerPage: 10, cursor: null })
  assert.equal(pager(receive(linked.next, { count: 10, nextCursor: 'b' }).next), '[1] 2 … next')
})

test('pages that turned out to be gone are not offered again', () => {
  let state = goTo(readUpTo(5, (page) => ({ count: 10, nextCursor: `c${page + 1}` })), 6).next
  const gone = { count: 0, nextCursor: null }
  state = receive(state, gone).next
  assert.equal(state.page, 5)
  state = receive(state, gone).next
  assert.equal(state.page, 1)
  // Pages 5 and 6 are known to be gone, while 3 and 4 may still be there.
  assert.equal(getPageSourcePagination(receive(state, { count: 10, nextCursor: 'n2' }).next).pageCount, 4)
})

test('a canceled move goes back to the page that arrived last, and its late answer is refused', () => {
  const arrived = readUpTo(2, (page) => ({ count: 10, nextCursor: `c${page + 1}` }))
  for (const event of [{ type: 'go-to-page', page: 3 }, { type: 'set-items-per-page', itemsPerPage: 20 }, { type: 'restart' }]) {
    const moved = apply(arrived, event).next
    const back = apply(moved, { type: 'cancel' })
    assert.deepEqual([getPageRequest(back.next), pager(back.next), back.asked], [getPageRequest(arrived), pager(arrived), null])
    assert.equal(applyPageSourceEvent(back.next, { type: 'receive-page', generation: moved.generation, answer: { count: 10 } }).error.code, 'stale-page-answer')
  }
})

test('before anything arrived a cancel leaves the list where it was last asked to be', () => {
  const started = createPageSourceState({ page: 3, cursor: 'c' })
  assert.equal(started.arrived, null)
  assert.deepEqual(getPageRequest(apply(started, { type: 'cancel' }).next), { page: 3, itemsPerPage: 10, cursor: 'c' })
  // The restarted list has no use for the cursor of the list it was created with.
  const restarted = apply(apply(started, { type: 'restart' }).next, { type: 'cancel' }).next
  assert.deepEqual(getPageRequest(restarted), { page: 1, itemsPerPage: 10, cursor: null })
  const moved = apply(goTo(createPageSourceState(), 3).next, { type: 'cancel' })
  assert.deepEqual([getPageRequest(moved.next).page, moved.asked, moved.next.arrived], [3, null, null])

  const replaced = goTo(apply(receive(createPageSourceState(), { count: 10, total: 45 }).next, { type: 'replace-source' }).next, 2).next
  assert.equal(getPageRequest(apply(replaced, { type: 'cancel' }).next).page, 2)
})

test('an answer for a page or a list that was left changes nothing', () => {
  const state = receive(createPageSourceState(), { count: 10, total: 45 }).next
  const late = (at) => applyPageSourceEvent(at, { type: 'receive-page', generation: state.generation, answer: { count: 10 } }).error.code
  assert.equal(late(goTo(state, 2).next), 'stale-page-answer')
  assert.equal(late(apply(state, { type: 'restart' }).next), 'stale-page-answer', 'the first page of the former list')
})

test('an answer that cannot be one, or that contradicts itself, is refused', () => {
  const state = createPageSourceState()
  for (const [invalid, why] of [
    [{ count: -1 }, 'fewer than no items'],
    [{ count: 11 }, 'more items than were asked for'],
    [{ count: 1, total: 1.5 }, 'a part of an item'],
    [{ count: 1, nextCursor: 7 }, 'a cursor that is no text'],
    [{ count: 1, nextCursor: '' }, 'an empty cursor'],
    [{ count: 1, hasNextPage: 'yes' }, 'text in place of a boolean'],
    [{ count: 10, nextCursor: null, hasNextPage: true }, 'a next page without a way there'],
    [{ count: 10, previousCursor: null, total: 45 }, 'the same, told by the total'],
  ]) assert.equal(refusal(state, invalid), 'invalid-page-answer', why)
  // A server may count and read at two moments, so these may be right the next time.
  for (const [inconsistent, why] of [
    [{ count: 5, total: 12 }, 'items of page 1 that no page would show'],
    [{ count: 0, total: 30 }, 'no items on a page of the total'],
    [{ count: 7, total: 7, hasNextPage: true }, 'a page that is not full before another one'],
  ]) assert.equal(refusal(state, inconsistent), 'inconsistent-page-answer', why)
  assert.equal(refusal(createPageSourceState({ page: 900719925474100 }), { count: 10, hasNextPage: true }), 'invalid-page-answer', 'a next page whose items have no safe position')
  // The cursor of the last item comes with every page of some servers and leads nowhere on the last one.
  assert.equal(pager(receive(state, { count: 3, nextCursor: 'last', hasNextPage: false }).next), '[1]')
})

test('a server that only sees that a page is full ends at the last one once the page after it was empty', () => {
  const list = Array.from({ length: 20 }, (_, index) => index)
  for (const [name, read] of Object.entries({
    'by cursor': ({ cursor, itemsPerPage }) => {
      const items = list.filter((item) => item > Number(cursor ?? -1)).slice(0, itemsPerPage)
      return { count: items.length, nextCursor: items.length === itemsPerPage ? String(items.at(-1)) : null }
    },
    'by number': ({ page, itemsPerPage }) => {
      const count = list.slice((page - 1) * itemsPerPage, page * itemsPerPage).length
      return { count, hasNextPage: count === itemsPerPage }
    },
    'by number with a total that is behind': ({ page, itemsPerPage }) => ({ count: list.slice((page - 1) * itemsPerPage, page * itemsPerPage).length, total: 21 }),
  })) {
    const visit = (state, page) => {
      let { next, asked } = goTo(state, page)
      while (asked !== null) ({ next, asked } = receive(next, read(asked)))
      return next
    }
    const first = receive(createPageSourceState(), read({ page: 1, itemsPerPage: 10, cursor: null })).next
    const second = visit(first, 2)
    assert.match(pager(second), /\[2\] 3 .*next/u, name)
    const end = visit(second, 3)
    assert.deepEqual([end.page, pager(end), range(end)], [2, 'first previous 1 [2]', [11, 20, 20]], name)
    // Read again it may go on, because items may have come.
    const again = receive(end, { ...read(getPageRequest(end)) }).next
    assert.match(pager(again), /\[2\] 3/u, name)
  }
  // Another cursor than the one that led to the empty page goes on.
  let state = readUpTo(2, (page) => ({ count: 10, nextCursor: `c${page + 1}` }))
  state = receive(goTo(state, 3).next, { count: 0, nextCursor: null }).next
  assert.equal(pager(receive(state, { count: 10, nextCursor: 'other' }).next), 'first previous 1 [2] 3 … next')
})

test('an answer that says that a page follows is right about it beside a total that ends there', () => {
  // A search that counts up to 20 items.
  const numbered = readUpTo(2, () => ({ count: 10, total: 20, hasNextPage: true }))
  assert.deepEqual(getPageSourcePagination(numbered), { itemsPerPage: 10, total: null, firstPage: 1, pageCount: 3, ended: false })
  const cursors = readUpTo(2, (page) => ({ count: 10, total: 20, hasNextPage: true, nextCursor: `c${page + 1}` }))
  assert.deepEqual([cursors.total, pager(cursors)], [null, 'first previous 1 [2] 3 … next'])
})

test('a list that is read by cursor ends where its answers stop, and counts what was read', () => {
  // The rows were counted before one more came.
  const second = readUpTo(2, (page) => ({ count: 10, total: 19, nextCursor: page === 1 ? 'b' : null }))
  assert.deepEqual([range(second), range(receive(second, { count: 10, total: 19, nextCursor: null }).next)], [[11, 20, 20], [11, 20, 20]])
  // An answer that names no way on is the end, whatever was counted.
  const told = receive(createPageSourceState(), { count: 10, total: 30, nextCursor: 'b' }).next
  assert.equal(pager(receive(goTo(told, 2).next, { count: 10 }).next), 'first previous 1 [2]')
  // The number of a page from an address counts pages that nobody read.
  const linked = receive(createPageSourceState({ page: 5, cursor: 'e' }), { count: 5, nextCursor: null }).next
  assert.deepEqual([linked.total, linked.trail.ended], [null, true])
  // The first page came in place of the fifth, and tells its own number of items.
  assert.equal(receive(createPageSourceState({ page: 5 }), { count: 4, total: 4, nextCursor: null }).next.total, 4)
})

test('a last page ends the list where its items end, whatever was counted a moment earlier', () => {
  const first = receive(createPageSourceState(), { count: 10, total: 45 }).next
  const last = goTo(first, 5).next
  // One item was removed, or added, between the count and the read.
  for (const count of [4, 6]) assert.equal(receive(last, { count, total: 45 }).next.total, 40 + count)
  // All of its items were removed, so the page before is the last one.
  const gone = receive(last, { count: 0, total: 45 })
  assert.deepEqual([gone.next.page, gone.next.total, gone.asked.page], [4, 40, 4])
  // The total that names an even earlier end is right about it.
  assert.deepEqual([receive(last, { count: 0, total: 12 }).next.page, receive(last, { count: 0, total: 12 }).next.total], [2, 12])
  assert.equal(receive(createPageSourceState(), { count: 3, total: 4 }).next.total, 3)
  // The last page is full, so the item that came is the one past the count.
  assert.deepEqual(range(receive(goTo(first, 5).next, { count: 10, total: 49 }).next), [41, 50, 50])
  assert.equal(receive(createPageSourceState(), { count: 10, total: 5 }).next.total, 10)
})

test('a list starts at a page that can be read', () => {
  assert.equal(tryCreatePageSourceState({ page: 0 }).ok, false)
  assert.equal(tryCreatePageSourceState({ page: Number.MAX_SAFE_INTEGER }).ok, false, 'its items have no safe position')
  assert.equal(tryCreatePageSourceState({ itemsPerPage: 0 }).ok, false)
  assert.equal(tryCreatePageSourceState({ page: 2, cursor: '' }).error.code, 'invalid-page-cursor')
  assert.equal(tryCreatePageSourceState({ cursor: 'b' }).error.code, 'invalid-page-cursor', 'a cursor without its page')
  assert.equal(createPageSourceState({ itemsPerPage: null }).itemsPerPage, 10)
})

/** Servers that tell different things about the same list. A cursor names the item a page starts with. */
const slice = (list, { page, itemsPerPage }) => list.slice((page - 1) * itemsPerPage, page * itemsPerPage)
const startOf = (list, { cursor }) => {
  if (cursor === null) return 0
  const start = list.findIndex((item) => Number(item) >= Number(cursor))
  return start < 0 ? list.length : start
}
const byCursor = (list, request) => {
  const start = startOf(list, request)
  return { items: list.slice(start, start + request.itemsPerPage), nextCursor: list[start + request.itemsPerPage] ?? null }
}
const servers = {
  'by number with a total': (list, request) => ({ items: slice(list, request), total: list.length }),
  'by number with a total beside its first page': (list, request) => ({ items: slice(list, request), ...(request.page === 1 ? { total: list.length } : {}) }),
  'by number, telling whether a page follows': (list, request) => ({ items: slice(list, request), hasNextPage: request.page * request.itemsPerPage < list.length }),
  'by cursor': byCursor,
  'by cursor with a total': (list, request) => ({ ...byCursor(list, request), total: list.length }),
  'by cursor both ways': (list, request) => {
    const start = startOf(list, request)
    return { ...byCursor(list, request), previousCursor: start === 0 ? null : list[Math.max(0, start - request.itemsPerPage)] }
  },
  'by cursor, naming the last item of every page': (list, request) => {
    const start = request.cursor === null ? 0 : list.findIndex((item) => Number(item) > Number(request.cursor))
    const items = start < 0 ? [] : list.slice(start, start + request.itemsPerPage)
    return { items, hasNextPage: start >= 0 && start + request.itemsPerPage < list.length, ...(items.length === 0 ? { nextCursor: null } : { nextCursor: items.at(-1) }) }
  },
}

for (const [name, read] of Object.entries(servers)) {
  test(`a list read ${name} always offers pages that can be read, and settles on the right one`, () => {
    let seed = 7
    const random = (limit) => { seed = (seed * 48271) % 2147483647; return seed % limit }
    for (let run = 0; run < 300; run += 1) {
      let list = Array.from({ length: random(40) }, (_, index) => String((index + 1) * 10))
      let state = createPageSourceState({ itemsPerPage: 1 + random(6) })
      let asked = [{ generation: state.generation, request: getPageRequest(state) }]
      let changed = false
      const send = (event) => {
        const { state: next, commands } = unwrap(applyPageSourceEvent(state, event))
        state = next
        asked.push(...commands)
      }
      const answer = ({ generation, request }) => {
        const { items, ...links } = read(list, request)
        const event = { type: 'receive-page', generation, answer: { count: items.length, ...links } }
        if (generation !== state.generation) {
          assert.equal(applyPageSourceEvent(state, event).error.code, 'stale-page-answer')
          return null
        }
        send(event)
        // Whatever came or left before the page, the pager follows what the server says about the page after it.
        if (changed && state.page === request.page && request.cursor !== null) {
          const { pageCount } = getPageSourcePagination(state)
          const follows = links.hasNextPage ?? links.nextCursor !== null
          assert.equal(pageCount > state.page, follows)
        }
        return items
      }
      /** Answers what is awaited and compares the page the list ends up on with the list itself. */
      const settle = () => {
        let items = null
        for (let reads = 0; asked.length > 0; reads += 1) {
          assert.ok(reads < 12, 'reading ends')
          items = answer(asked.shift()) ?? items
        }
        if (items === null || changed) return
        assert.deepEqual(items, slice(list, state))
        if (list.length > 0) assert.ok(items.length > 0, 'a page of a list that has items is not empty')
        const { total, pageCount, ended } = createPaginationModel(getPageSourcePagination(state))
        const pages = Math.max(1, Math.ceil(list.length / state.itemsPerPage))
        assert.ok(pageCount <= pages && (!ended || pageCount === pages))
        if (total !== null) assert.equal(total, list.length)
        if (state.page === pages) assert.deepEqual([total, ended], [list.length, true], 'the last page tells the rest')
      }
      for (let step = 0; step < 24; step += 1) {
        const model = createPaginationModel({ ...getPageSourcePagination(state), siblingCount: random(3), showEdges: random(2) === 1 })
        const offered = unwrap(getPaginationItems(model, createPaginationState(model, state.page))).flatMap((item) =>
          item.type === 'page' ? [item.page] : item.type === 'control' && !item.disabled ? [item.targetPage] : [])
        for (const page of offered) assert.equal(applyPageSourceEvent(state, { type: 'go-to-page', page }).ok, true, `page ${page} is offered`)
        const act = random(12)
        if (act < 6) send({ type: 'go-to-page', page: offered[random(offered.length)] })
        else if (act === 6) send({ type: 'set-items-per-page', itemsPerPage: 1 + random(6) })
        else if (act === 7) { send({ type: 'restart' }); changed = false }
        else if (act === 8) send({ type: 'cancel' })
        else if (act === 9 && random(3) === 0) {
          const place = random(list.length + 1)
          list = [() => list.slice(0, place), () => list.slice(place), () => [String((Number(list[0] ?? 10)) - 1), ...list]][random(3)]()
          changed = true
        }
        else if (act === 10) asked.push({ generation: state.generation, request: getPageRequest(state) })
        if (random(3) > 0) settle()
      }
    }
  })
}

test('the cursors kept stay under the limit and nearest to the page that was read', () => {
  let { trail } = createPageSourceState()
  const read = (page, maxCursors) => unwrap(applyPageAnswer(
    { page, itemsPerPage: 10, total: null, trail }, { count: 10, nextCursor: `c${page + 1}` }, maxCursors === undefined ? undefined : { maxCursors },
  )).position
  for (let page = 1; page <= 100; page += 1) {
    ({ trail } = read(page))
    assert.ok(trail.entries.length <= 64)
  }
  assert.equal(getPageCursor(trail, 101), 'c101')
  assert.deepEqual(getPageSourcePagination(read(100)), { itemsPerPage: 10, total: null, firstPage: 38, pageCount: 101, ended: false })
  assert.equal(getPageCursor(trail, 37), undefined)

  assert.deepEqual(read(50, 3).trail.entries.map((entry) => entry.page), [49, 50, 51])
  assert.deepEqual(read(50, 0).trail.entries, [])
  assert.equal(applyPageAnswer(read(50), { count: 10 }, { maxCursors: -1 }).error.code, 'invalid-max-cursors')
})
