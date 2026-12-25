/* Composite evidence: what the owner of a tree, a grid or a tree grid changes, and what it holds against a proposal */
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyGridEvent, createGridState, reconcileGridState, synchronizeGridState } from '../../.verification-dist/internal/composites/grid-control.composite.js'
import { applyTreeGridEvent, createTreeGridState, reconcileTreeGridState, synchronizeTreeGridState } from '../../.verification-dist/internal/composites/tree-grid.composite.js'
import { createTreeViewState, synchronizeTreeViewState } from '../../.verification-dist/internal/composites/tree-view.composite.js'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createTreeGridModelFromRows } from '../../.verification-dist/tree-grid.js'
import { createTreeSelection } from '../../.verification-dist/tree-view.js'
import { powerset, unwrap } from '../support.mjs'

const NODES = [
  { id: 'root', parentID: null }, { id: 'child', parentID: 'root' }, { id: 'leaf', parentID: 'child' },
  { id: 'other', parentID: 'root' }, { id: 'second', parentID: null },
]
const ROWS = [
  { id: 'root', parentID: null, cells: ['root-0', null, 'root-2'] },
  { id: 'child', parentID: 'root', cells: [null, 'child-1', null] },
  { id: 'leaf', parentID: 'child', cells: ['leaf-0', 'leaf-1', 'leaf-2'] },
  { id: 'second', parentID: null, cells: ['second-0', 'second-1', null] },
]
const POLICIES = [undefined, (id) => !id.startsWith('root'), (id) => id.startsWith('second')]

function expectedRow(tree, shown, wanted, chosen, usable) {
  const candidates = [...tree.ancestorsOf(wanted) ?? [], ...chosen, ...shown]
  return candidates.find((id) => shown.includes(id) && usable(id)) ?? null
}

test('every owner update of a tree leaves its cursor on a row that a person sees', () => {
  const tree = createTree(NODES), smaller = createTree(NODES.filter(({ id }) => id !== 'leaf' && id !== 'child'))
  const branches = [...powerset(['root', 'child'])]
  let updates = 0
  for (const expanded of branches) for (const current of [null, ...tree.visible(expanded).ids]) for (const selected of [[], ['leaf'], ['second']]) {
    const state = createTreeViewState(tree, { expanded, current, selected })
    for (const domain of [tree, smaller]) for (const next of [undefined, ...branches]) for (const given of [undefined, null, 'root', 'other', 'second', 'missing']) for (const chosen of [undefined, [], ['other']]) {
      for (const eligible of POLICIES) for (const focused of [false, true]) {
        const usable = (id) => eligible?.(id) !== false
        const input = { ...(next && { expanded: next }), ...(given !== undefined && { current: given }), ...(chosen && { selected: chosen }), focused }
        const result = unwrap(synchronizeTreeViewState(domain, state, input, { selectionMode: 'single', ...(eligible && { eligible }) }))
        const shown = domain.visible((next ?? expanded).filter((id) => domain.has(id))).ids
        const kept = (chosen ?? selected).filter((id) => domain.has(id))
        const enters = chosen?.[0] !== undefined && chosen[0] !== selected[0] && !focused && shown.includes(chosen[0]) && usable(chosen[0])
        const wanted = given !== undefined ? given : enters ? chosen[0] : current
        const stays = wanted === null || (shown.includes(wanted) && (given !== undefined || usable(wanted)))
        assert.equal(result.cursor.current, stays ? wanted : expectedRow(domain, shown, wanted, kept, usable))
        assert.deepEqual(result.selection.selected, kept)
        assert.deepEqual(result.expansion.ids, domain.preorder().ids.filter((id) => (next ?? expanded).includes(id)))
        updates += 1
      }
    }
  }
  assert.equal(updates, 55_080)
})

