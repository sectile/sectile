import assert from 'node:assert/strict'
import test from 'node:test'
import { createCursorState } from '../../.verification-dist/internal/state/cursor.state.js'
import {
  clearSelection,
  createSelectionState,
  tryCreateSelectionState,
  reconcileSelection,
  selectInterval,
  selectOne,
  toggleMultipleSelection,
} from '../../.verification-dist/selection.js'
import {
  ReferenceSelectionState,
  reconcileReferenceSelection,
  referenceClearSelection,
  referenceSelectInterval,
  referenceSelectOne,
  referenceToggleMultipleSelection,
} from '../../.verification-dist/internal/reference/state/selection.reference.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { canonicalIDs, permutations, powerset, unwrap } from '../support.mjs'

test('SEL-01..06: selection operations preserve domain, cardinality, and algebraic laws', () => {
  let selectionCases = 0
  let invalidSnapshotCases = 0
  let intervalCases = 0

  for (let size = 0; size <= 8; size += 1) {
    const ids = canonicalIDs(size)
    const outside = `outside-${size}`
    const domain = createSequence(ids)
    const previousDomain = createSequence([...ids, outside])
    const anchors = [null, ...ids, outside]
    const subsets = [...powerset(ids)]
    const multipleInputs = [
      ...subsets,
      ...subsets.map((selected) => [...selected, outside]),
    ]

    for (const selected of multipleInputs) {
      for (const anchor of anchors) {
        const state = unwrap(
          tryCreateSelectionState(previousDomain, 'multiple', { selected, anchor }),
        )
        const result = unwrap(reconcileSelection(state, domain, 'multiple'))
        const reference = reconcileReferenceSelection(
          new ReferenceSelectionState(selected, anchor),
          domain,
          'multiple',
        )

        assert.deepEqual(observe(result), observe(reference))
        assert.equal(result.selected.every((id) => domain.contains(id)), true)
        assert.deepEqual(
          observe(unwrap(reconcileSelection(result, domain, 'multiple'))),
          observe(result),
        )
        assert.equal(Object.isFrozen(result), true)
        assert.equal(Object.isFrozen(result.selected), true)

        for (const id of ids) {
          const toggled = toggleMultipleSelection(result, id, domain)
          const referenceToggled = referenceToggleMultipleSelection(reference, id, domain)
          assert.deepEqual(observe(toggled), observe(referenceToggled))
          assert.deepEqual(
            toggleMultipleSelection(toggled, id, domain).selected,
            result.selected,
          )
        }

        const cleared = clearSelection(result)
        assert.deepEqual(observe(cleared), observe(referenceClearSelection(reference)))
        assert.equal(clearSelection(cleared), cleared)
        selectionCases += 1
      }
    }

    const singleInputs = [[], ...ids.map((id) => [id])]
    for (const selected of singleInputs) {
      for (const anchor of anchors) {
        const state = unwrap(
          tryCreateSelectionState(previousDomain, 'single', { selected, anchor }),
        )
        const result = unwrap(reconcileSelection(state, domain, 'single'))
        const reference = reconcileReferenceSelection(
          new ReferenceSelectionState(selected, anchor),
          domain,
          'single',
        )

        assert.deepEqual(observe(result), observe(reference))
        assert.ok(result.size <= 1)
        for (const id of ids) {
          const selectedOne = selectOne(result, id, domain)
          const referenceOne = referenceSelectOne(reference, id, domain)
          assert.deepEqual(observe(selectedOne), observe(referenceOne))
          assert.equal(selectOne(selectedOne, id, domain), selectedOne)
        }
        selectionCases += 1
      }
    }

    for (const selected of subsets) {
      if (selected.length <= 1) continue
      const invalid = tryCreateSelectionState(domain, 'single', { selected })
      assert.equal(invalid.ok, false)
      assert.equal(invalid.error.class, 'construction')
      assert.equal(invalid.error.code, 'invalid-selection-cardinality')
      invalidSnapshotCases += 1
    }

    for (const anchor of ids) {
      for (const extent of ids) {
        const empty = unwrap(tryCreateSelectionState(domain, 'multiple'))
        const result = selectInterval(empty, anchor, extent, domain, false)
        const reference = referenceSelectInterval(empty, anchor, extent, domain, false)
        const anchorIndex = domain.indexOf(anchor)
        const extentIndex = domain.indexOf(extent)
        const start = Math.min(anchorIndex, extentIndex)
        const end = Math.max(anchorIndex, extentIndex)
        assert.deepEqual(result.selected, domain.ids.slice(start, end + 1))
        assert.deepEqual(observe(result), observe(reference))
        assert.equal(result.anchor, anchor)
        intervalCases += 1
      }
    }
  }

  assert.equal(selectionCases, 9_546)
  assert.equal(invalidSnapshotCases, 466)
  assert.equal(intervalCases, 204)
})

