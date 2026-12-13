import assert from 'node:assert/strict'; import test from 'node:test'; import { unwrap } from '@sectile/core/result'; import { createGridControl } from '../.verification-dist/grid.js'
test('DOM grid owns cell selection, navigation, and edit authority', () => { const root = new FakeElement(); const a = new FakeElement(); const b = new FakeElement(); const grid = createGridControl({ root, rows: [['a', 'b']], defaultHighlightedValue: 'a' }); grid.setCellAttributes(a, 'a'); grid.setCellAttributes(b, 'b'); grid.handleEvent('right'); grid.handleEvent('select'); assert.equal(grid.getSnapshot().state.cursor.current, 'b'); assert.deepEqual(grid.getSnapshot().state.selection.selected, ['b']); assert.equal(b.attributes.get('aria-selected'), 'true'); assert.equal(b.focused, true) })
test('DOM grid derives disabled cells and emits controlled edit proposals', () => { const root = new FakeElement(); const events = []; const grid = createGridControl({ root, rows: [['a', 'b', 'c']], highlightedValue: 'a', value: null, editMode: 'navigation', disabledItems: ['b'], onHighlightedValueChange: (value) => events.push(['highlight', value]), onValueChange: (value) => events.push(['value', value]), onEditModeChange: (value) => events.push(['mode', value]), onEditStart: (id) => events.push(['start', id]) }); const b = new FakeElement(); grid.setCellAttributes(b, 'b'); assert.equal(b.attributes.get('aria-disabled'), 'true'); grid.handleEvent('right'); assert.equal(grid.getSnapshot().state.cursor.current, 'a'); unwrap(grid.syncControlledValues({ highlightedValue: 'c', value: null, editMode: 'navigation' })); grid.handleEvent('select'); grid.handleEvent('start-edit'); assert.deepEqual(events, [['highlight', 'c'], ['value', 'c'], ['mode', 'editing'], ['start', 'c']]); assert.equal(unwrap(grid.syncControlledValues({ highlightedValue: 'c', value: 'c', editMode: 'editing' })).state.editMode, 'editing'); assert.equal(grid.syncControlledValues({ highlightedValue: 'c' }).ok, false) })
test('DOM grid drains committed publication before rethrowing the first callback failure', () => { const trace = []; const firstError = new Error('value callback failed'); const root = new FakeElement(); const b = new FakeElement(); const grid = createGridControl({ root, rows: [['a', 'b']], defaultValue: 'a', defaultHighlightedValue: 'a', defaultEditMode: 'navigation', onValueChange: (value) => { trace.push(`value:${value}`); throw firstError }, onHighlightedValueChange: (value) => trace.push(`highlight:${value}`), onEditModeChange: (mode) => trace.push(`mode:${mode}`), onEditStart: (id) => trace.push(`start:${id}`), onUpdate: () => trace.push('update') }); grid.setCellAttributes(b, 'b'); grid.subscribe((snapshot) => trace.push(`subscriber:${snapshot.revision}`)); assert.throws(() => grid.handleEvent({ type: 'start-edit', id: 'b' }), (error) => error === firstError); assert.deepEqual(trace, ['value:b', 'highlight:b', 'mode:editing', 'start:b', 'subscriber:1', 'update']); assert.deepEqual(grid.getSnapshot().state.selection.selected, ['b']); assert.equal(grid.getSnapshot().state.cursor.current, 'b'); assert.equal(grid.getSnapshot().state.editMode, 'editing'); assert.equal(b.attributes.get('aria-selected'), 'true') })
test('DOM grid enforces per-cell disabled and read-only selection semantics', () => { const dynamic = createGridControl({ root: new FakeElement(), rows: [['a', 'b']], defaultHighlightedValue: 'a' }); const b = new FakeElement(); dynamic.setCellAttributes(b, 'b', { disabled: true }); assert.equal(b.attributes.get('aria-disabled'), 'true'); dynamic.handleEvent('right'); assert.equal(dynamic.getSnapshot().state.cursor.current, 'a'); const readOnly = createGridControl({ root: new FakeElement(), rows: [['a', 'b']], defaultHighlightedValue: 'a', readOnly: true }); assert.equal(readOnly.handleEvent('right'), true); assert.equal(readOnly.getSnapshot().state.cursor.current, 'b'); assert.equal(readOnly.handleEvent('select'), false); assert.deepEqual(readOnly.getSnapshot().state.selection.selected, []) })
test('DOM grid maps Home, End, Ctrl+Home and Ctrl+End onto the row and grid edges and leaves them alone while editing', () => {
  const root = new FakeElement()
  const cells = new Map([['a', new FakeElement()], ['b', new FakeElement()], ['c', new FakeElement()], ['d', new FakeElement()]])
  const grid = createGridControl({ root, rows: [['a', 'b'], ['c', 'd']], defaultHighlightedValue: 'd' })
  for (const [id, element] of cells) grid.setCellAttributes(element, id)
  const press = (key, modifiers = {}) => {
    const event = { key, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, ...modifiers }
    for (const listener of root.listeners.get('keydown') ?? []) listener(event)
    return event
  }
  const current = () => grid.getSnapshot().state.cursor.current
  assert.equal(press('Home').defaultPrevented, true)
  assert.equal(current(), 'c', 'Home goes to the first cell of the row')
  press('End')
  assert.equal(current(), 'd')
  press('Home', { ctrlKey: true })
  assert.equal(current(), 'a', 'Ctrl+Home goes to the first cell of the grid')
  press('End', { metaKey: true })
  assert.equal(current(), 'd')
  press('End')
  assert.equal(current(), 'd', 'a cursor already at the edge stays')
  grid.handleEvent('start-edit')
  press('Home')
  assert.equal(current(), 'd', 'Home belongs to the editor while a cell is edited')
})
class FakeElement { attributes = new Map(); listeners = new Map(); tabIndex = -1; focused = false; setAttribute(name, value) { this.attributes.set(name, value) } removeAttribute(name) { this.attributes.delete(name) } focus() { this.focused = true } addEventListener(type, listener) { const set = this.listeners.get(type) ?? new Set(); set.add(listener); this.listeners.set(type, set) } removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) } contains(target) { return target === this } }
