import assert from 'node:assert/strict'
import test from 'node:test'
import { createCalendarMonthList } from '@sectile/temporal/calendar'
import { createCalendarListScroll } from '../.verification-dist/temporal/calendar.js'

const sizes = { row: 40.5, title: 36.25 }

const rounded = length => Math.round(length * 64) / 64

function mount({ list = createCalendarMonthList({ around: { year: 2026, month: 5 } }), height = 300, scale = 1, center } = {}) {
  const state = { writes: [], ranges: [], observers: 0, listeners: 0, position: 0, listener: undefined, callback: undefined }
  class ResizeObserver {
    constructor(callback) { state.callback = callback }
    observe() { state.observers++ }
    disconnect() { state.observers = 0 }
  }
  const scroller = {
    ownerDocument: { defaultView: { ResizeObserver } },
    get clientHeight() { return state.hidden ? 0 : height },
    get scrollTop() { return state.position },
    set scrollTop(value) { state.writes.push(value); state.position = value },
    addEventListener(_type, listener) { state.listeners++; state.listener = listener },
    removeEventListener(_type, listener) { if (listener === state.listener) state.listeners-- },
  }
  const row = {}, title = {}, content = { style: { minBlockSize: '' } }
  const scroll = createCalendarListScroll({ scroller, row, title, content, list, scale, ...(center === undefined ? {} : { center }), onChange: range => state.ranges.push(range) })
  const start = index => list.rowsBefore(index) * state.sizes.row + index * state.sizes.title
  state.sizes = sizes
  const resize = (next = sizes, viewport = height) => {
    state.sizes = next
    state.callback([
      { target: scroller, contentRect: { height: viewport } }, { target: row, contentRect: { height: rounded(next.row * scale) } }, { target: title, contentRect: { height: rounded(next.title * scale) } },
    ])
  }
  const scrollTo = position => { state.position = position; state.listener() }
  // A layout with other sizes that is over before the observer reports. A browser moves a list that is too low for its
  // position, and says so with a scroll event in the next frame, when the list has its own sizes again.
  const layOut = (next, shown = list) => {
    const extent = Math.max(shown.rowsBefore(shown.size) * next.row + shown.size * next.title, Number.parseFloat(content.style.minBlockSize) || 0)
    const position = Math.min(state.position, Math.max(0, extent - height))
    if (position !== state.position) scrollTo(position)
  }
  return { scroll, state, content, list, start, resize, scrollTo, layOut }
}

test('the list waits for its size and then shows its month first', () => {
  const { state, list, start, resize, scroll } = mount()
  assert.deepEqual([state.writes, state.ranges], [[], []])
  assert.equal(scroll.isVisible(list.around), false)
  resize()
  assert.deepEqual(state.writes, [start(list.around)])
  assert.deepEqual(state.ranges, [{ first: list.around - 1, last: list.around + 2, top: list.around }])
  assert.equal(scroll.isVisible(list.around), true)
  assert.equal(scroll.isVisible(list.around - 1), false)
})

test('a list too low for a requested row scrolls on until that row is in view', () => {
  const { scroll, state, list, start, resize } = mount({ height: 200 })
  resize()
  scroll.show(list.around, 2)
  assert.equal(state.position, start(list.around))
  scroll.show(list.around, 4)
  assert.equal(state.position + 200, start(list.around) + sizes.title + 5 * sizes.row)
  resize(sizes, 0)
  resize(sizes, 180)
  assert.equal(state.position + 180, start(list.around) + sizes.title + 5 * sizes.row)
})

test('elements many weeks high place a month exactly where the browser rounds lengths', () => {
  const { state, list, start, resize } = mount({ scale: 4096 })
  for (const next of [{ row: 43.1428571, title: 40 }, { row: 41.4218751, title: 36.0077 }]) {
    resize(next)
    assert.ok(Math.abs(state.writes.at(-1) - start(list.around)) < 0.5, `${state.writes.at(-1) - start(list.around)}`)
  }
})

test('a centered list puts a requested month in the middle, and keeps the place a reader scrolled to', () => {
  const { state, list, start, resize, scrollTo } = mount({ center: true, height: 700 })
  resize()
  const position = start(list.around), size = start(list.around + 1) - position
  assert.equal(state.writes.at(-1), position - (700 - size) / 2)
  scrollTo(position)
  resize({ row: 50, title: 30 })
  assert.ok(Math.abs(state.writes.at(-1) - start(list.around)) < 0.5)
})