test('an owner update that changes nothing keeps the state itself', () => {
  const tree = createTree(NODES), state = createTreeViewState(tree, { expanded: ['root'], current: 'child', selected: ['second'] })
  assert.equal(unwrap(synchronizeTreeViewState(tree, state)), state)
  assert.equal(unwrap(synchronizeTreeViewState(tree, state, { expanded: ['root'], current: 'child', selected: ['second'] })), state)
  const model = createTreeGridModelFromRows(ROWS), cells = createTreeGridState(model, { expanded: ['root'], current: 'child-1', selected: ['second-0'], editMode: 'editing' })
  for (const input of [{}, { expanded: ['root'], current: 'child-1', selected: ['second-0'], editMode: 'editing' }]) {
    const update = unwrap(synchronizeTreeGridState(model, cells, input))
    assert.equal(update.state, cells); assert.deepEqual(update.commands, [])
  }
  assert.equal(synchronizeTreeViewState(tree, state, { selected: ['missing'] }).error.code, 'selected-id-outside-domain')
  assert.equal(synchronizeTreeGridState(model, cells, { editMode: 'reading' }).error.code, 'invalid-tree-grid-edit-mode')
})

test('a checked tree takes the values of its owner through the checked model', () => {
  const tree = createTree(NODES), checking = createTreeSelection(tree, { selected: ['leaf'] })
  const state = createTreeViewState(tree, { expanded: ['root'], current: 'child' })
  const taken = unwrap(synchronizeTreeViewState(tree, state, { selected: ['leaf', 'second'], expanded: [] }, { checking }))
  assert.deepEqual([taken.selection.selected, taken.cursor.current], [['leaf', 'second'], 'root'])
  assert.equal(synchronizeTreeViewState(tree, state, { selected: ['root'] }, { checking }).error.class, 'construction')
})

test('every owner update of a tree grid leaves the cursor on a shown cell and ends an edit that lost its cell', () => {
  const model = createTreeGridModelFromRows(ROWS), smaller = createTreeGridModelFromRows(ROWS.filter(({ id }) => id !== 'leaf' && id !== 'child'))
  const branches = [...powerset(['root', 'child'])]
  const shownCells = (owner, expanded) => owner.tree.visible(expanded.filter((id) => owner.tree.has(id))).ids.flatMap((id) => owner.grid.row(owner.rowIndexOf(id)).ids)
  let updates = 0
  for (const expanded of branches) for (const current of [null, ...shownCells(model, expanded)]) for (const editMode of current === null ? ['navigation'] : ['navigation', 'editing']) {
    const state = createTreeGridState(model, { expanded, current, editMode, selected: ['second-1'] })
    for (const owner of [model, smaller]) for (const next of [undefined, ...branches]) for (const given of [undefined, null, 'root-2', 'second-0', 'missing']) {
      for (const eligible of POLICIES) for (const rules of [{}, { editLeave: 'cancel' }, { editLeave: 'keep' }, { editValid: () => false }]) {
        const usable = (id) => eligible?.(id) !== false
        const { state: result, commands } = unwrap(synchronizeTreeGridState(owner, state, { ...(next && { expanded: next }), ...(given !== undefined && { current: given }) }, { ...rules, ...(eligible && { eligible }) }))
        const shown = shownCells(owner, next ?? expanded), wanted = given === undefined ? current : given
        const stays = wanted === null || (shown.includes(wanted) && (given !== undefined || usable(wanted)))
        assert.equal(result.cursor.current, stays ? wanted : expectedCell(owner, shown, wanted, usable))
        const goesOn = editMode === 'editing' && result.cursor.current === current && stays
        assert.equal(result.editMode, goesOn ? 'editing' : 'navigation')
        const saves = rules.editLeave === undefined && rules.editValid === undefined
        assert.deepEqual(commands, editMode !== 'editing' || goesOn ? []
          : owner.grid.positionOf(current) === null ? [{ type: 'cancel-edit', id: current, reason: 'cell-removed' }]
            : [{ type: saves ? 'commit-edit' : 'cancel-edit', id: current }])
        updates += 1
      }
    }
  }
  assert.equal(updates, 27_600)
})

function expectedCell(model, shown, wanted, usable) {
  const row = model.rowOfCell(wanted), column = model.grid.positionOf(wanted)?.column ?? 0
  const near = row === null ? [] : [row, ...model.tree.ancestorsOf(row)].flatMap((id) => {
    const cells = [0, 1, 2].map((at) => model.grid.cellAt(model.rowIndexOf(id), at))
    return [...cells.slice(column), ...cells.slice(0, column).reverse()]
  })
  return [...near, 'second-1', ...shown].find((id) => id !== null && shown.includes(id) && usable(id)) ?? null
}