test('SEL-08: identity renaming commutes with every selection operation', () => {
  let cases = 0
  for (let size = 0; size <= 6; size += 1) {
    const ids = canonicalIDs(size)
    const sourceDomain = createSequence(ids)
    for (const renamedIDs of permutations(ids)) {
      const targetDomain = createSequence(renamedIDs)
      const rename = new Map(ids.map((id, index) => [id, renamedIDs[index]]))
      for (const selected of powerset(ids)) {
        const sourceAnchor = ids[0] ?? null
        const targetAnchor = sourceAnchor === null ? null : rename.get(sourceAnchor)
        const source = unwrap(
          tryCreateSelectionState(sourceDomain, 'multiple', { selected, anchor: sourceAnchor }),
        )
        const target = unwrap(
          tryCreateSelectionState(targetDomain, 'multiple', {
            selected: selected.map((id) => rename.get(id)),
            anchor: targetAnchor,
          }),
        )
        const sourceResult = unwrap(reconcileSelection(source, sourceDomain, 'multiple'))
        const targetResult = unwrap(reconcileSelection(target, targetDomain, 'multiple'))
        assertRenamed(sourceResult, targetResult, rename)
        assertRenamed(
          clearSelection(sourceResult),
          clearSelection(targetResult),
          rename,
        )
        if (ids.length > 0) {
          const probe = ids[selected.length % ids.length]
          const extent = ids[(selected.length + 1) % ids.length]
          const renamedProbe = rename.get(probe)
          const renamedExtent = rename.get(extent)
          assertRenamed(
            selectOne(sourceResult, probe, sourceDomain),
            selectOne(targetResult, renamedProbe, targetDomain),
            rename,
          )
          assertRenamed(
            toggleMultipleSelection(sourceResult, probe, sourceDomain),
            toggleMultipleSelection(targetResult, renamedProbe, targetDomain),
            rename,
          )
          assertRenamed(
            selectInterval(sourceResult, probe, extent, sourceDomain, selected.length % 2 === 0),
            selectInterval(
              targetResult,
              renamedProbe,
              renamedExtent,
              targetDomain,
              selected.length % 2 === 0,
            ),
            rename,
          )
        }
        cases += 1
      }
    }
  }
  assert.equal(cases, 50_363)
})

test('SEL-01,04,06: three operations in a row, each on the state of the one before, keep what a plain set keeps', () => {
  const ids = canonicalIDs(5), domain = createSequence(ids)
  const steps = [{ run: (state) => clearSelection(state), plain: () => new Set() }]
  for (const id of ids) {
    steps.push({ run: (state) => selectOne(state, id, domain), plain: () => new Set([id]) })
    steps.push({
      run: (state) => toggleMultipleSelection(state, id, domain),
      plain: (before) => before.has(id) ? new Set([...before].filter((other) => other !== id)) : new Set([...before, id]),
    })
  }
  ids.forEach((anchor, from) => ids.forEach((extent, to) => {
    const interval = ids.slice(Math.min(from, to), Math.max(from, to) + 1)
    for (const additive of [false, true]) {
      steps.push({
        run: (state) => selectInterval(state, anchor, extent, domain, additive),
        plain: (before) => new Set(additive ? [...before, ...interval] : interval),
      })
    }
  }))
  const follow = (state, plain, left) => {
    let chains = 0
    for (const step of steps) {
      const next = step.run(state), expected = step.plain(plain)
      assert.equal(next.selected.join(), ids.filter((id) => expected.has(id)).join())
      assert.equal(next.size, expected.size)
      for (const id of ids) if (next.has(id) !== expected.has(id)) assert.fail(`has('${id}') after ${next.selected}`)
      chains += left === 0 ? 1 : follow(next, expected, left - 1)
    }
    return chains
  }
  for (const selected of [[], ['i0', 'i4'], ids]) {
    assert.equal(follow(unwrap(tryCreateSelectionState(domain, 'multiple', { selected })), new Set(selected), 2), 226_981)
  }
})

