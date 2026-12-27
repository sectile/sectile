/** What a grid, a tree grid, a tree and a tree select do on a page: whose focus it is, and what becomes of an open edit. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createGrid } from '@sectile/core/grid'
import { createTree } from '@sectile/core/tree'
import { createTreeGridModelFromRows } from '@sectile/core/tree-grid'
import { Window } from 'happy-dom'
import { createCheckboxTree } from '../.verification-dist/checkbox-tree.js'
import { createGridControl } from '../.verification-dist/grid.js'
import { createTreeGrid } from '../.verification-dist/tree-grid.js'
import { createTreeSelect } from '../.verification-dist/tree-select.js'
import { createTreeView } from '../.verification-dist/tree-view.js'

const settle = async () => { for (let turn = 0; turn < 6; turn++) await Promise.resolve() }

/** Compares without printing the elements, which would print the whole window. */
const assertFocus = (document, element, message) => {
  const { activeElement } = document
  assert.ok(activeElement === element, `${message ?? 'the focus is elsewhere'}: ${activeElement?.outerHTML.slice(0, 160)}`)
}

async function page(run) {
  const window = new Window({ url: 'https://sectile.dev/composite' })
  const names = ['HTMLElement', 'HTMLInputElement', 'Node', 'document']
  const previous = Object.fromEntries(names.map(name => [name, globalThis[name]]))
  Object.assign(globalThis, Object.fromEntries(names.map(name => [name, window[name]])))
  const { document } = window
  // happy-dom checks fields, but its selectors do not know of it.
  const { querySelector, querySelectorAll, matches } = window.Element.prototype
  const isInvalid = element => element.tagName === 'INPUT' && !element.checkValidity()
  Object.assign(window.Element.prototype, {
    matches(selector) { return selector.startsWith(':invalid') ? isInvalid(this) : matches.call(this, selector) },
    querySelector(selector) { return selector.startsWith(':invalid') ? this.querySelectorAll(selector)[0] ?? null : querySelector.call(this, selector) },
    querySelectorAll(selector) { return selector.startsWith(':invalid') ? [...querySelectorAll.call(this, 'input')].filter(isInvalid) : querySelectorAll.call(this, selector) },
  })
  const outside = document.createElement('button')
  document.body.append(outside)
  const element = (tag, parent = document.body, attributes = {}) => {
    const created = document.createElement(tag)
    for (const [name, value] of Object.entries(attributes)) created.setAttribute(name, value)
    parent.append(created)
    return created
  }
  const press = (target, key, options = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  // A browser focuses what is pressed before it reports the click.
  const click = (target) => {
    let focusable = target
    while (focusable !== null && focusable.tabIndex < 0 && !focusable.hasAttribute('tabindex')) focusable = focusable.parentElement
    ;(focusable ?? document.body).focus()
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  }
  try { await run({ window, document, outside, element, press, click }) }
  finally {
    Object.assign(globalThis, previous)
    window.close()
  }
}

const CELLS = [['a1', 'a2'], ['b1', 'b2']]

/** A grid and a tree grid with the same cells, so that both are held to the same answers. */
const GRIDS = {
  grid: {
    create: options => createGridControl({ rows: CELLS, ...options }),
    bind: (connection, elements) => { for (const [id, cell] of elements) connection.setCellAttributes(cell, id) },
    configuration: { grid: createGrid(CELLS) },
    edits: log => ({ onEditStart: id => log.push(`start ${id}`), onEditCommit: id => log.push(`commit ${id}`), onEditCancel: id => log.push(`cancel ${id}`) }),
  },
  'tree grid': {
    create: options => createTreeGrid({ rows: [{ id: 'a', parentID: null, cells: CELLS[0] }, { id: 'b', parentID: 'a', cells: CELLS[1] }], defaultExpandedValues: ['a'], ...options }),
    bind: (connection, elements) => { for (const [id, cell] of elements) connection.setCellAttributes(cell, id) },
    configuration: { model: createTreeGridModelFromRows([{ id: 'a', parentID: null, cells: CELLS[0] }, { id: 'b', parentID: 'a', cells: CELLS[1] }]) },
    edits: log => ({ onTransition: ({ result }) => {
      if (!result.ok) return
      for (const { type, id } of result.commands) if (type !== 'focus-element') log.push(`${type.split('-')[0].replace('begin', 'start')} ${id}`)
    } }),
  },
}

async function withGrid(kind, options, run) {
  await page(async (tools) => {
    const root = tools.element('div', undefined, options.root), log = []
    const connection = kind.create({ root, ...kind.edits(log), ...options.control })
    const cells = Object.fromEntries(CELLS.flat().map(id => [id, tools.element('div', root)]))
    kind.bind(connection, Object.entries(cells))
    try { await run({ ...tools, root, log, connection, cells, state: () => connection.getSnapshot().state }) }
    finally { connection.destroy() }
  })
}

for (const [name, kind] of Object.entries(GRIDS)) {
  test(`${name}: a new value of the owner never takes the focus from another control`, async () => {
    await withGrid(kind, { control: { highlightedValue: 'a1' } }, async ({ document, outside, connection, cells }) => {
      outside.focus()
      assert.equal(connection.syncControlledValues({ highlightedValue: 'b2' }).ok, true)
      await settle()
      assertFocus(document, outside)
      assert.equal(cells.b2.tabIndex, 0)
    })
  })

  test(`${name}: an arrow moves the focus with the cursor, also when the owner accepts it later`, async () => {
    const heard = []
    await withGrid(kind, { control: { highlightedValue: 'a1', onHighlightedValueChange: change => heard.push(change.value ?? change) } }, async ({ document, press, connection, cells }) => {
      cells.a1.focus()
      assert.equal(press(cells.a1, 'ArrowRight'), true)
      assert.deepEqual(heard, ['a2'])
      assert.equal(connection.syncControlledValues({ highlightedValue: 'a2' }).ok, true)
      await settle()
      assertFocus(document, cells.a2)
    })
  })

  test(`${name}: a first visit starts at the chosen cell or the first one, and a press on empty space does not`, async () => {
    for (const [control, start] of [[{}, 'a1'], [{ defaultValue: 'b1' }, 'b1'], [{ defaultValue: 'a2', disabledItems: ['a2'] }, 'a1'], [{ disabled: true }, null]]) {
      await withGrid(kind, { control }, async ({ document, outside, connection, root, cells, state }) => {
        assert.equal(root.tabIndex, start === null ? -1 : 0)
        outside.focus()
        connection.focusCurrent()
        await settle()
        if (start === null) { assert.equal(state().cursor.current, null); return }
        assertFocus(document, cells[start])
        assert.deepEqual([state().cursor.current, root.tabIndex, cells[start].tabIndex], [start, -1, 0])
      })
    }
    await withGrid(kind, {}, async ({ window, document, root, cells, state }) => {
      const { matches } = window.Element.prototype
      let byKey = false
      root.matches = selector => selector === ':focus-visible' ? byKey : matches.call(root, selector)
      root.focus(); await settle()
      assertFocus(document, root)
      assert.equal(state().cursor.current, null)
      root.blur(); byKey = true
      root.focus(); await settle()
      assertFocus(document, cells.a1)
    })
  })

  test(`${name}: an open edit takes the place of its cell among the tab stops while the focus is in it`, async () => {
    await withGrid(kind, { control: { defaultHighlightedValue: 'a1' } }, async ({ document, outside, element, press, cells, connection, state }) => {
      const editor = element('input', cells.a1, { required: '' })
      editor.value = 'text'
      connection.handleEvent('start-edit'); await settle()
      assertFocus(document, editor)
      assert.equal(cells.a1.tabIndex, -1)
      editor.value = ''
      outside.focus(); await settle()
      assert.deepEqual([state().editMode, cells.a1.tabIndex], ['editing', 0], 'an edit that cannot be saved stays open, and its cell can be reached')
      editor.focus()
      assert.equal(cells.a1.tabIndex, -1)
      press(editor, 'Escape'); await settle()
      assertFocus(document, cells.a1)
      assert.equal(cells.a1.tabIndex, 0)
    })
  })

  test(`${name}: an edit keeps its keys to itself and gives the focus back to its cell`, async () => {
    await withGrid(kind, { control: { defaultHighlightedValue: 'a1' } }, async ({ document, element, press, state, log, cells }) => {
      const editor = element('input', cells.a1)
      cells.a1.focus()
      assert.equal(press(cells.a1, 'Enter'), true)
      await settle()
      assertFocus(document, editor)
      assert.equal(press(editor, 'ArrowLeft'), false)
      assert.equal(press(editor, 'Enter', { isComposing: true }), false)
      assert.equal(state().editMode, 'editing')
      assert.equal(press(editor, 'Escape'), true)
      await settle()
      assertFocus(document, cells.a1)
      assert.equal(state().editMode, 'navigation')
      assert.deepEqual(log, ['start a1', 'cancel a1'])
    })
  })

  test(`${name}: an edit is kept when the person presses another cell, a button of the page or Tab`, async () => {
    for (const leave of ['cell', 'outside', 'tab']) {
      await withGrid(kind, { control: { defaultHighlightedValue: 'a1' } }, async ({ outside, element, press, click, state, log, cells }) => {
        const editor = element('input', cells.a1)
        cells.a1.focus(); press(cells.a1, 'Enter'); await settle()
        if (leave === 'cell') click(cells.b1)
        else if (leave === 'outside') click(outside)
        else { assert.equal(press(editor, 'Tab'), false); outside.focus() }
        await settle()
        assert.equal(state().editMode, 'navigation', leave)
        assert.deepEqual(log, ['start a1', 'commit a1'], leave)
        assert.equal(state().cursor.current, leave === 'cell' ? 'b1' : 'a1', leave)
      })
    }
  })

  test(`${name}: an invalid field keeps its edit open and is marked, without holding a focus that left`, async () => {
    await withGrid(kind, { control: { defaultHighlightedValue: 'a1' } }, async ({ document, window, outside, element, press, click, state, log, cells }) => {
      const editor = element('input', cells.a1, { required: '' })
      cells.a1.focus(); press(cells.a1, 'Enter'); await settle()
      assert.equal(press(editor, 'Enter'), true)
      assert.equal(state().editMode, 'editing')
      assert.equal(editor.getAttribute('aria-invalid'), 'true')
      click(cells.b1); await settle()
      assert.equal(state().cursor.current, 'a1')
      assertFocus(document, editor)
      click(outside); await settle()
      assert.equal(state().editMode, 'editing')
      assertFocus(document, outside)
      editor.focus(); editor.value = '3'
      editor.dispatchEvent(new window.Event('input', { bubbles: true }))
      assert.equal(editor.hasAttribute('aria-invalid'), false)
      press(editor, 'Enter')
      assert.deepEqual(log, ['start a1', 'commit a1'])
    })
  })

  test(`${name}: the popup that an editor controls belongs to its edit`, async () => {
    await withGrid(kind, { control: { defaultHighlightedValue: 'a1' } }, async ({ outside, element, press, state, cells }) => {
      const editor = element('input', cells.a1, { role: 'combobox', 'aria-controls': 'options' })
      const list = element('div', undefined, { id: 'options' }), option = element('button', list)
      cells.a1.focus(); press(cells.a1, 'Enter'); await settle()
      option.focus(); await settle()
      assert.equal(state().editMode, 'editing')
      editor.focus(); outside.focus(); await settle()
      assert.equal(state().editMode, 'navigation')
    })
  })

  test(`${name}: a control inside a cell acts for itself, and the person is in that cell`, async () => {
    await withGrid(kind, {}, async ({ document, element, press, click, state, cells }) => {
      const button = element('button', cells.a2), field = element('input', cells.b2)
      let pressed = 0
      button.addEventListener('click', () => { pressed++ })
      click(button); await settle()
      assert.equal(pressed, 1)
      assertFocus(document, button)
      assert.equal(state().cursor.current, 'a2')
      assert.equal(state().selection.has('a2'), false)
      assert.equal(press(button, 'Enter'), false)
      assert.equal(press(button, 'ArrowLeft'), true); await settle()
      assertFocus(document, cells.a1)
      click(field); await settle()
      assert.equal(press(field, 'ArrowLeft'), false)
      assertFocus(document, field)
      assert.equal(state().cursor.current, 'b2')
    })
  })

  test(`${name}: arrows follow the reading direction, and a direction of the author stays without one`, async () => {
    await withGrid(kind, { control: { direction: 'rtl' } }, async ({ root, press, state, cells }) => {
      assert.equal(root.getAttribute('dir'), 'rtl')
      cells.a1.focus(); press(cells.a1, 'ArrowLeft')
      assert.equal(state().cursor.current, 'a2')
    })
    await withGrid(kind, { root: { dir: 'rtl', 'aria-label': 'Prices' }, control: { label: 'Other' } }, async ({ root, connection }) => {
      assert.equal(root.getAttribute('dir'), 'rtl')
      assert.equal(root.getAttribute('aria-label'), 'Prices')
      assert.equal(connection.configure({ ...kind.configuration, direction: 'ltr' }).ok, true)
      assert.equal(root.getAttribute('dir'), 'ltr')
    })
  })

  test(`${name}: an edit that the application opens takes the focus from inside, but not from a field or from elsewhere`, async () => {
    for (const from of ['button', 'field', 'outside']) {
      await withGrid(kind, { control: { highlightedValue: 'a1', editMode: 'navigation' } }, async ({ document, outside, element, state, connection, cells }) => {
        const editor = element('input', cells.a2)
        const held = from === 'outside' ? outside : element(from === 'button' ? 'button' : 'input', cells.a1)
        held.focus()
        assert.equal(connection.syncControlledValues({ highlightedValue: 'a2', editMode: 'editing' }).ok, true)
        await settle()
        assert.equal(state().editMode, 'editing', from)
        assertFocus(document, from === 'button' ? editor : held, from)
      })
    }
  })

  test(`${name}: new rules take their place without a new connection, and keep the person and the edit`, async () => {
    await withGrid(kind, { control: { defaultHighlightedValue: 'a1' } }, async ({ document, element, press, state, connection, cells }) => {
      const editor = element('input', cells.a1)
      cells.a1.focus(); press(cells.a1, 'Enter'); await settle()
      assert.equal(connection.configure({ ...kind.configuration, disabledItems: ['b2'] }).ok, true)
      await settle()
      assert.equal(state().editMode, 'editing')
      assertFocus(document, editor)
      assert.equal(cells.b2.getAttribute('aria-disabled'), 'true')
      assert.equal(cells.b1.hasAttribute('aria-disabled'), false)
      connection.configure(kind.configuration)
      assert.equal(cells.b2.hasAttribute('aria-disabled'), false)
    })
  })

  test(`${name}: a disconnected control leaves the page alone and gives back what its author wrote`, async () => {
    await withGrid(kind, { root: { role: 'presentation' }, control: { defaultHighlightedValue: 'a1' } }, async ({ root, press, connection, cells }) => {
      assert.notEqual(root.getAttribute('role'), 'presentation')
      connection.disconnect()
      assert.equal(root.getAttribute('role'), 'presentation')
      assert.equal(press(cells.a1, 'ArrowRight'), false)
      assert.equal(connection.syncControlledValues({}).error.code, 'connection-destroyed')
    })
  })
}

test('tree grid: closing a branch keeps the edit of a cell that stays and leaves the one of a cell that hides', async () => {
  const { 'tree grid': kind } = GRIDS
  for (const [cell, mode, expected] of [['a1', 'editing', ['start a1']], ['b1', 'navigation', ['start b1', 'commit b1']]]) {
    await withGrid(kind, {}, async ({ element, press, click, state, log, connection, cells }) => {
      const disclosure = element('button', cells.a1), arrow = element('button', cells.a2)
      connection.setDisclosureAttributes(disclosure, 'a'); connection.setDisclosureAttributes(arrow, 'a')
      assert.equal(arrow.getAttribute('aria-expanded'), 'true')
      element('input', cells[cell])
      cells[cell].focus(); press(cells[cell], 'Enter'); await settle()
      click(disclosure); await settle()
      assert.equal(state().editMode, mode)
      assert.deepEqual(log, expected)
      assert.equal(state().cursor.current, 'a1')
      // Every element that shows the branch follows it.
      assert.deepEqual([disclosure, arrow].map(button => button.getAttribute('aria-expanded')), ['false', 'false'])
    })
  }
})

test('tree grid: a button that would hide an edit which cannot be saved leads back to its field', async () => {
  const { 'tree grid': kind } = GRIDS
  await withGrid(kind, {}, async ({ document, element, press, click, state, cells, connection }) => {
    const disclosure = element('button', cells.a1), editor = element('input', cells.b1, { required: '' })
    connection.setDisclosureAttributes(disclosure, 'a')
    cells.b1.focus(); press(cells.b1, 'Enter'); await settle()
    click(disclosure); await settle()
    assertFocus(document, editor)
    assert.deepEqual([state().editMode, state().cursor.current, state().expansion.has('a')], ['editing', 'b1', true])
    assert.equal(editor.getAttribute('aria-invalid'), 'true')
  })
})

test('tree grid: a bound editor shows the text of its cell, and the text is saved however the edit is left', async () => {
  const texts = { a1: 'one', a2: 'two', b1: 'three', b2: 'four' }, saved = []
  const { 'tree grid': kind } = GRIDS
  await withGrid(kind, { control: {
    getCellValue: id => texts[id], setCellValue: (id, value) => { texts[id] = value; saved.push([id, value]) },
  } }, async ({ window, element, press, click, connection, cells }) => {
    const editor = element('input', cells.a1)
    connection.bindEditor(editor, { id: 'a1', label: 'Name' })
    cells.a1.focus(); press(cells.a1, 'Enter'); await settle()
    assert.equal(editor.value, 'one')
    editor.value = 'uno'; editor.dispatchEvent(new window.Event('input', { bubbles: true }))
    click(cells.b2); await settle()
    assert.deepEqual(saved, [['a1', 'uno']])
    cells.a1.focus(); press(cells.a1, 'Enter'); await settle()
    editor.value = 'dos'; editor.dispatchEvent(new window.Event('input', { bubbles: true }))
    // What is typed is saved at once, so canceling puts the earlier text back.
    assert.equal(texts.a1, 'dos')
    press(editor, 'Escape'); await settle()
    assert.equal(texts.a1, 'uno')
  })
})

const NODES = [{ id: 'root', parentID: null }, { id: 'leaf', parentID: 'root' }, { id: 'last', parentID: null }]
const TREES = { 'tree view': createTreeView, 'checkbox tree': createCheckboxTree }

async function withTree(create, options, run) {
  await page(async (tools) => {
    const root = tools.element('ul')
    const connection = create({ nodes: NODES, root, ...options })
    const rows = Object.fromEntries(NODES.map(({ id }) => [id, tools.element('li', root)]))
    for (const [id, row] of Object.entries(rows)) connection.setItemAttributes(row, { id })
    try { await run({ ...tools, root, rows, connection, state: () => connection.getSnapshot().state }) }
    finally { connection.destroy() }
  })
}

for (const [name, create] of Object.entries(TREES)) {
  test(`${name}: a branch that the owner closes keeps a person inside the tree, and leaves another control alone`, async () => {
    await withTree(create, { expandedValues: ['root'] }, async ({ document, outside, rows, connection, state }) => {
      rows.leaf.focus()
      assert.equal(state().cursor.current, 'leaf')
      connection.syncControlledValues({ expandedValues: [] }); await settle()
      assert.equal(state().cursor.current, 'root')
      assertFocus(document, rows.root)
      connection.syncControlledValues({ expandedValues: ['root'] })
      rows.leaf.focus(); outside.focus()
      connection.syncControlledValues({ expandedValues: [] }); await settle()
      assertFocus(document, outside)
    })
  })

  test(`${name}: a first visit starts at the chosen row that shows, or at the first one`, async () => {
    for (const [options, start] of [[{}, 'root'], [{ defaultValue: ['last'] }, 'last'], [{ defaultValue: ['leaf'] }, 'root']]) {
      await withTree(create, options, async ({ document, outside, root, rows, connection, state }) => {
        outside.focus()
        assert.equal(root.tabIndex, 0)
        connection.focusCurrent(); await settle()
        assertFocus(document, rows[start])
        assert.deepEqual([state().cursor.current, root.tabIndex, state().selection.selected], [start, -1, options.defaultValue ?? []])
      })
    }
  })

  test(`${name}: a disclosure opens its branch without choosing the row`, async () => {
    await withTree(create, {}, async ({ element, click, rows, connection, state }) => {
      const disclosure = element('button', rows.root)
      connection.setDisclosureAttributes(disclosure, 'root')
      click(disclosure); await settle()
      assert.equal(state().expansion.has('root'), true)
      assert.equal(state().selection.size, 0)
      assert.equal(state().cursor.current, 'root')
      assert.equal(disclosure.getAttribute('aria-expanded'), 'true')
      connection.releaseDisclosure(disclosure, 'root')
      click(rows.last)
      assert.equal(state().cursor.current, 'last')
    })
  })

  test(`${name}: other rows take the place of the old ones, and the person stays at a row that is still there`, async () => {
    await withTree(create, { defaultExpandedValues: ['root'] }, async ({ document, element, root, rows, connection, state }) => {
      rows.leaf.focus()
      const tree = createTree([{ id: 'first', parentID: null }, { id: 'leaf', parentID: 'first' }])
      assert.equal(connection.configure({ tree }).ok, true); await settle()
      // Its new parent is closed, so the nearest row that shows is that parent.
      assert.equal(state().cursor.current, 'first')
      const first = element('li', root)
      connection.setItemAttributes(first, { id: 'first' })
      assert.equal(first.getAttribute('aria-level'), '1')
      assert.equal(first.tabIndex, 0)
      connection.releaseItem(rows.last, 'last')
      assert.equal(document.activeElement === rows.last, false)
    })
  })
}

test('tree view: a person whose row is removed goes to a row that is left, unless they went away before', async () => {
  const tree = createTree(NODES.slice(0, 2))
  await withTree(createTreeView, {}, async ({ document, rows, connection, state }) => {
    rows.last.focus()
    rows.last.remove(); connection.releaseItem(rows.last, 'last')
    connection.configure({ tree }); await settle()
    assert.equal(state().cursor.current, 'root')
    assertFocus(document, rows.root)
  })
  await withTree(createTreeView, {}, async ({ document, rows, connection }) => {
    rows.last.focus(); rows.last.blur(); await settle()
    rows.last.remove(); connection.releaseItem(rows.last, 'last')
    connection.configure({ tree }); await settle()
    assertFocus(document, document.body)
  })
})

async function withSelect(options, run) {
  await page(async (tools) => {
    const form = tools.element('form'), input = tools.element('input', form), popup = tools.element('ul', form)
    const log = []
    const connection = createTreeSelect({ nodes: NODES, input, popup, position: false,
      onSearch: ({ query }) => log.push(`search ${query}`), onHighlightedValueChange: id => log.push(`highlight ${id}`), ...options })
    const rows = Object.fromEntries(NODES.map(({ id }) => [id, tools.element('li', popup)]))
    for (const [id, row] of Object.entries(rows)) connection.setItemAttributes(row, { id })
    const type = (text) => { input.value = text; input.dispatchEvent(new tools.window.Event('input', { bubbles: true })) }
    try { await run({ ...tools, input, popup, rows, log, connection, type, state: () => connection.getSnapshot().state }) }
    finally { connection.destroy() }
  })
}

test('tree select: Enter on a row that cannot be chosen is still a key of the open popup', async () => {
  await withSelect({ defaultOpen: true, disabledItems: ['last'] }, async ({ input, press, connection, state }) => {
    connection.handleEvent({ type: 'focus', id: 'root' })
    assert.equal(press(input, 'Enter'), true)
    assert.equal(state().view.expansion.has('root'), true)
    assert.equal(state().open, true)
  })
  await withSelect({ defaultOpen: true, readOnly: true, defaultExpandedValues: ['root'] }, async ({ input, press, connection, state }) => {
    connection.handleEvent({ type: 'focus', id: 'leaf' })
    assert.equal(press(input, 'Enter'), true)
    assert.equal(state().selection.size, 0)
  })
  // Without an open popup, Enter sends the form as in any other field.
  await withSelect({}, async ({ input, press }) => { assert.equal(press(input, 'Enter'), false) })
})

test('tree select: an event writes only the rows that it changes, and one row does not write the input again', async () => {
  await withSelect({ defaultOpen: true, defaultExpandedValues: ['root'], selectionMode: 'multiple' }, async ({ window, input, press, connection, rows }) => {
    const written = []
    const observer = new window.MutationObserver(records => written.push(...records.map(({ target, attributeName }) => [target, attributeName])))
    for (const element of [input, ...Object.values(rows)]) observer.observe(element, { attributes: true })
    const changes = async () => {
      await settle(); written.push(...observer.takeRecords().map(({ target, attributeName }) => [target, attributeName]))
      return written.splice(0).map(([target, name]) => `${target === input ? 'input' : Object.keys(rows).find(id => rows[id] === target)} ${name}`)
    }
    press(input, 'ArrowDown')
    assert.deepEqual(await changes(), ['input aria-activedescendant'])
    connection.handleEvent({ type: 'select', id: 'last' })
    assert.deepEqual([...new Set(await changes())].sort(), ['input aria-activedescendant', 'last aria-selected'])
    connection.setItemAttributes(rows.root, { id: 'root' })
    assert.deepEqual(await changes(), [])
  })
})

test('tree select: other rows and rules keep the search, its answer and the person', async () => {
  await withSelect({}, async ({ input, press, type, connection, state, log, rows }) => {
    type('le')
    assert.equal(connection.resolveSearch(state().request, ['leaf']), true)
    assert.equal(state().view.cursor.current, 'leaf')
    log.length = 0
    const tree = createTree([...NODES, { id: 'more', parentID: 'root' }])
    assert.equal(connection.configure({ tree, disabledItems: ['last'] }).ok, true)
    assert.deepEqual(log, [], 'nothing is searched again')
    assert.equal(state().pending, false)
    assert.equal(state().view.cursor.current, 'leaf')
    assert.equal(connection.tree, tree)
    assert.equal(rows.last.getAttribute('aria-disabled'), 'true')
    press(input, 'Enter')
    assert.deepEqual([...state().selection.selected], ['leaf'])
  })
})

test('tree select: an owner that finds the rows itself is not asked for them', async () => {
  await withSelect({ inputValue: '' }, async ({ type, connection, state, log }) => {
    type('le')
    log.length = 0
    assert.equal(connection.syncControlledValues({ inputValue: 'le', matches: ['leaf'] }).ok, true)
    assert.deepEqual([log, state().pending, state().view.cursor.current], [[], false, 'leaf'])
  })
})

test('tree select: a form that starts over gives back the values that the control keeps itself', async () => {
  await withSelect({ defaultValue: ['last'], defaultExpandedValues: ['root'] }, async ({ connection, state, press, input }) => {
    connection.handleEvent('open')
    connection.handleEvent({ type: 'focus', id: 'leaf' })
    press(input, 'Enter')
    assert.deepEqual([...state().selection.selected], ['leaf'])
    const start = { value: ['last'], expandedValues: [], open: false, inputValue: '' }
    assert.equal(connection.configure({ tree: connection.tree }, start).ok, true)
    assert.deepEqual([[...state().selection.selected], [...state().expansion.ids], state().open], [['last'], [], false])
    assert.equal(connection.syncControlledValues({ value: ['leaf'] }).ok, false, 'any other update leaves them to the control')
  })
})

test('tree select: a start in a closed branch stands at the row that hides it', async () => {
  await withSelect({ defaultOpen: true, defaultHighlightedValue: 'leaf' }, async ({ state }) => {
    assert.equal(state().view.cursor.current, 'root')
  })
})

test('tree select: rules that come with a disabled control do not lose the row of the person', async () => {
  await withSelect({ expandedValues: ['root'], defaultHighlightedValue: 'leaf', defaultOpen: true }, async ({ connection, state }) => {
    assert.equal(connection.configure({ tree: connection.tree, disabled: true }, { expandedValues: [] }).ok, true)
    assert.equal(state().view.cursor.current, 'root')
  })
})

test('tree select: a composition that a suspension cuts off does not keep the text from the control', async () => {
  await withSelect({}, async ({ window, input, type, connection, log }) => {
    input.dispatchEvent(new window.Event('compositionstart'))
    connection.suspend(); connection.resume()
    type('le')
    assert.deepEqual(log, ['search le'])
  })
})

test('tree select: a disclosure and a control inside a row do not choose it', async () => {
  await withSelect({ defaultOpen: true, policies: { selectable: () => true } }, async ({ element, press, click, rows, connection, state }) => {
    const disclosure = element('button', rows.root), link = element('a', rows.last, { href: '#' })
    connection.setDisclosureAttributes(disclosure, 'root')
    click(disclosure)
    assert.equal(state().view.expansion.has('root'), true)
    assert.equal(disclosure.getAttribute('aria-expanded'), 'true')
    click(link)
    assert.equal(press(link, 'Enter'), false)
    assert.equal(state().selection.size, 0)
    connection.releaseDisclosure(disclosure, 'root')
    connection.handleEvent({ type: 'set-expanded', id: 'root', open: false })
    assert.equal(disclosure.getAttribute('aria-expanded'), 'true', 'a released element is left alone')
  })
})
