/* Composite evidence: text, query, popup, cursor and value of a combobox, in every state that a person or an owner can reach */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyComboboxEvent, comboboxIntent, createComboboxItems, createComboboxState, reconcileComboboxState,
  synchronizeComboboxState, tryCreateComboboxItems, tryCreateComboboxState,
} from '../../.verification-dist/combobox.js'
import {
  createReferenceCombobox, referenceApplyComboboxEvent, referenceGiveCombobox,
} from '../../.verification-dist/internal/reference/composites/combobox.reference.js'
import { applyTextEvent, createTextEditingState } from '../../.verification-dist/text.js'
import {
  comboboxObservation, comboboxResultObservation, powerset, referenceComboboxObservation, referenceComboboxResultObservation, unwrap,
} from '../support.mjs'

const LIST = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }, { id: 'c', label: 'Alpine' }]
const ITEMS = createComboboxItems(LIST)
const at = (offset) => ({ anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset })
const text = (value) => createTextEditingState(value, at(value.length))
const write = (value) => (state) => ({ type: 'text', event: {
  type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: state.text.snapshot.text.length, text: value, selection: at(value.length),
} })
const compose = (value) => (state) => ({ type: 'text', event: {
  type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: state.text.snapshot.text.length, text: value, selection: at(value.length),
} })
const settle = (value) => ({ text: { composition, snapshot } }) => ({ type: 'text', event: {
  type: 'composition-commit', startCodeUnitOffset: 0, endCodeUnitOffset: (composition?.baseline ?? snapshot).text.length, text: value, selection: at(value.length),
} })
const starts = (label, query) => label.toLowerCase().startsWith(query.toLowerCase())
const EVENTS = [
  'open', 'close', 'toggle', 'next', 'previous', 'accept', 'clear', ...LIST.map(({ id }) => ({ type: 'accept', id })), { type: 'accept', id: 'gone' },
  write(''), write('al'), write('Alpha'), compose('b'),
  { type: 'text', event: { type: 'composition-update', text: 'be', selection: at(2) } }, settle('be'), settle(''),
  { type: 'text', event: { type: 'composition-commit' } }, { type: 'text', event: { type: 'composition-cancel' } },
  { type: 'text', event: { type: 'select', selection: at(0) } },
]
const POLICIES = [undefined, starts].flatMap((matches) => [undefined, (id) => id !== 'a', () => false].flatMap((eligible) => ['stop', 'wrap'].map((boundary) => ({
  boundary, ...(matches === undefined ? {} : { matches }), ...(eligible === undefined ? {} : { eligible }),
}))))
const eventIn = (event, state) => typeof event === 'function' ? event(state) : event

/** Every state that events lead to from the given ones, each with the state of the reference model beside it. */
function* reach(policies, starts) {
  const known = new Map()
  const waiting = []
  const meet = (state, reference) => {
    const key = JSON.stringify(comboboxObservation(state))
    if (!known.has(key)) { known.set(key, true); waiting.push([state, reference]) }
  }
  for (const input of starts) meet(createComboboxState(ITEMS, input, policies), createReferenceCombobox(LIST, input, policies))
  while (waiting.length > 0) {
    const [state, reference] = waiting.pop()
    const next = yield [state, reference]
    for (const [reached, model] of next ?? []) meet(reached, model)
  }
}

