/* Runtime evidence: the text that every host shares, with an owner that agrees, refuses, rewrites or answers late */
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyTextEvent, createTextController, createTextEditingState, sameTextEditingState } from '../../.verification-dist/text.js'
import { textObservation, unwrap } from '../support.mjs'

const at = (offset) => ({ anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset })
const text = (value, caret = value.length) => createTextEditingState(value, at(caret))
const write = (value) => ({ snapshot }) => ({
  type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: snapshot.text.length, text: value, selection: at(value.length),
})
const compose = (value) => ({ snapshot }) => ({
  type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: snapshot.text.length, text: value, selection: at(value.length),
})
const host = {
  toEvent: (key, state) => key.length === 1 ? {
    type: 'replace', startCodeUnitOffset: state.snapshot.selection.startCodeUnitOffset, endCodeUnitOffset: state.snapshot.selection.endCodeUnitOffset,
    text: key, selection: at(state.snapshot.selection.startCodeUnitOffset + 1),
  } : null,
  toEffect: (command) => command,
  unsupported: (key, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${key}.` }),
}

/** A text that writes down what it tells its owner. */
function traced(options = {}) {
  const said = []
  const controller = unwrap(createTextController({
    onValueChange: ({ value, previousValue }) => said.push([previousValue.snapshot.text, value.snapshot.text]), ...options,
  }, host))
  const send = (event) => controller.handleEvent(typeof event === 'function' ? event(controller.getSnapshot().state) : event)
  return { controller, send, said: () => said.splice(0), read: () => controller.getSnapshot().state.snapshot.text }
}

function random(seed) {
  let state = seed
  return (limit) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return Math.floor((state / 2 ** 32) * limit)
  }
}

test('an owner that accepts everything gets the same text as no owner, and hears of the same changes', () => {
  let edits = 0, refusals = 0
  for (let seed = 1; seed <= 200; seed += 1) {
    const next = random(seed * 7919), heard = { free: [], owned: [] }
    let store = text('ab')
    const learn = (to) => ({ value }) => { to.push(textObservation(value)) }
    const free = unwrap(createTextController({ defaultValue: store, onValueChange: learn(heard.free) }, host))
    const owned = unwrap(createTextController({ value: store, onValueChange: (change) => { store = change.value; learn(heard.owned)(change) } }, host))
    // What the rules of a text alone say, without a controller.
    let expected = store
    for (let step = 0; step < 40; step += 1) {
      const { snapshot, composition } = expected, { length } = composition?.baseline.text ?? snapshot.text
      const start = next(length + 1), end = start + next(length - start + 1), typed = ['', 'x', '한', 'yz'][next(4)]
      const edited = { startCodeUnitOffset: start, endCodeUnitOffset: end, text: typed, selection: at(start + typed.length) }
      const event = [
        { type: 'replace', ...edited }, { type: 'composition-start', ...edited }, { type: 'composition-update', ...edited },
        { type: 'composition-commit' }, { type: 'composition-commit', ...edited }, { type: 'composition-cancel' },
        { type: 'select', selection: { anchorCodeUnitOffset: next(snapshot.text.length + 1), focusCodeUnitOffset: next(snapshot.text.length + 1) } },
      ][next(7)]
      const ruled = applyTextEvent(expected, event), changed = ruled.ok && !sameTextEditingState(ruled.value.state, expected)
      if (ruled.ok) expected = ruled.value.state
      for (const [controller, to] of [[free, heard.free], [owned, heard.owned]]) {
        const before = to.length, result = controller.handleEvent(event)
        assert.equal(result.ok, ruled.ok, event.type)
        if (controller === owned) unwrap(owned.syncControlledValues({ value: store }))
        assert.deepEqual(textObservation(controller.getSnapshot().state), textObservation(expected), `${seed}/${step} ${event.type}`)
        assert.equal(to.length - before, changed ? 1 : 0, `${seed}/${step} ${event.type}`)
      }
      if (ruled.ok) edits += 1
      else refusals += 1
    }
    assert.deepEqual(heard.free, heard.owned)
  }
  assert.ok(edits > 3000 && refusals > 1000, `${edits}/${refusals}`)
})

test('an owner that refuses, rewrites or answers late decides on the text', () => {
  const { controller, send, said, read } = traced({ value: text('ab') })
  // A person sees what they write, so going back to the text of the owner is news as well.
  assert.equal(send(write('abc')).ok, true)
  assert.equal(read(), 'ab')
  assert.equal(send(write('ab')).ok, true)
  assert.deepEqual(said(), [['ab', 'abc'], ['abc', 'ab']])
  send(write('ab'))
  assert.deepEqual(said(), [], 'the same text once more says nothing')
  // Refused: the owner gives its own text again.
  send(write('abd'))
  unwrap(controller.syncControlledValues({ value: text('ab') }))
  assert.deepEqual([read(), said()], ['ab', [['ab', 'abd']]])
  send(write('abd'))
  assert.deepEqual(said(), [['ab', 'abd']], 'a person may ask again')
  // Rewritten, and the next edit starts from what the owner made of it.
  unwrap(controller.syncControlledValues({ value: text('ABD') }))
  assert.deepEqual([read(), said()], ['ABD', []])
  assert.equal(send({ type: 'replace', startCodeUnitOffset: 3, endCodeUnitOffset: 3, text: 'e', selection: at(4) }).ok, true)
  assert.deepEqual(said(), [['ABD', 'ABDe']])
  // An owner may take a text in the callback, and the next event already counts in it.
  let kept = text('')
  const inside = unwrap(createTextController({ value: kept, onValueChange: ({ value }) => {
    kept = value
    unwrap(inside.syncControlledValues({ value }))
  } }, host))
  for (const key of 'abc') assert.equal(inside.handleKeyboardInput(key).ok, true)
  assert.equal(kept.snapshot.text, 'abc')
  assert.equal(inside.handleKeyboardInput('Enter').error.code, 'unsupported-dom-key')
})

test('a text that nobody owns takes another one from its owner, and says so only when the control made it', () => {
  const { controller, said, read } = traced({ defaultValue: text('ab') })
  assert.equal(controller.syncControlledValues({ value: text('x') }).error.code, 'controlled-shape-mismatch')
  const { revision } = controller.getSnapshot()
  assert.equal(unwrap(controller.syncControlledValues({})).revision, revision)
  unwrap(controller.configure({}, { value: text('x') }))
  assert.deepEqual([read(), said()], ['x', []])
  assert.equal(unwrap(createTextController({}, host)).getSnapshot().state.snapshot.text, '')
  const owned = traced({ value: text('ab'), defaultValue: text('default') })
  assert.equal(owned.read(), 'ab')
  assert.equal(owned.controller.syncControlledValues({}).error.code, 'controlled-shape-mismatch')
  assert.equal(owned.controller.configure({}).error.code, 'controlled-shape-mismatch')
})

test('a field that cannot be edited keeps its text and lets a person choose in it', () => {
  for (const [interaction, code, selects] of [[{ disabled: true }, 'interaction-disabled', false], [{ readOnly: true }, 'interaction-read-only', true]]) {
    const { controller, send, said, read } = traced({ defaultValue: text('ab'), ...interaction })
    for (const event of [write('x'), compose('x'), { type: 'composition-commit' }, { type: 'composition-cancel' }]) assert.equal(send(event).error.code, code)
    const chosen = send({ type: 'select', selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 2 } })
    assert.equal(chosen.ok, selects)
    assert.deepEqual([read(), said()], ['ab', selects ? [['ab', 'ab']] : []])
    unwrap(controller.configure({}))
    assert.equal(send(write('x')).ok, true)
    assert.equal(read(), 'x')
  }
})

test('a composition that a field can no longer finish stays as a settled text, and its owner hears of it', () => {
  for (const interaction of [{ disabled: true }, { readOnly: true }]) {
    const free = traced({ defaultValue: text('ab') })
    unwrap(free.send(compose('한')))
    free.said()
    unwrap(free.controller.configure(interaction))
    assert.deepEqual(textObservation(free.controller.getSnapshot().state), textObservation(text('한')))
    assert.deepEqual(free.said(), [['한', '한']])

    let held = text('ab')
    const owned = unwrap(createTextController({ value: held, onValueChange: ({ value }) => { held = value } }, host))
    unwrap(owned.handleEvent(compose('한')(held)))
    assert.notEqual(held.composition, null)
    unwrap(owned.configure(interaction, { value: held }))
    assert.deepEqual([textObservation(owned.getSnapshot().state), textObservation(held)], [textObservation(text('한')), textObservation(text('한'))])

    const composing = unwrap(applyTextEvent(text('ab'), compose('한')(text('ab')))).state
    assert.equal(unwrap(createTextController({ defaultValue: composing, ...interaction }, host)).getSnapshot().state.composition, null)
  }
})

test('a text of an owner is checked before it counts', () => {
  const broken = { snapshot: { text: '\ud800', selection: at(0) }, composition: null }
  assert.equal(createTextController({ value: broken }, host).error.code, 'ill-formed-text')
  const { controller, read } = traced({ value: text('ab') })
  assert.equal(controller.syncControlledValues({ value: broken }).error.code, 'ill-formed-text')
  assert.equal(controller.configure({ disabled: true }, { value: broken }).error.code, 'ill-formed-text')
  assert.deepEqual([read(), controller.getInteraction().disabled], ['ab', false], 'a refused configuration leaves everything in place')
  assert.equal(controller.handleEvent({ type: 'other' }).error.code, 'invalid-text-event')
})
