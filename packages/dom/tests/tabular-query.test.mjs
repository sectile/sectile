import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createClientTabularSource, resolveClientTabularRequest } from '@sectile/tabular/source'
import { createTabularComparators, createTabularPredicates } from '@sectile/tabular/policies'
import { createDataTable, getDataTableHeaderCellAttributes, getDataTableSortTriggerAttributes } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid, getTabularGridColumnHeaderAttributes } from '../.verification-dist/tabular/data-grid.js'

const columns = [
  { id: 'name', label: 'Name', capabilities: ['sort', 'filter'], headerNodeID: 'header:name' },
  { id: 'score', label: 'Score', capabilities: ['sort'], headerNodeID: 'header:score' },
  { id: 'note', label: 'Note', headerNodeID: 'header:note' },
]
const records = [
  { id: 'r1', name: 'Beta', score: 2, note: 'x' },
  { id: 'r2', name: 'Alpha', score: 1, note: 'y' },
  { id: 'r3', name: 'Gamma', score: 3, note: 'z' },
]

function settle(connection) {
  const snapshot = connection.getSnapshot()
  const request = (snapshot.tabular ?? snapshot).state.requestState.pendingRequest
  if (request === null) return
  const source = createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: { comparators: createTabularComparators(), predicates: createTabularPredicates() },
  })
  const response = resolveClientTabularRequest(source, request)
  assert.equal(response.ok, true)
  assert.equal(connection.synchronizeView(response.value).ok, true)
}

function setup(create, { unsettled = false, ...options } = {}) {
  const window = new Window()
  const { document } = window
  const table = document.createElement('table')
  const root = document.createElement('div')
  document.body.append(table, root)
  const connection = create === createDataTable ? create({ columns, table, ...options }) : create({ columns, root, ...options })
  if (!unsettled) settle(connection)
  const state = () => {
    const snapshot = connection.getSnapshot()
    return (snapshot.tabular ?? snapshot).state
  }
  return { window, document, connection, state }
}

function trigger(document, connection, columnID) {
  const button = document.createElement('button')
  connection.bindSortTrigger(button, { columnID })
  document.body.append(button)
  return button
}

const sortOf = (state) => state().query.sort.map((rule) => `${rule.columnID}:${rule.direction}`)