test('every event in every reachable state does what the sentences of the reference model say', () => {
  let states = 0, steps = 0
  for (const policies of POLICIES) {
    const walk = reach(policies, [...[null, 'a', 'b', 'gone'].map((value) => ({ value })), { current: 'c' }])
    // Other rules than those that the state was reached with, as when the current candidate is disabled meanwhile.
    const changed = { ...policies, eligible: (id) => id !== 'c' }
    for (let step = walk.next(); !step.done;) {
      const [state, reference] = step.value, found = []
      states += 1
      assert.deepEqual(comboboxObservation(state), referenceComboboxObservation(reference))
      for (const source of EVENTS) {
        const event = eventIn(source, state)
        assert.deepEqual(
          comboboxResultObservation(applyComboboxEvent(ITEMS, state, event, changed)),
          referenceComboboxResultObservation(referenceApplyComboboxEvent(LIST, reference, event, changed)),
          JSON.stringify({ event, state: comboboxObservation(state), changed }),
        )
      }
      for (const source of EVENTS) {
        const event = eventIn(source, state), context = JSON.stringify({ event, state: comboboxObservation(state), policies })
        const actual = applyComboboxEvent(ITEMS, state, event, policies), expected = referenceApplyComboboxEvent(LIST, reference, event, policies)
        steps += 1
        if (!actual.ok) {
          assert.deepEqual([actual.error.class, actual.error.code], ['transition-rejection', expected.errorCode], context)
          continue
        }
        const { state: after, commands } = actual.value
        assert.equal(expected.ok, true, context)
        assert.deepEqual([comboboxObservation(after), commands], [referenceComboboxObservation(expected.state), expected.commands], context)
        // What never depends on the model: who may change the value, when a cursor exists, and what is asked of the host.
        const written = ({ text: { composition, snapshot } }) => (composition?.baseline ?? snapshot).text
        const emptied = event.type === 'text' && written(state) !== '' && written(after) === ''
        if (emptied) assert.deepEqual([after.value, after.query], [null, ''], context)
        else if (event.type === 'text') assert.equal(after.value, state.value, context)
        if (after.value !== state.value) assert.ok((state.popupOpen || event === 'clear' || emptied) && comboboxIntent(event, state) === 'mutate', context)
        if (event === 'clear') assert.deepEqual([after.value, after.text.snapshot.text, after.popupOpen, commands], [null, '', state.popupOpen, []], context)
        else if (!after.popupOpen) assert.equal(after.cursor.current, state.popupOpen ? null : state.cursor.current, context)
        else if (after.cursor.current !== null) {
          assert.notEqual(policies.eligible?.(after.cursor.current), false, context)
          if (policies.matches !== undefined) assert.ok(starts(ITEMS.labels.get(after.cursor.current), after.query ?? ''), context)
        }
        assert.equal(commands.filter(({ type }) => type === 'close-popup').length, state.popupOpen && !after.popupOpen ? 1 : 0, context)
        if (JSON.stringify(comboboxObservation(after)) === JSON.stringify(comboboxObservation(state))) assert.equal(after, state, context)
        found.push([after, expected.state])
      }
      step = walk.next(found)
    }
  }
  assert.ok(states > 2_000 && steps > 40_000, `${states} states, ${steps} steps`)
})

test('every value, text, open state and set of candidates from the owner fits every reachable state', () => {
  const lists = [
    LIST, [...LIST], [...LIST].reverse(), LIST.slice(1), [], [{ id: 'a', label: 'Aleph' }, { id: 'gone', label: 'Gone' }], [{ id: 'd', label: 'Almond' }, LIST[2]],
  ]
  const given = [
    {}, ...[null, 'a', 'b', 'gone', 'elsewhere'].map((value) => ({ value })), { open: true }, { open: false }, { open: true, value: 'b' },
    ...['', 'al', 'Beta', 'be'].flatMap((value) => [{ text: text(value) }, { text: text(value), value: 'b' }, { text: text(value), open: true }]),
    { current: null }, { value: null, text: text('') },
  ]
  let steps = 0
  for (const policies of POLICIES.filter(({ boundary }) => boundary === 'stop')) {
    const walk = reach(policies, [null, 'a', 'gone'].map((value) => ({ value })))
    for (let step = walk.next(); !step.done;) {
      const [state, reference] = step.value
      for (const list of lists) {
        const items = list === LIST ? ITEMS : createComboboxItems(list)
        for (const { open, ...input } of given) {
          const actual = unwrap(synchronizeComboboxState(items, state, { ...input, ...(open === undefined ? {} : { popupOpen: open }) }, policies))
          const expected = referenceGiveCombobox({ items: list, previousItems: LIST }, reference, { ...input, ...(open === undefined ? {} : { open }) }, policies)
          const context = JSON.stringify({ list, given: { open, ...input }, state: comboboxObservation(state) })
          assert.deepEqual([comboboxObservation(actual.state), actual.commands], [referenceComboboxObservation(expected.state), expected.commands], context)
          assert.equal(actual.state.value, input.value === undefined ? state.value : input.value, context)
          const again = unwrap(synchronizeComboboxState(items, actual.state, { ...structuredClone(input), ...(open === undefined ? {} : { popupOpen: open }) }, policies))
          assert.equal(again.state, actual.state, context); assert.deepEqual(again.commands, [], context)
          steps += 1
        }
      }
      step = walk.next(EVENTS.flatMap((source) => {
        const event = eventIn(source, state), actual = applyComboboxEvent(ITEMS, state, event, policies)
        return actual.ok ? [[actual.value.state, referenceApplyComboboxEvent(LIST, reference, event, policies).state]] : []
      }))
    }
  }
  assert.ok(steps > 50_000, `${steps} steps`)
})