test('a list that is hidden keeps the period it was asked for, before and after its size says so', () => {
  const { scroll, state, list, start, resize, scrollTo } = mount()
  resize()
  const { length } = state.ranges
  state.hidden = true
  state.position = 0
  scroll.show(list.around + 5)
  scrollTo(0)
  assert.deepEqual([state.ranges.length, state.position, scroll.isVisible(0)], [length, 0, false])
  resize(sizes, 0)
  state.hidden = false
  resize()
  assert.equal(state.position, start(list.around + 5))
})

test('a scroll writes no position and reports only another range', () => {
  const { state, list, start, resize, scrollTo } = mount()
  resize()
  state.writes.length = state.ranges.length = 0
  scrollTo(start(list.around) + 10)
  scrollTo(start(list.around) + 20)
  assert.deepEqual(state.ranges.length <= 1, true)
  state.ranges.length = 0
  const next = start(list.around + 1)
  scrollTo(next - sizes.title / 2 - 1)
  assert.equal(state.ranges.at(-1)?.top ?? list.around, list.around)
  scrollTo(next - sizes.title / 2 + 1)
  assert.equal(state.ranges.at(-1).top, list.around + 1)
  scrollTo(0)
  assert.deepEqual(state.ranges.at(-1), { first: 0, last: 2, top: 0 })
  scrollTo(start(list.size) - 300)
  assert.equal(state.ranges.at(-1).last, list.size - 1)
  assert.deepEqual(state.writes, [])
})

test('a change of size keeps the place within its month, also after the list was hidden', () => {
  const { state, list, start, resize, scrollTo } = mount()
  resize()
  const middle = index => (start(index) + start(index + 1)) / 2
  scrollTo(middle(list.around + 3))
  state.writes.length = 0
  resize({ row: 60, title: 50 })
  assert.equal(state.writes.length, 1)
  assert.ok(Math.abs(state.position - middle(list.around + 3)) < 0.01)
  resize({ row: 0, title: 0 }, 0)
  scrollTo(0)
  resize({ row: 60, title: 50 })
  assert.ok(Math.abs(state.position - middle(list.around + 3)) < 0.01, 'a reset while hidden is not a scroll')
  state.writes.length = 0
  resize({ row: 60, title: 50 }, 320)
  assert.deepEqual(state.writes, [], 'another height of the viewport moves nothing')
})

test('a list that is laid out lower for a moment keeps its position', () => {
  const { state, content, list, start, resize, scroll, scrollTo, layOut } = mount()
  resize()
  const { ranges, writes } = state
  for (const next of [{ row: 0, title: 0 }, { row: 11.4, title: 40 }]) layOut(next)
  assert.deepEqual([state.position, ranges.length, writes.length], [start(list.around), 1, 1])
  // The list never gets a height that is not its own.
  assert.ok(start(list.size) - Number.parseFloat(content.style.minBlockSize) < 1 && Number.parseFloat(content.style.minBlockSize) <= start(list.size))
  scrollTo(start(list.size) - 300)
  resize({ row: 20, title: 30 })
  assert.equal(content.style.minBlockSize, `${Math.floor(start(list.size))}px`, 'a lower list is as low as it is')
  const next = createCalendarMonthList({ around: { year: 1800, month: 2 }, min: { year: 1700, month: 1, day: 1 }, max: { year: 1801, month: 1, day: 1 } })
  scroll.setList(next)
  const { position } = state
  layOut({ row: 0, title: 0 }, next)
  assert.equal(state.position, position, 'also after another list took its place')
})

test('a month is shown on request, also one asked for while hidden and one of another list', () => {
  const { state, start, resize, scroll, scrollTo, list } = mount()
  scroll.show(12)
  resize()
  assert.equal(state.position, start(12))
  scrollTo(start(40))
  scroll.show(12)
  assert.equal(state.position, start(12))
  const next = createCalendarMonthList({ around: { year: 1800, month: 2 } })
  scroll.setList(next)
  assert.equal(state.position, next.rowsBefore(next.around) * sizes.row + next.around * sizes.title)
  assert.equal(state.ranges.at(-1).top, next.around)
  assert.equal(list.indexOf({ year: 1800, month: 2 }), -1)
})

test('nothing remains after disconnect', () => {
  const { state, content, resize, scroll } = mount()
  assert.deepEqual([state.observers, state.listeners], [3, 1])
  resize()
  const { length } = state.ranges
  scroll.disconnect()
  scroll.disconnect()
  assert.deepEqual([state.observers, state.listeners, content.style.minBlockSize], [0, 0, ''])
  scroll.show(0)
  resize({ row: 10, title: 10 })
  assert.equal(state.ranges.length, length)
})