for (const create of [createDataTable, createDataGrid]) {
  const name = create === createDataTable ? 'DataTable' : 'DataGrid'

  test(`DOM ${name} sort trigger replaces on a plain click and appends with a modifier`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const nameButton = trigger(document, connection, 'name')
      const scoreButton = trigger(document, connection, 'score')
      assert.equal(nameButton.hasAttribute('aria-pressed'), false)
      nameButton.click()
      assert.deepEqual(sortOf(state), ['name:ascending'])
      assert.equal(nameButton.getAttribute('data-sort-direction'), 'ascending')
      assert.equal(nameButton.hasAttribute('data-sort-priority'), false, 'one rule has no priority')

      scoreButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true, shiftKey: true }))
      assert.deepEqual(sortOf(state), ['name:ascending', 'score:ascending'])
      assert.equal(nameButton.getAttribute('data-sort-priority'), '1')
      assert.equal(scoreButton.getAttribute('data-sort-priority'), '2')

      scoreButton.click()
      assert.deepEqual(sortOf(state), ['score:descending'], 'a plain click leaves only this column and advances its own cycle')
      assert.equal(nameButton.hasAttribute('data-sort-direction'), false)
      assert.equal(scoreButton.hasAttribute('data-sort-priority'), false)

      scoreButton.click()
      assert.deepEqual(sortOf(state), [], 'the cycle ends unsorted')
      scoreButton.click()
      assert.deepEqual(sortOf(state), ['score:ascending'])
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} controls stay enabled and dispatch before any view has been accepted`, async () => {
    const { window, document, connection, state } = setup(create, { unsettled: true })
    try {
      const nameButton = trigger(document, connection, 'name')
      assert.equal(nameButton.hasAttribute('aria-disabled'), false, 'capability is unknown, not absent')
      const input = document.createElement('input')
      connection.bindFilterControl(input, { scope: 'column', columnID: 'name', id: 'name-filter', predicate: 'contains', debounce: 0 })
      assert.equal(input.disabled, false)
      nameButton.click()
      assert.deepEqual(sortOf(state), ['name:ascending'])
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} sort trigger reads keyboard gestures from keydown and cancels the default`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const nameButton = trigger(document, connection, 'name')
      const scoreButton = trigger(document, connection, 'score')
      const enter = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      nameButton.dispatchEvent(enter)
      assert.equal(enter.defaultPrevented, true, 'no synthetic click follows')
      assert.deepEqual(sortOf(state), ['name:ascending'])
      const shiftSpace = new window.KeyboardEvent('keydown', { key: ' ', shiftKey: true, bubbles: true, cancelable: true })
      scoreButton.dispatchEvent(shiftSpace)
      assert.equal(shiftSpace.defaultPrevented, true)
      assert.deepEqual(sortOf(state), ['name:ascending', 'score:ascending'])
      const repeat = new window.KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })
      scoreButton.dispatchEvent(repeat)
      assert.deepEqual(sortOf(state), ['name:ascending', 'score:ascending'], 'a held key does not cycle')
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} projects aria-sort on the primary header only`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const nameButton = trigger(document, connection, 'name')
      const scoreButton = trigger(document, connection, 'score')
      nameButton.click()
      scoreButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true, shiftKey: true }))
      const snapshot = connection.getSnapshot()
      const header = (columnID) => create === createDataTable
        ? getDataTableHeaderCellAttributes(snapshot, { columnID })
        : getTabularGridColumnHeaderAttributes({ snapshot, profile: 'data-grid', projection: connection.getProjection() }, { columnID })
      assert.equal(header('name')['aria-sort'], 'ascending')
      assert.equal(header('score')['aria-sort'], undefined, 'a secondary rule is not aria-sort')
      assert.equal(state().query.sort.length, 2)
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} disables a sort trigger whose column lacks the sort capability`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const noteButton = trigger(document, connection, 'note')
      assert.equal(noteButton.getAttribute('aria-disabled'), 'true')
      assert.equal(noteButton.hasAttribute('data-disabled'), true)
      noteButton.click()
      noteButton.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      assert.deepEqual(sortOf(state), [], 'the trigger does not dispatch')
      const nameButton = trigger(document, connection, 'name')
      assert.equal(nameButton.hasAttribute('aria-disabled'), false)
      assert.equal(nameButton.hasAttribute('data-disabled'), false)
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} filter control debounces input, flushes on Enter, change and blur, and never rewrites a focused control`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const input = document.createElement('input')
      document.body.append(input)
      connection.bindFilterControl(input, { scope: 'column', columnID: 'name', id: 'name-contains', predicate: 'contains', debounce: 20 })
      const filters = () => state().query.filters.map((filter) => `${filter.id}=${JSON.stringify(filter.value)}`)

      input.focus()
      input.value = 'al'
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      input.value = 'alp'
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      assert.deepEqual(filters(), [], 'input waits for the debounce')
      await new Promise((resolve) => setTimeout(resolve, 60))
      assert.deepEqual(filters(), ['name-contains="alp"'], 'one update for the burst')

      input.value = 'alph'
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      assert.deepEqual(filters(), ['name-contains="alph"'], 'Enter flushes a pending edit')

      input.value = 'alpha'
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      input.dispatchEvent(new window.Event('blur'))
      assert.deepEqual(filters(), ['name-contains="alpha"'], 'blur flushes a pending edit')

      // An outside change reflects only while the control has no focus and no pending edit.
      connection.handleEvent({ type: 'set-filter', filter: { id: 'name-contains', scope: 'column', columnID: 'name', predicate: 'contains', value: 'beta' } })
      assert.equal(input.value, 'alpha', 'a focused control is not rewritten')
      input.blur()
      assert.equal(input.value, 'beta', 'blur itself reflects a change that arrived while the control had focus')

      input.value = ''
      input.dispatchEvent(new window.Event('change', { bubbles: true }))
      assert.deepEqual(filters(), [], 'an empty text removes the filter')
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} filter control does not send a text again that was sent before the filter changed`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const input = document.createElement('input')
      document.body.append(input)
      connection.bindFilterControl(input, { scope: 'column', columnID: 'name', id: 'name-contains', predicate: 'contains', debounce: 0 })
      input.focus()
      input.value = 'old'
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      assert.deepEqual(state().query.filters.map(({ value }) => value), ['old'])
      connection.handleEvent({ type: 'remove-filter', id: 'name-contains' })
      input.dispatchEvent(new window.Event('change', { bubbles: true }))
      input.blur()
      assert.deepEqual([state().query.filters, input.value], [[], ''])
      // A page may write the control itself and tell only of the change.
      input.value = 'given'
      input.dispatchEvent(new window.Event('change', { bubbles: true }))
      assert.deepEqual(state().query.filters.map(({ value }) => value), ['given'])
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} filter control applies parse and format and updates a select immediately`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const input = document.createElement('input')
      document.body.append(input)
      connection.bindFilterControl(input, {
        scope: 'global', id: 'search', predicate: 'search', debounce: 0,
        parse: (text) => text.trim() === '' ? null : { text, columnIDs: ['name', 'note'] },
      })
      input.value = 'alp'
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      assert.deepEqual(state().query.filters.map((filter) => filter.value), [{ text: 'alp', columnIDs: ['name', 'note'] }])
      input.blur()
      connection.refresh(true)
      assert.equal(input.value, 'alp', 'the default format shows a search value text')

      const select = document.createElement('select')
      for (const value of ['', 'Alpha', 'Beta']) {
        const option = document.createElement('option')
        option.value = value
        option.textContent = value || 'All'
        select.append(option)
      }
      document.body.append(select)
      connection.bindFilterControl(select, { scope: 'column', columnID: 'name', id: 'name-equals', predicate: 'equals' })
      select.value = 'Beta'
      select.dispatchEvent(new window.Event('input', { bubbles: true }))
      assert.deepEqual(state().query.filters.map((filter) => filter.id), ['search', 'name-equals'], 'a select has no debounce')
      select.value = ''
      select.dispatchEvent(new window.Event('change', { bubbles: true }))
      assert.deepEqual(state().query.filters.map((filter) => filter.id), ['search'])
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM ${name} filter control is disabled without the filter capability and its timer dies with the connection`, async () => {
    const { window, document, connection, state } = setup(create)
    try {
      const noScore = document.createElement('input')
      document.body.append(noScore)
      connection.bindFilterControl(noScore, { scope: 'column', columnID: 'score', id: 'score-equals', predicate: 'equals' })
      assert.equal(noScore.disabled, true)

      const pending = document.createElement('input')
      document.body.append(pending)
      connection.bindFilterControl(pending, { scope: 'column', columnID: 'name', id: 'name-contains', predicate: 'contains', debounce: 20 })
      pending.value = 'x'
      pending.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
      connection.disconnect()
      await new Promise((resolve) => setTimeout(resolve, 50))
      assert.deepEqual(state().query.filters, [], 'a disconnected binding does not dispatch')
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })
}

test('DOM sort trigger attributes are server-renderable', async () => {
  const { window, connection } = setup(createDataTable)
  try {
    connection.handleEvent({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace' })
    connection.handleEvent({ type: 'toggle-column-sort', columnID: 'score', mode: 'append' })
    const snapshot = connection.getSnapshot()
    assert.deepEqual({ ...getDataTableSortTriggerAttributes(snapshot, { columnID: 'score' }) }, {
      'data-sort-direction': 'ascending',
      'data-sort-priority': '2',
      'aria-disabled': undefined,
      'data-disabled': undefined,
    })
    assert.equal(getDataTableSortTriggerAttributes(snapshot, { columnID: 'note' })['aria-disabled'], 'true')
  } finally { connection.disconnect(); await window.happyDOM.close() }
})
