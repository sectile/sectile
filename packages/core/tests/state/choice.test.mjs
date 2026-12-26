/* State evidence: what the owner of a choice control gives, against the rules written out one by one */
import assert from 'node:assert/strict'
import test from 'node:test'
import { reconcileChoiceState, synchronizeChoiceState } from '../../.verification-dist/internal/state/choice.state.js'
import { createListboxState } from '../../.verification-dist/listbox.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { canonicalIDs, powerset, unwrap } from '../support.mjs'

const ids = canonicalIDs(3)
const domains = [...powerset(ids)].map((items) => createSequence(items))

/** The rules of the owner step, each read from the sentence that states it. */
function expected(previous, items, input, { selectionMode, eligible }) {
  const selected = (input.selected ?? previous.selected).filter((id) => input.selected !== undefined || items.includes(id))
  const single = selectionMode === 'single'
  const usable = (id) => items.includes(id) && eligible(id)
  const start = selected.find(usable) ?? items.find(usable) ?? null
  let current = previous.current
  if (input.current !== undefined) current = input.current
  else if (single && !input.focused && input.selected !== undefined && selected[0] !== undefined
    && selected[0] !== previous.selected[0] && eligible(selected[0])) current = selected[0]
  else if (current !== null && !usable(current)) current = start
  return { current, selected: items.filter((id) => selected.includes(id)) }
}

test('an owner step keeps one rule for the value, the cursor and the items', () => {
  let steps = 0
  const start = domains.at(-1)
  for (const selectionMode of ['single', 'multiple']) {
    const allowed = (selected) => selectionMode === 'multiple' || selected.length <= 1
    for (const chosen of [...powerset(ids)].filter(allowed)) {
      for (const cursor of [null, ...ids]) {
        const state = createListboxState(start, { selected: chosen, current: cursor, anchor: chosen[0] ?? null }, selectionMode)
        for (const domain of domains) {
          for (const blocked of [null, ...ids]) {
            const policies = { selectionMode, eligible: (id) => id !== blocked }
            for (const selected of [undefined, ...[...powerset(domain.ids)].filter(allowed)]) {
              for (const current of [undefined, null, ...domain.ids]) {
                for (const focused of [false, true]) {
                  const input = {
                    focused,
                    ...(selected === undefined ? {} : { selected }),
                    ...(current === undefined ? {} : { current }),
                  }
                  const next = unwrap(synchronizeChoiceState(domain, state, input, policies))
                  assert.deepEqual(
                    { current: next.cursor.current, selected: [...next.selection.selected] },
                    expected({ current: cursor, selected: chosen }, domain.ids, input, policies),
                    JSON.stringify({ selectionMode, chosen, cursor, items: domain.ids, blocked, input }),
                  )
                  assert.equal(next.selection.anchor === null || domain.contains(next.selection.anchor), true)
                  // The same step again changes nothing, and says so by the same object.
                  assert.equal(unwrap(synchronizeChoiceState(domain, next, input, policies)), next)
                  steps += 1
                }
              }
            }
          }
        }
      }
    }
  }
  assert.equal(steps > 20_000, true)
})

test('an owner step refuses what is not in the items and leaves the state alone', () => {
  const domain = createSequence(ids)
  const state = createListboxState(domain, { selected: ['i1'], current: 'i1' })
  assert.equal(synchronizeChoiceState(domain, state, { current: 'gone' }).error.code, 'choice-cursor-outside-domain')
  assert.equal(synchronizeChoiceState(domain, state, { selected: ['gone'] }).error.code, 'selected-id-outside-domain')
  assert.equal(synchronizeChoiceState(domain, state, { selected: ['i0', 'i1'] }).error.code, 'invalid-selection-cardinality')
  assert.equal(synchronizeChoiceState(domain, state).value, state)
  assert.equal(synchronizeChoiceState(domain, state, { selected: ['i1'] }).value, state)
})

test('a control that now takes one item refuses the several that its owner still holds', () => {
  const domain = createSequence(ids)
  const several = createListboxState(domain, { selected: ['i0', 'i1'] }, 'multiple')
  const policies = { selectionMode: 'single' }
  assert.equal(synchronizeChoiceState(domain, several, {}, policies).error.code, 'invalid-selection-cardinality')
  assert.equal(synchronizeChoiceState(domain, several, { selected: ['i0', 'i1'] }, policies).error.code, 'invalid-selection-cardinality')
  assert.deepEqual(unwrap(synchronizeChoiceState(domain, several, { selected: ['i1'] }, policies)).selection.selected, ['i1'])
})

test('a proposal changes only the parts that the owner does not hold', () => {
  const domain = createSequence(ids)
  const previous = createListboxState(domain, { selected: ['i0'], current: 'i0' })
  const proposed = createListboxState(domain, { selected: ['i1'], current: 'i1' })
  for (const selected of [false, true]) {
    for (const current of [false, true]) {
      const next = reconcileChoiceState(domain, previous, proposed, { selected, current })
      assert.equal(next.selection, (selected ? previous : proposed).selection)
      assert.equal(next.cursor, (current ? previous : proposed).cursor)
      if (selected === current) assert.equal(next, selected ? previous : proposed)
    }
  }
})
