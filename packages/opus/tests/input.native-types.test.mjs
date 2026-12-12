import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import { Input, TabularFilterControl, useDataTable } from '@sectile/opus'

const TEXT_TYPES = ['text', 'search', 'email', 'url', 'tel', 'password']
const NATIVE_TYPES = ['number', 'date', 'time', 'datetime-local', 'month', 'week', 'range', 'color', 'file', 'checkbox', 'radio']

async function renderInput(type) {
  const warnings = []
  const warn = console.warn
  console.warn = (...args) => { warnings.push(args.join(' ')) }
  try {
    const html = await renderToString(createSSRApp({ render: () => h(Input, { type, label: 'Field' }) }))
    return { input: renderedElements(html).find(element => element.tag === 'input'), warnings }
  } finally {
    console.warn = warn
  }
}

test('Input renders the text-like types it accepts and warns about none of them', async () => {
  for (const type of TEXT_TYPES) {
    const { input, warnings } = await renderInput(type)
    assert.equal(input?.attrs.get('type'), type)
    assert.deepEqual(warnings, [])
  }
})

test('Input renders any other type as text and says so in development', async () => {
  for (const type of NATIVE_TYPES) {
    const { input, warnings } = await renderInput(type)
    assert.equal(input?.attrs.get('type'), 'text', `${type} falls back to text`)
    assert.equal(warnings.length, 1, `${type} warns once`)
    assert.match(warnings[0], new RegExp(`type="${type}"`))
  }
})

const columns = [{ id: 'score', capabilities: ['sort', 'filter'] }, { id: 'due', capabilities: ['sort', 'filter'] }]
const rows = [{ kind: 'leaf', id: 'a', cells: { score: 1, due: '2026-01-02' } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

test('the number range filter is two number fields and the date range filter two date fields with a calendar button', async () => {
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
  assert.deepEqual(renderedElements(date).filter(element => element.tag === 'input').map(element => element.attrs.get('type')), ['text', 'text'])
  assert.equal((date.match(/aria-haspopup="dialog"/g) ?? []).length, 2, 'each date field opens its own calendar')
})
