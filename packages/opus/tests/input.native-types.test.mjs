import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import { TabularFilterControl, useDataTable } from '@sectile/opus'

// The text field family tests (tests/text-field.family.test.mjs) cover the fields that replace the Input type prop.
const columns = [{ id: 'score', capabilities: ['sort', 'filter'] }, { id: 'due', capabilities: ['sort', 'filter'] }]
const rows = [{ kind: 'leaf', id: 'a', cells: { score: 1, due: '2026-01-02' } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

test('the number range filter is two number fields and the date range filter a range calendar', async () => {
  const control = props => renderToString(createSSRApp({
    setup() {
      const controller = useDataTable({ source: response })
      assert.equal(controller.synchronizeView(response(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
      return () => h(TabularFilterControl, { controller, label: 'Range', ...props })
    },
  }))
  const number = await control({ column: 'score', kind: 'number' })
  assert.match(number, /class="opus-number-control/)
  assert.deepEqual(renderedElements(number).filter(element => element.tag === 'input').map(element => element.attrs.get('type')), ['text', 'text'])

  const date = await control({ column: 'due', kind: 'date' })
  assert.match(date, /data-scope="range-calendar"/)
  assert.equal(renderedElements(date).filter(element => element.tag === 'input' && element.attrs.get('type') === 'text').length, 0, 'a date range has no field to type into')
  assert.equal((date.match(/aria-haspopup="dialog"/g) ?? []).length, 0, 'the calendar is drawn in place, not behind a button')
})

test('a filter draws a calendar of the granularity it is given, and a number column of years too', async () => {
  const control = props => renderToString(createSSRApp({
    setup() {
      const controller = useDataTable({ source: response })
      assert.equal(controller.synchronizeView(response(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
      return () => h(TabularFilterControl, { controller, label: 'Range', ...props })
    },
  }))
  assert.match(await control({ column: 'due', kind: 'date', granularity: 'month' }), /data-scope="month-range-picker"/)
  assert.match(await control({ column: 'due', kind: 'date', granularity: 'week' }), /data-scope="week-range-calendar"/)
  const years = await control({ column: 'score', kind: 'number', granularity: 'year' })
  assert.match(years, /data-scope="year-range-picker"/)
  assert.equal(renderedElements(years).filter(element => element.tag === 'input' && element.attrs.get('type') === 'text' && !element.attrs.has('hidden')).length, 0, 'whole years are picked, not typed')
})