test('a refused part stays, and nothing else waits for it', () => {
  const policies = { matches: starts }
  const parts = { value: 'value', text: 'text', popupOpen: 'open', current: 'current' }
  for (const held of powerset(Object.keys(parts))) {
    const controlled = Object.fromEntries(held.map((part) => [part, true]))
    const walk = reach(policies, [null, 'a', 'gone'].map((value) => ({ value })))
    for (let step = walk.next(); !step.done;) {
      const [state] = step.value, before = comboboxObservation(state), next = []
      for (const source of EVENTS) {
        const event = eventIn(source, state), result = applyComboboxEvent(ITEMS, state, event, policies)
        if (!result.ok) continue
        next.push([result.value.state, null])
        const kept = reconcileComboboxState(ITEMS, state, result.value.state, controlled)
        const proposed = comboboxObservation(result.value.state), after = comboboxObservation(kept), context = JSON.stringify({ held, event, before, proposed, after })
        for (const part of held) assert.deepEqual(after[parts[part]], before[parts[part]], context)
        // A typed text does not name the value that is given up with it, and neither does one that a person empties.
        const waits = held.includes('value') && proposed.value !== before.value && (proposed.value !== null || (before.query === null && event === 'clear'))
        if (!held.includes('value')) assert.equal(after.value, proposed.value, context)
        if (!held.includes('popupOpen')) assert.equal(after.open, proposed.open, context)
        if (!held.includes('text')) assert.deepEqual([after.text, after.query], waits ? [before.text, before.query] : [proposed.text, proposed.query], context)
        else assert.equal(after.query, before.query, context)
        if (held.includes('current')) continue
        if (after.open && !proposed.open) assert.equal(after.current, proposed.value === before.value ? before.current : proposed.value, context)
        else if (after.open && after.query !== proposed.query) assert.equal(after.current, before.current, context)
        else assert.equal(after.current, proposed.current, context)
      }
      step = walk.next(next)
    }
  }
})

test('the text names the value, and a value without its candidate waits for the name', () => {
  const name = (state) => [state.text.snapshot.text, state.query, state.value]
  assert.deepEqual(name(createComboboxState(ITEMS)), ['', null, null])
  assert.deepEqual(name(createComboboxState(ITEMS, { value: 'b' })), ['Beta', null, 'b'])
  assert.equal(createComboboxState(ITEMS, { value: 'b' }).text.snapshot.selection.focusCodeUnitOffset, 4)
  assert.deepEqual(name(createComboboxState(ITEMS, { value: 'b', inputValue: 'be' })), ['be', 'be', 'b'])
  assert.deepEqual(name(createComboboxState(ITEMS, { value: 'b', inputValue: 'Beta', query: 'Beta' })), ['Beta', 'Beta', 'b'])
  assert.deepEqual(name(createComboboxState(ITEMS, { inputValue: 'be' })), ['be', 'be', null])
  const waiting = createComboboxState(createComboboxItems([]), { value: 'b' })
  assert.deepEqual(name(waiting), ['', null, 'b'])
  assert.deepEqual(name(unwrap(synchronizeComboboxState(ITEMS, waiting)).state), ['Beta', null, 'b'])
  const known = createComboboxState(createComboboxItems([]), { value: 'b', inputValue: 'Known elsewhere' })
  assert.deepEqual(name(known), ['Known elsewhere', null, 'b'])
  assert.deepEqual(name(unwrap(synchronizeComboboxState(ITEMS, known)).state), ['Beta', null, 'b'])
  // A pick keeps its name when the next answer no longer holds it.
  const picked = unwrap(applyComboboxEvent(ITEMS, createComboboxState(ITEMS, { popupOpen: true }), { type: 'accept', id: 'b' })).state
  assert.deepEqual(name(unwrap(synchronizeComboboxState(createComboboxItems([]), picked)).state), ['Beta', null, 'b'])
})