test('SEL-07,09: foreign identities leave a selection as it is, and it never owns a cursor', () => {
  const domain = createSequence(['a', 'b', 'c'])
  for (const invalid of [
    tryCreateSelectionState(domain, 'single', { selected: ['a', 'b'] }),
    tryCreateSelectionState(domain, 'multiple', { selected: ['missing'] }),
    tryCreateSelectionState(domain, 'multiple', { anchor: 'missing' }),
    tryCreateSelectionState(domain, 'invalid'),
  ]) {
    assert.equal(invalid.ok, false)
    assert.equal(invalid.error.class, 'construction')
  }

  const forged = Object.freeze({
    selected: Object.freeze(['a', 'b']),
    anchor: null,
    size: 2,
    has: (id) => id === 'a' || id === 'b',
  })
  const rejected = reconcileSelection(forged, domain, 'single')
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.class, 'transition-rejection')
  assert.equal(rejected.error.code, 'invalid-selection-cardinality')
  const invalidMode = reconcileSelection(forged, domain, 'invalid')
  assert.equal(invalidMode.ok, false)
  assert.equal(invalidMode.error.code, 'invalid-selection-mode')

  const state = unwrap(tryCreateSelectionState(domain, 'multiple', { selected: ['a'] }))
  assert.equal(selectOne(state, 'missing', domain), state)
  assert.equal(toggleMultipleSelection(state, 'missing', domain), state)
  assert.equal(selectInterval(state, 'a', 'missing', domain, false), state)
  assert.deepEqual(
    selectInterval(state, 'b', 'c', domain, true).selected,
    ['a', 'b', 'c'],
  )

  const cursor = createCursorState('b')
  void toggleMultipleSelection(state, 'b', domain)
  assert.equal(cursor.current, 'b')
  assert.equal('current' in state, false)
})

test('canonical sparse and dense toggles never scan unselected domain positions', () => {
  const base = createSequence(Array.from({ length: 10_000 }, (_, index) => `id-${index}`))
  for (const selected of [
    ['id-0'],
    base.ids.filter((_id, index) => index % 2 === 0),
    base.ids,
  ]) {
    const calls = { at: 0, contains: 0, indexOf: 0 }
    const domain = {
      size: base.size,
      at(index) { calls.at += 1; return base.at(index) },
      contains(id) { calls.contains += 1; return base.contains(id) },
      indexOf(id) { calls.indexOf += 1; return base.indexOf(id) },
    }
    const state = unwrap(tryCreateSelectionState(domain, 'multiple', { selected }))
    calls.at = 0
    calls.contains = 0
    calls.indexOf = 0
    const toggled = toggleMultipleSelection(state, 'id-9999', domain)
    assert.equal(calls.at, 0)
    assert.equal(calls.contains, 0)
    assert.equal(calls.indexOf, 1)
    assert.equal(toggled.has('id-9999'), !state.has('id-9999'))
  }
})

test('a selection that a new domain leaves as it is belongs to that domain from then on', () => {
  const ids = Array.from({ length: 1_000 }, (_, index) => `id-${index}`)
  const before = createSequence(ids), base = createSequence([...ids, 'later'])
  let lookups = 0
  const after = {
    size: base.size,
    at: (index) => base.at(index),
    contains: (id) => base.contains(id),
    indexOf: (id) => { lookups += 1; return base.indexOf(id) },
  }
  const state = unwrap(tryCreateSelectionState(before, 'multiple', { selected: ids, anchor: 'id-3' }))
  assert.equal(unwrap(reconcileSelection(state, before, 'multiple')), state)
  const moved = unwrap(reconcileSelection(state, after, 'multiple'))
  assert.deepEqual(observe(moved), observe(state))
  assert.equal(moved.selected, state.selected, 'an owner that compares the members sees no change')
  assert.equal(unwrap(reconcileSelection(moved, after, 'multiple')), moved)
  lookups = 0
  assert.equal(toggleMultipleSelection(moved, 'later', after).size, 1_001)
  assert.equal(lookups, 1)
})

function observe(state) {
  return { selected: state.selected, anchor: state.anchor }
}

function assertRenamed(source, target, rename) {
  assert.deepEqual(
    new Set(target.selected),
    new Set(source.selected.map((id) => rename.get(id))),
  )
  assert.equal(target.anchor, source.anchor === null ? null : rename.get(source.anchor))
}

test('the public constructor throws where the other form answers with an error', () => {
  const domain = createSequence(['a', 'b'])
  assert.deepEqual(createSelectionState(domain, 'multiple', { selected: ['b', 'a'], anchor: 'a' }).selected, ['a', 'b'])
  for (const [mode, input] of [['single', { selected: ['a', 'b'] }], ['multiple', { selected: ['missing'] }], ['other', {}]]) {
    const { error } = tryCreateSelectionState(domain, mode, input)
    assert.throws(() => createSelectionState(domain, mode, input), { code: error.code })
  }
})