test('an owner who holds the edit ends it by its own value without a command', () => {
  const grid = createGrid([['a', 'b'], ['c', 'd']])
  const editing = createGridState(grid, { current: 'a', editMode: 'editing' })
  const ended = unwrap(synchronizeGridState(grid, editing, { editMode: 'navigation' }))
  assert.deepEqual([ended.state.editMode, ended.commands], ['navigation', []])
  const moved = unwrap(synchronizeGridState(grid, editing, { current: 'b' }))
  assert.deepEqual([moved.state.editMode, moved.commands], ['navigation', [{ type: 'commit-edit', id: 'a' }]], 'an edit does not follow the cursor')
  const opened = unwrap(synchronizeGridState(grid, editing, { current: 'b', editMode: 'editing' }))
  assert.deepEqual([opened.state.editMode, opened.commands], ['editing', [{ type: 'commit-edit', id: 'a' }]])
  const nowhere = unwrap(synchronizeGridState(grid, editing, { current: null, editMode: 'editing' }))
  assert.deepEqual([nowhere.state.editMode, nowhere.commands], ['navigation', [{ type: 'commit-edit', id: 'a' }]], 'an edit needs a cell')
  const chosen = unwrap(synchronizeGridState(grid, createGridState(grid, { current: 'a' }), { selected: ['d'] }))
  assert.equal(chosen.state.cursor.current, 'd'); assert.equal(unwrap(synchronizeGridState(grid, editing, { selected: ['d'] })).state.cursor.current, 'a')
})

test('a move into an editor waits for an owner who holds only the cursor or only the edit', () => {
  const grid = createGrid([['a', 'b'], ['c', 'd']])
  const accept = (before, event, controlled) => reconcileGridState(grid, before, unwrap(applyGridEvent(grid, before, event)).state, controlled)
  const resting = createGridState(grid, { current: 'a' })

  const asked = accept(resting, { type: 'start-edit', id: 'b' }, { current: true })
  assert.deepEqual([asked.cursor.current, asked.editMode, asked.awaited], ['a', 'navigation', { current: 'b', editMode: 'editing' }])
  assert.equal(unwrap(synchronizeGridState(grid, asked, { current: 'b' })).state.editMode, 'editing', 'the owner agreed')
  assert.equal(unwrap(synchronizeGridState(grid, asked, { current: 'c' })).state.editMode, 'navigation', 'the owner chose another cell')
  const again = unwrap(synchronizeGridState(grid, asked, { current: 'a' })).state
  assert.deepEqual([again.editMode, again.awaited], ['navigation', asked.awaited], 'an update about something else is no answer')
  assert.equal('awaited' in accept(asked, 'select', { current: true }), false, 'the next action ends the waiting')

  const editing = createGridState(grid, { current: 'a', editMode: 'editing' })
  const leaving = accept(editing, { type: 'focus', id: 'b' }, { editMode: true })
  assert.deepEqual([leaving.cursor.current, leaving.editMode, leaving.awaited], ['a', 'editing', { current: 'b', editMode: 'navigation' }])
  assert.equal(unwrap(synchronizeGridState(grid, leaving, { editMode: 'navigation' })).state.cursor.current, 'b')
  assert.equal(accept(editing, { type: 'focus', id: 'b' }, { current: true, editMode: true }).cursor, editing.cursor)
  assert.equal(accept(resting, 'start-edit', { editMode: true }).editMode, 'navigation')
  assert.deepEqual(accept(resting, { type: 'select', id: 'd' }, { selected: true }).selection.selected, [])
})

test('a cursor that the owner holds in a row that it closes gives way to a shown cell', () => {
  const model = createTreeGridModelFromRows(ROWS)
  const state = createTreeGridState(model, { expanded: ['root', 'child'], current: 'leaf-1' })
  const closed = unwrap(applyTreeGridEvent(model, state, { type: 'set-expanded', id: 'root', open: false })).state
  const kept = reconcileTreeGridState(model, state, closed, { current: true })
  assert.deepEqual([kept.expansion.ids, kept.cursor.current], [['child'], 'root-2'])
  const refused = reconcileTreeGridState(model, state, closed, { expanded: true })
  assert.deepEqual([refused.expansion.ids, refused.cursor.current], [['root', 'child'], 'root-2'], 'the cursor is not held, so it goes where the event put it')
  assert.equal(reconcileTreeGridState(model, state, closed, { expanded: true, current: true }), state)
})