test('an arrow key opens on the value, and otherwise on the end that it comes from', () => {
  const open = (input, event, policies) => unwrap(applyComboboxEvent(ITEMS, createComboboxState(ITEMS, input), event, policies)).state.cursor.current
  assert.deepEqual(['next', 'previous', 'open', 'toggle'].map((event) => open({}, event)), ['a', 'c', null, null])
  assert.deepEqual(['next', 'previous', 'open', 'toggle'].map((event) => open({ value: 'b' }, event)), ['b', 'b', 'b', 'b'])
  assert.deepEqual(['next', 'previous', 'open'].map((event) => open({ value: 'b' }, event, { eligible: (id) => id !== 'b' })), ['a', 'c', null])
  assert.deepEqual(['next', 'previous', 'open'].map((event) => open({ value: 'b', inputValue: 'al' }, event, { matches: starts })), ['a', 'c', 'a'])
  // A candidate that waits in the closed popup comes first, as long as a person can take it.
  assert.deepEqual(['next', 'previous', 'open', 'toggle'].map((event) => open({ value: 'b', current: 'c' }, event)), ['c', 'c', 'c', 'c'])
  assert.deepEqual(['next', 'previous', 'open'].map((event) => open({ value: 'b', current: 'c' }, event, { eligible: (id) => id !== 'c' })), ['b', 'b', 'b'])
})

test('a disabled combobox can close, and a read-only one can open and move', () => {
  const intents = (popupOpen) => Object.fromEntries(['open', 'close', 'toggle', 'next', 'previous', 'accept', 'clear'].map((event) => [event, comboboxIntent(event, { popupOpen })]))
  assert.deepEqual(intents(false), { open: 'navigate', close: 'configure', toggle: 'navigate', next: 'navigate', previous: 'navigate', accept: 'mutate', clear: 'mutate' })
  assert.deepEqual(intents(true), { ...intents(false), toggle: 'configure' })
  assert.equal(comboboxIntent({ type: 'accept', id: 'a' }, { popupOpen: true }), 'mutate')
  for (const { type, event } of EVENTS.filter((source) => typeof source === 'function').map((source) => source(createComboboxState(ITEMS)))) assert.equal(comboboxIntent({ type, event }, { popupOpen: false }), 'mutate')
  assert.equal(comboboxIntent({ type: 'text', event: { type: 'select', selection: at(0) } }, { popupOpen: false }), 'navigate')
})

test('a match is asked for with the label, the text and the candidate', () => {
  const asked = []
  const policies = { matches: (...given) => { asked.push(given); return given[2] === 'b' } }
  assert.equal(unwrap(applyComboboxEvent(ITEMS, createComboboxState(ITEMS), write('x')(createComboboxState(ITEMS)), policies)).state.cursor.current, 'b')
  assert.deepEqual(asked, [['Alpha', 'x', 'a'], ['Beta', 'x', 'b']])
  asked.length = 0; createComboboxState(ITEMS, { value: 'b', popupOpen: true }, policies)
  assert.deepEqual(asked, [['Beta', '', 'b']], 'nothing is searched while the text names the value')
})

test('a key and an acceptance ask about the candidates that they pass, not about all of them', () => {
  for (const size of [1, 128, 4_096]) {
    const items = createComboboxItems(Array.from({ length: size }, (_, index) => ({ id: `i${index}`, label: `Candidate ${index}` })))
    let asked = 0
    const policies = { matches: () => { asked += 1; return true }, eligible: (id) => { asked += 1; return id !== 'i1' } }
    const asks = (run) => { asked = 0; const result = unwrap(run()); return [result.state, asked] }
    const [opened, atFirst] = asks(() => applyComboboxEvent(items, createComboboxState(items), 'next', policies))
    const [moved, onward] = asks(() => applyComboboxEvent(items, opened, 'next', policies))
    assert.equal(moved.cursor.current, size > 2 ? 'i2' : 'i0'); assert.equal(atFirst, 2); assert.ok(onward <= 4, `${onward} questions`)
    assert.ok(asks(() => applyComboboxEvent(items, moved, 'accept', policies))[1] <= 2)
    assert.equal(asks(() => applyComboboxEvent(items, moved, { type: 'text', event: { type: 'select', selection: at(0) } }, policies))[1], 0)
    assert.equal(asks(() => applyComboboxEvent(items, moved, 'close', policies))[1], 0)
  }
})

