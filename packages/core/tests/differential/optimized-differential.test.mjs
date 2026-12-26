import assert from 'node:assert/strict'
import test from 'node:test'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createRange } from '../../.verification-dist/structures/range.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createCursorState, reconcileCursor } from '../../.verification-dist/internal/state/cursor.state.js'
import {
  createExpansionState,
  reconcileExpansion,
  setExpansionOpen,
  toggleExpansion,
} from '../../.verification-dist/internal/state/expansion.state.js'
import {
  createListboxState,
  applyListboxEvent,
} from '../../.verification-dist/internal/composites/listbox.composite.js'
import {
  applyComboboxEvent,
  createComboboxItems,
  createComboboxState,
} from '../../.verification-dist/internal/composites/combobox.composite.js'
import {
  createSliderState,
  applySliderEvent,
} from '../../.verification-dist/internal/composites/slider.composite.js'
import {
  createTreeViewState,
  applyTreeViewEvent,
} from '../../.verification-dist/internal/composites/tree-view.composite.js'
import {
  clearSelection,
  createSelectionState,
  reconcileSelection,
  selectInterval,
  selectOne,
  toggleMultipleSelection,
} from '../../.verification-dist/internal/state/selection.state.js'
import {
  cancelTextComposition,
  commitTextComposition,
  createTextEditingState,
  replacePlainText,
  replaceTextState,
  startTextComposition,
  updateTextComposition,
} from '../../.verification-dist/internal/editing/text.editing.js'
import { reconcileReferenceCursor } from '../../.verification-dist/internal/reference/state/cursor.reference.js'
import {
  createReferenceExpansionState,
  reconcileReferenceExpansion,
  referenceSetExpansionOpen,
  referenceToggleExpansion,
} from '../../.verification-dist/internal/reference/state/expansion.reference.js'
import {
  createReferenceListboxState,
  applyReferenceListboxEvent,
} from '../../.verification-dist/internal/reference/composites/listbox.reference.js'
import {
  createReferenceCombobox,
  referenceApplyComboboxEvent,
} from '../../.verification-dist/internal/reference/composites/combobox.reference.js'
import {
  createReferenceSliderState,
  applyReferenceSliderEvent,
} from '../../.verification-dist/internal/reference/composites/slider.reference.js'
import {
  createReferenceTreeViewState,
  applyReferenceTreeViewEvent,
} from '../../.verification-dist/internal/reference/composites/tree-view.reference.js'
import {
  ReferenceSelectionState,
  reconcileReferenceSelection,
  referenceClearSelection,
  referenceSelectInterval,
  referenceSelectOne,
  referenceToggleMultipleSelection,
} from '../../.verification-dist/internal/reference/state/selection.reference.js'
import {
  createReferenceTextEditingState,
  referenceCancelTextComposition,
  referenceCommitTextComposition,
  referenceReplacePlainText,
  referenceReplaceTextState,
  referenceStartTextComposition,
  referenceTextCodeUnitBoundaries,
  referenceUpdateTextComposition,
} from '../../.verification-dist/internal/reference/editing/text.reference.js'
import { ReferenceGrid } from '../../.verification-dist/internal/reference/structures/grid.reference.js'
import { ReferenceRange } from '../../.verification-dist/internal/reference/structures/range.reference.js'
import { ReferenceSequence } from '../../.verification-dist/internal/reference/structures/sequence.reference.js'
import { ReferenceTree } from '../../.verification-dist/internal/reference/structures/tree.reference.js'
import {
  comboboxResultObservation,
  createRng,
  decimal,
  deepNormalize,
  listboxResultObservation,
  randomText,
  referenceComboboxResultObservation,
  referenceListboxResultObservation,
  referenceSliderResultObservation,
  referenceTreeViewResultObservation,
  sliderResultObservation,
  textObservation,
  treeViewResultObservation,
  unwrap,
} from '../support.mjs'