test('a state from outside is checked, and nobody can change it afterwards', () => {
  const state = createComboboxState(ITEMS, { popupOpen: true, current: 'b' })
  const outside = structuredClone(state)
  const taken = unwrap(applyComboboxEvent(ITEMS, outside, { type: 'text', event: { type: 'select', selection: at(0) } })).state
  outside.cursor.current = 'a'; outside.text.snapshot.text = 'changed'
  assert.deepEqual(comboboxObservation(taken), comboboxObservation(state)); assert.ok(Object.isFrozen(taken) && Object.isFrozen(taken.cursor))
  assert.deepEqual(applyComboboxEvent(ITEMS, structuredClone(state), 'next'), applyComboboxEvent(ITEMS, state, 'next'))
  for (const [part, code] of [
    [{ cursor: { current: 'gone' } }, 'combobox-cursor-outside-domain'], [{ popupOpen: 'yes' }, 'invalid-popup-state'],
    [{ query: 1 }, 'invalid-combobox-query'], [{ value: {} }, 'invalid-combobox-value'], [{ value: 1.5 }, 'invalid-combobox-value'],
  ]) {
    const applied = applyComboboxEvent(ITEMS, { ...state, ...part }, 'next')
    assert.deepEqual([applied.error?.class, applied.error?.code], ['transition-rejection', code])
    assert.deepEqual([synchronizeComboboxState(ITEMS, { ...state, ...part }).error?.class, synchronizeComboboxState(ITEMS, { ...state, ...part }).error?.code], ['construction', code])
  }
})

test('labels, inputs, events and policies that a combobox cannot use are refused', () => {
  const code = (result) => result.ok ? 'accepted' : result.error.code
  assert.equal(code(tryCreateComboboxItems([{ id: 'a', label: '\ud800' }])), 'invalid-candidate-label')
  assert.equal(code(tryCreateComboboxItems([{ id: 'a' }])), 'invalid-candidate-label')
  assert.equal(code(tryCreateComboboxItems([LIST[0], LIST[0]])), 'duplicate-id')
  assert.equal(code(tryCreateComboboxState(ITEMS, { inputValue: 'a', text: text('a') })), 'ambiguous-combobox-text')
  assert.equal(code(tryCreateComboboxState(ITEMS, { inputValue: 1 })), 'invalid-combobox-input-value')
  assert.equal(code(tryCreateComboboxState(ITEMS, { current: 'gone' })), 'combobox-cursor-outside-domain')
  assert.equal(code(synchronizeComboboxState(ITEMS, createComboboxState(ITEMS), { current: 'gone' })), 'combobox-cursor-outside-domain')
  const started = { type: 'composition-start', startCodeUnitOffset: 2, endCodeUnitOffset: 2, text: 'p', selection: at(3) }
  const composing = createComboboxState(ITEMS, { popupOpen: true, current: 'a', text: unwrap(applyTextEvent(text('al'), started)).state })
  assert.equal(code(applyComboboxEvent(ITEMS, composing, 'accept')), 'composition-active')
  for (const event of ['somewhere', null, {}, { type: 'focus', id: 'a' }]) assert.equal(code(applyComboboxEvent(ITEMS, composing, event)), 'invalid-combobox-event')
  for (const [policies, expected] of [
    [{ boundary: 'loop' }, 'invalid-combobox-boundary'], [{ matches: true }, 'invalid-filter-policy'], [{ eligible: true }, 'invalid-combobox-policies'], [null, 'invalid-combobox-policies'],
  ]) {
    assert.equal(code(applyComboboxEvent(ITEMS, composing, 'close', policies)), expected)
    assert.equal(code(tryCreateComboboxState(ITEMS, {}, policies)), expected)
    assert.equal(code(synchronizeComboboxState(ITEMS, composing, {}, policies)), expected)
  }
})