const SEED = 0x5ec71e
const ITERATIONS = 2_000

test('optimized implementations are observationally equivalent to independent references', () => {
  const rng = createRng(SEED)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifySequence(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyRange(rng)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyGrid(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyTree(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyCursor(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifySelection(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyExpansion(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyText(rng)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyListbox(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifySlider(rng)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyTreeView(rng, iteration)
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) verifyCombobox(rng, iteration)
})

function verifySequence(rng, iteration) {
  const size = rng.int(0, 80)
  const ids = rng.shuffle(Array.from({ length: size }, (_, index) => `s${iteration}-${index}`))
  const optimized = createSequence(ids)
  const reference = new ReferenceSequence(ids)
  assert.deepEqual(optimized.ids, reference.ids)
  for (let probe = -1; probe <= size; probe += Math.max(1, Math.floor(size / 7) || 1)) {
    assert.equal(optimized.at(probe), reference.at(probe))
  }
  const eligibleSet = new Set(ids.filter(() => rng.bool()))
  for (let probe = 0; probe < 12 && ids.length > 0; probe += 1) {
    const current = rng.pick(ids)
    const direction = rng.pick([-1, 1])
    const boundary = rng.pick(['stop', 'wrap'])
    const maxScan = rng.int(0, size + 2)
    const options = { eligible: (id) => eligibleSet.has(id), maxScan }
    assert.deepEqual(
      optimized.move(current, direction, boundary, options),
      reference.move(current, direction, boundary, options),
    )
  }
  const predicate = (_, index) => index % 3 !== 1
  assert.deepEqual(optimized.project(predicate).ids, reference.project(predicate).ids)
}

function verifyRange(rng) {
  const originInteger = rng.int(-200, 201)
  const originScale = rng.int(0, 3)
  const stepInteger = rng.int(1, 51)
  const stepScale = rng.int(0, 3)
  const origin = decimal(originInteger, originScale)
  const step = decimal(stepInteger, stepScale)
  const count = rng.int(0, 40)
  const optimized = createRange({ origin, step, count })
  const reference = new ReferenceRange(origin, step, count)
  for (let probe = 0; probe < 12; probe += 1) {
    const tick = rng.int(0, count + 1)
    assert.equal(optimized.valueAt(tick), reference.valueAt(tick))
    assert.deepEqual(
      deepNormalize(optimized.ratioOfTick(tick)),
      deepNormalize(reference.ratioOfTick(tick)),
    )
  }
  for (let probe = 0; probe < 18; probe += 1) {
    const sample = decimal(rng.int(-500, 501), rng.int(0, 3))
    for (const tie of ['lower', 'upper', 'even-tick']) {
      assert.equal(optimized.snap(sample, tie), reference.snap(sample, tie))
    }
    assert.equal(optimized.clamp(sample), reference.clamp(sample))
  }
  for (let denominator = 1n; denominator <= 6n; denominator += 1n) {
    const ratio = { numerator: BigInt(rng.int(-2, 9)), denominator }
    for (const tie of ['lower', 'upper', 'even-tick']) {
      assert.equal(optimized.tickFromRatio(ratio, tie), reference.tickFromRatio(ratio, tie))
    }
  }
}

function verifyGrid(rng, iteration) {
  const rows = rng.int(0, 12)
  const columns = rng.int(0, 12)
  const cells = []
  const ragged = Array.from({ length: rows }, () => [])
  let next = 0
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const id = rng.next() < 0.35 ? `g${iteration}-${next++}` : null
      cells.push(id)
      ragged[row].push(id)
    }
  }
  const optimized = createGrid(ragged, { columnCount: columns })
  const reference = new ReferenceGrid(rows, columns, cells)
  assert.equal(optimized.size, reference.size)
  for (let row = -1; row <= rows; row += 1) {
    for (let column = -1; column <= columns; column += 1) {
      if ((row + column) % 3 === 0) assert.equal(optimized.cellAt(row, column), reference.cellAt(row, column))
    }
  }
  const ids = Array.from({ length: next }, (_, index) => `g${iteration}-${index}`)
  const eligible = new Set(ids.filter(() => rng.bool()))
  for (let probe = 0; probe < 20 && ids.length > 0; probe += 1) {
    const current = rng.pick(ids)
    const direction = rng.pick(['left', 'right', 'up', 'down'])
    const boundary = rng.pick(['stop', 'wrap-axis'])
    const maxScan = rng.int(0, Math.max(rows, columns) + 2)
    const options = { eligible: (id) => eligible.has(id), maxScan }
    assert.deepEqual(
      optimized.move(current, direction, boundary, options),
      reference.move(current, direction, boundary, options),
    )
  }
  for (const id of ids) assert.deepEqual(optimized.positionOf(id), reference.positionOf(id))
}

function verifyTree(rng, iteration) {
  const size = rng.int(0, 80)
  const nodes = []
  for (let node = 0; node < size; node += 1) {
    const id = `t${iteration}-${node}`
    const parentID = node === 0 || rng.next() < 0.25
      ? null
      : `t${iteration}-${rng.int(0, node)}`
    nodes.push({ id, parentID })
  }
  // Reorder siblings while preserving each parent before children.
  const children = new Map([[null, []]])
  for (const node of nodes) children.set(node.id, [])
  for (const node of nodes) children.get(node.parentID).push(node.id)
  for (const [key, values] of children) children.set(key, rng.shuffle(values))
  const ordered = []
  const visit = (id) => {
    ordered.push(nodes.find((node) => node.id === id))
    for (const child of children.get(id)) visit(child)
  }
  for (const root of children.get(null)) visit(root)
  const optimized = createTree(ordered)
  const reference = new ReferenceTree(ordered)
  assert.deepEqual(optimized.roots.ids, reference.roots.ids)
  assert.deepEqual(optimized.preorder().ids, reference.preorder().ids)
  assert.deepEqual(optimized.postorder().ids, reference.postorder().ids)
  const ids = optimized.preorder().ids
  for (const id of ids) {
    assert.equal(optimized.parentOf(id), reference.parentOf(id))
    assert.deepEqual(optimized.childrenOf(id).ids, reference.childrenOf(id).ids)
    assert.equal(optimized.depthOf(id), reference.depthOf(id))
  }
  for (let probe = 0; probe < 10; probe += 1) {
    // Unordered requests, few or many, reach both the sorted and the preorder-sweep normalization.
    const requested = rng.shuffle(probe % 2 === 0
      ? ids.filter(() => rng.bool())
      : Array.from({ length: rng.int(0, 4) }, () => rng.pick([...ids, `missing-${iteration}`])))
    const optimizedExpansion = optimized.normalizeExpansion(requested)
    const referenceExpansion = reference.normalizeExpansion(requested)
    assert.deepEqual(optimizedExpansion.ids, referenceExpansion.ids)
    assert.deepEqual(optimized.visible(optimizedExpansion).ids, reference.visible(referenceExpansion).ids)
  }
}

function verifyCursor(rng, iteration) {
  const size = rng.int(0, 80)
  const ids = rng.shuffle(Array.from({ length: size }, (_, index) => `c${iteration}-${index}`))
  const domain = createSequence(ids)
  const current = rng.pick([null, ...ids, `missing-${iteration}`])
  const state = createCursorState(current)
  for (const fallback of ['none', 'first', 'last']) {
    assert.deepEqual(
      reconcileCursor(state, domain, fallback),
      reconcileReferenceCursor(state, domain, fallback),
    )
  }
}

function verifySelection(rng, iteration) {
  const size = rng.int(0, 80)
  const ids = rng.shuffle(Array.from({ length: size }, (_, index) => `l${iteration}-${index}`))
  const missing = `missing-${iteration}`
  const domain = createSequence(ids)
  const previousDomain = createSequence([...ids, missing])
  const mode = rng.bool() ? 'single' : 'multiple'
  const selected = mode === 'single'
    ? (rng.bool() ? [] : [rng.pick([...ids, missing])])
    : [...ids, missing].filter(() => rng.bool())
  const anchor = rng.pick([null, ...ids, missing])
  const optimizedState = unwrap(
    createSelectionState(previousDomain, mode, { selected, anchor }),
  )
  const referenceState = new ReferenceSelectionState(selected, anchor)
  const optimized = unwrap(reconcileSelection(optimizedState, domain, mode))
  const reference = reconcileReferenceSelection(referenceState, domain, mode)
  assert.deepEqual(selectionObservation(optimized), selectionObservation(reference))
  assert.deepEqual(
    selectionObservation(clearSelection(optimized)),
    selectionObservation(referenceClearSelection(reference)),
  )

  if (ids.length === 0) return
  const id = rng.pick(ids)
  assert.deepEqual(
    selectionObservation(selectOne(optimized, id, domain)),
    selectionObservation(referenceSelectOne(reference, id, domain)),
  )
  assert.deepEqual(
    selectionObservation(toggleMultipleSelection(optimized, id, domain)),
    selectionObservation(referenceToggleMultipleSelection(reference, id, domain)),
  )
  const extent = rng.pick(ids)
  const additive = rng.bool()
  assert.deepEqual(
    selectionObservation(selectInterval(optimized, id, extent, domain, additive)),
    selectionObservation(referenceSelectInterval(reference, id, extent, domain, additive)),
  )
}

function selectionObservation(state) {
  return { selected: state.selected, anchor: state.anchor }
}

function verifyExpansion(rng, iteration) {
  const size = rng.int(0, 80)
  const nodes = []
  for (let node = 0; node < size; node += 1) {
    nodes.push({
      id: `e${iteration}-${node}`,
      parentID: node === 0 || rng.next() < 0.25 ? null : `e${iteration}-${rng.int(0, node)}`,
    })
  }
  const tree = createTree(nodes)
  const referenceTree = new ReferenceTree(nodes)
  const ids = tree.preorder().ids
  const requested = [...ids.filter(() => rng.bool()), `missing-${iteration}`]
  const optimized = createExpansionState(tree, requested)
  const reference = createReferenceExpansionState(referenceTree, requested)
  assert.deepEqual(optimized.ids, reference.ids)
  assert.deepEqual(
    reconcileExpansion(optimized, tree).ids,
    reconcileReferenceExpansion(reference, referenceTree).ids,
  )
  if (ids.length === 0) return

  const id = rng.pick(ids)
  const open = rng.bool()
  assert.deepEqual(
    setExpansionOpen(optimized, id, open, tree).ids,
    referenceSetExpansionOpen(reference, id, open, referenceTree).ids,
  )
  assert.deepEqual(
    toggleExpansion(optimized, id, tree).ids,
    referenceToggleExpansion(reference, id, referenceTree).ids,
  )
}

function verifyText(rng) {
  const text = randomText(rng, 12)
  const replacement = randomText(rng, 4)
  const boundaries = referenceTextCodeUnitBoundaries(text)
  const startCodeUnitOffset = rng.pick(boundaries)
  const endCodeUnitOffset = rng.pick(
    boundaries.filter((offset) => offset >= startCodeUnitOffset),
  )
  assert.equal(
    unwrap(replacePlainText(text, startCodeUnitOffset, endCodeUnitOffset, replacement)),
    referenceReplacePlainText(text, startCodeUnitOffset, endCodeUnitOffset, replacement),
  )

  const initialSelection = {
    anchorCodeUnitOffset: rng.pick(boundaries),
    focusCodeUnitOffset: rng.pick(boundaries),
  }
  const optimized = createTextEditingState(text, initialSelection)
  const reference = createReferenceTextEditingState(text, initialSelection)
  const projected = referenceReplacePlainText(
    text,
    startCodeUnitOffset,
    endCodeUnitOffset,
    replacement,
  )
  const projectedBoundaries = referenceTextCodeUnitBoundaries(projected)
  const projectedSelection = {
    anchorCodeUnitOffset: rng.pick(projectedBoundaries),
    focusCodeUnitOffset: rng.pick(projectedBoundaries),
  }
  assert.deepEqual(
    textObservation(
      unwrap(
        replaceTextState(
          optimized,
          startCodeUnitOffset,
          endCodeUnitOffset,
          replacement,
          projectedSelection,
        ),
      ),
    ),
    textObservation(
      referenceReplaceTextState(
        reference,
        startCodeUnitOffset,
        endCodeUnitOffset,
        replacement,
        projectedSelection,
      ),
    ),
  )

  const started = unwrap(
    startTextComposition(
      optimized,
      startCodeUnitOffset,
      endCodeUnitOffset,
      replacement,
      projectedSelection,
    ),
  )
  const referenceStarted = referenceStartTextComposition(
    reference,
    startCodeUnitOffset,
    endCodeUnitOffset,
    replacement,
    projectedSelection,
  )
  assert.deepEqual(textObservation(started), textObservation(referenceStarted))

  const second = randomText(rng, 4)
  const secondProjected = referenceReplacePlainText(
    text,
    startCodeUnitOffset,
    endCodeUnitOffset,
    second,
  )
  const secondBoundaries = referenceTextCodeUnitBoundaries(secondProjected)
  const secondSelection = {
    anchorCodeUnitOffset: rng.pick(secondBoundaries),
    focusCodeUnitOffset: rng.pick(secondBoundaries),
  }
  const updated = unwrap(updateTextComposition(started, second, secondSelection))
  const referenceUpdated = referenceUpdateTextComposition(
    referenceStarted,
    second,
    secondSelection,
  )
  assert.deepEqual(textObservation(updated), textObservation(referenceUpdated))
  assert.deepEqual(
    textObservation(unwrap(commitTextComposition(updated))),
    textObservation(referenceCommitTextComposition(referenceUpdated)),
  )
  assert.deepEqual(
    textObservation(unwrap(cancelTextComposition(updated))),
    textObservation(referenceCancelTextComposition(referenceUpdated)),
  )
}

function verifyListbox(rng, iteration) {
  const ids = rng.shuffle(
    Array.from({ length: rng.int(0, 40) }, (_, index) => `b${iteration}-${index}`),
  )
  const domain = createSequence(ids)
  const eligible = new Set(ids.filter(() => rng.bool()))
  const input = {
    current: rng.pick([null, ...ids]),
    selected: ids.filter(() => rng.bool()),
    anchor: rng.pick([null, ...ids]),
  }
  let optimized = createListboxState(domain, input, 'multiple')
  let reference = createReferenceListboxState(domain, input, 'multiple')
  const policies = {
    eligible: (id) => eligible.has(id),
    selectionFollowsFocus: rng.bool(),
    boundary: rng.pick(['stop', 'wrap']),
    maxScan: rng.int(0, ids.length + 1),
    selectionMode: 'multiple',
  }
  for (let step = 0; step < 10; step += 1) {
    const event = rng.pick(['next', 'previous', 'toggle', 'activate', 'clear'])
    const left = applyListboxEvent(domain, optimized, event, policies)
    const right = applyReferenceListboxEvent(domain, reference, event, policies)
    assert.deepEqual(listboxResultObservation(left), referenceListboxResultObservation(right))
    if (left.ok && right.ok) {
      optimized = left.value.state
      reference = right.value.state
    }
  }
}

function verifySlider(rng) {
  const count = rng.int(0, 81)
  const range = createRange({ origin: '-2', step: '0.5', count })
  const initial = range.valueAt(rng.int(0, count + 1))
  let optimized = createSliderState(range, initial)
  let reference = createReferenceSliderState(initial)
  for (let step = 0; step < 10; step += 1) {
    const event = rng.pick(['increment', 'decrement', 'page-up', 'page-down', 'home', 'end'])
    const page = rng.int(1, count + 4)
    const left = applySliderEvent(range, optimized, event, page)
    const right = applyReferenceSliderEvent(range, reference, event, page)
    assert.deepEqual(sliderResultObservation(left), referenceSliderResultObservation(right))
    if (left.ok && right.ok) {
      optimized = left.value.state
      reference = right.value.state
    }
  }
}

function verifyTreeView(rng, iteration) {
  const size = rng.int(0, 40)
  const nodes = []
  for (let node = 0; node < size; node += 1) {
    nodes.push({
      id: `v${iteration}-${node}`,
      parentID: node === 0 || rng.next() < 0.25 ? null : `v${iteration}-${rng.int(0, node)}`,
    })
  }
  const tree = createTree(nodes)
  const ids = tree.preorder().ids
  const branches = ids.filter((id) => tree.childrenOf(id).size > 0)
  const expanded = branches.filter(() => rng.bool())
  const visible = tree.visible(expanded).ids
  const input = {
    expanded,
    current: rng.pick([null, ...visible]),
    selected: ids.filter(() => rng.bool()),
    anchor: rng.pick([null, ...ids]),
  }
  let optimized = createTreeViewState(tree, input)
  let reference = createReferenceTreeViewState(tree, input)
  for (let step = 0; step < 10; step += 1) {
    const event = rng.pick(['next', 'previous', 'right', 'left', 'toggle-select'])
    const left = applyTreeViewEvent(tree, optimized, event)
    const right = applyReferenceTreeViewEvent(tree, reference, event)
    assert.deepEqual(treeViewResultObservation(left), referenceTreeViewResultObservation(right))
    if (left.ok && right.ok) {
      optimized = left.value.state
      reference = right.value.state
    }
  }
}

function verifyCombobox(rng, iteration) {
  const list = Array.from({ length: rng.int(0, 40) }, (_, index) => ({ id: `o${iteration}-${index}`, label: randomText(rng, 6) }))
  const ids = list.map(({ id }) => id), items = createComboboxItems(list)
  const input = { text: createTextEditingState(randomText(rng, 3)), current: rng.pick([null, ...ids]), value: rng.pick([null, 'elsewhere', ...ids]) }
  const blocked = new Set(ids.filter(() => rng.bool() && rng.bool()))
  const policies = {
    ...(rng.bool() ? { matches: (label, query) => label.includes(query) } : {}),
    ...(rng.bool() ? { eligible: (id) => !blocked.has(id) } : {}),
    boundary: rng.bool() ? 'stop' : 'wrap',
  }
  let optimized = createComboboxState(items, { ...input, popupOpen: true }, policies)
  let reference = createReferenceCombobox(list, { ...input, open: true }, policies)
  for (let step = 0; step < 10; step += 1) {
    let event = rng.pick(['open', 'toggle', 'next', 'previous', 'close', 'accept', { type: 'accept', id: rng.pick(['elsewhere', ...ids]) }])
    if (rng.bool()) {
      const replacement = randomText(rng, 3)
      event = {
        type: 'text',
        event: {
          type: 'replace',
          startCodeUnitOffset: 0,
          endCodeUnitOffset: optimized.text.snapshot.text.length,
          text: replacement,
          selection: {
            anchorCodeUnitOffset: replacement.length,
            focusCodeUnitOffset: replacement.length,
          },
        },
      }
    }
    const left = applyComboboxEvent(items, optimized, event, policies)
    const right = referenceApplyComboboxEvent(list, reference, event, policies)
    assert.deepEqual(
      comboboxResultObservation(left),
      referenceComboboxResultObservation(right),
    )
    if (left.ok && right.ok) {
      optimized = left.value.state
      reference = right.state
    }
  }
}
