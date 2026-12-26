/* Composite evidence: the tags, the text and the place of a person, against a list that is worked out by hand */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyTagsInputEvent,
  createTagsInputController,
  createTagsInputState,
  synchronizeTagsInputState,
  tryCreateTagsInputState,
} from '../../.verification-dist/tags-input.js'
import { powerset, unwrap } from '../support.mjs'

const announce = (parts) => ({ type: 'announce-tags', added: [], removed: [], skipped: [], ...parts })
const apply = (state, event, policies) => unwrap(applyTagsInputEvent(state, event, policies))
const read = ({ tags, draft, current }) => [tags.join(' '), draft, current]

test('every move and removal takes a person where the list says', () => {
  let steps = 0
  for (const tags of [[], ['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'a', 'b']]) {
    for (const current of [null, ...tags.keys()]) {
      const state = createTagsInputState(tags, 'text', current)
      // The text stands behind the last tag.
      const places = [...tags.keys(), null], place = places.indexOf(current)
      const moves = {
        next: places[place + 1] ?? null,
        previous: tags.length === 0 ? null : places[Math.max(0, place - 1)],
        'focus-input': null,
      }
      for (const [event, target] of Object.entries(moves)) {
        const { state: next, commands } = apply(state, event)
        assert.deepEqual([read(next), commands], [
          [tags.join(' '), 'text', target], [target === null ? { type: 'focus-input' } : { type: 'focus-tag', index: target }],
        ])
        if (target === current) assert.equal(next, state)
        steps += 1
      }
      const removals = [
        ['remove-current', current], ['remove-last', tags.length === 0 ? null : tags.length - 1],
        ...[-1, 0, 1, 2, 3].map((index) => [{ type: 'remove', index }, index >= 0 && index < tags.length ? index : null]),
      ]
      for (const [event, index] of removals) {
        steps += 1
        if (index === null) {
          const { error } = applyTagsInputEvent(state, event)
          assert.deepEqual([error.class, error.code], ['transition-rejection', 'tags-input-index-outside-domain'])
          continue
        }
        const left = [...tags.slice(0, index), ...tags.slice(index + 1)], { state: next, commands } = apply(state, event)
        const stays = event === 'remove-last' || left.length === 0 ? null : left[index] === undefined ? left.length - 1 : index
        assert.deepEqual(read(next), [left.join(' '), 'text', stays])
        assert.deepEqual(commands, [
          announce({ removed: [tags[index]] }),
          ...(event === 'remove-last' ? [] : [stays === null ? { type: 'focus-input' } : { type: 'focus-tag', index: stays }]),
        ])
      }
      const cleared = apply(state, 'clear')
      if (tags.length === 0) assert.deepEqual(cleared, { state, commands: [] })
      else assert.deepEqual([read(cleared.state), cleared.commands], [['', 'text', null], [announce({ removed: tags }), { type: 'focus-input' }]])
    }
  }
  assert.equal(steps, 14 * 10)
})

test('one tag is added by the same rule from the text, as a value and among others', () => {
  const state = createTagsInputState(['dom'], ' terminal ', 0)
  const cases = [
    [' vue ', {}, 'vue'], ['', {}, 'empty-tag'], ['  ', {}, 'empty-tag'], ['dom', {}, 'duplicate-tag'], [' dom ', {}, 'duplicate-tag'],
    ['dom', { allowDuplicate: true }, 'dom'], ['Dom', { normalize: (value) => value.toLowerCase() }, 'duplicate-tag'],
    ['vue', { maxTags: 1 }, 'max-tags-exceeded'], ['vue', { maxTags: 2 }, 'vue'], ['vue', { maxTags: undefined }, 'vue'],
  ]
  for (const [value, policies, outcome] of cases) {
    const refused = !['vue', 'dom'].includes(outcome)
    for (const [from, event] of [
      [state, { type: 'add', value }], [createTagsInputState(['dom'], value, 0), { type: 'add' }],
    ]) {
      const result = applyTagsInputEvent(from, event, policies)
      if (refused) assert.equal(result.error.code, outcome)
      else assert.deepEqual([read(result.value.state), result.value.commands], [[`dom ${outcome}`, '', null], [announce({ added: [outcome] })]])
    }
    const { state: next, commands } = apply(state, { type: 'add-all', values: [value] }, policies)
    if (refused) assert.deepEqual([next === state, commands], [true, [announce({ skipped: [value] })]])
    else assert.deepEqual([read(next), commands], [[`dom ${outcome}`, '', null], [announce({ added: [outcome] })]])
  }
  const several = apply(createTagsInputState(['dom'], 'draft'), { type: 'add-all', values: [' vue ', 'dom', '', 'core', 'vue', 'terminal'] }, { maxTags: 3 })
  assert.deepEqual([read(several.state), several.commands], [
    ['dom vue core', '', null], [announce({ added: ['vue', 'core'], skipped: ['dom', '', 'vue', 'terminal'] })],
  ])
  assert.deepEqual(apply(state, { type: 'add-all', values: [] }), { state, commands: [] })
})

test('a comma that a person types ends a tag, and one that came with other text does not', () => {
  const cases = [
    // before, typed, tags, text
    ['red', 'red,', 'x red', ''],
    ['red', 're,d', 'x re', 'd'],
    ['', ',', 'x', ''],
    ['  ', '  ,', 'x', ''],
    ['', '한국,', 'x 한국', ''],
    ['', 'red, blue, green', 'x red blue', ' green'],
    ['', ', red,', 'x red', ''],
    // A tag that is refused stays in the text without its comma, as if that had not been typed.
    ['x', 'x,', 'x', 'x'],
    ['x', ',x', 'x', 'x'],
    ['', 'x, red', 'x', 'x red'],
    // The commas that were there before are part of the text.
    ['a, b', 'a, bc', 'x', 'a, bc'],
    ['a, b', 'a, b,', 'x a, b', ''],
    ['a,b', 'a,,b', 'x a,', 'b'],
    ['a,b', 'a,', 'x', 'a,'],
    ['a,b', 'c', 'x', 'c'],
  ]
  for (const [draft, value, tags, text] of cases) {
    const state = createTagsInputState(['x'], draft, 0)
    const { state: next, commands } = apply(state, { type: 'type', value })
    assert.deepEqual([next.tags.join(' '), next.draft, next.current], [tags, text, null], JSON.stringify([draft, value]))
    const added = next.tags.slice(1)
    assert.deepEqual(commands, added.length === 0 ? [] : [announce({ added })])
    // The same text in one piece is only text.
    assert.deepEqual(read(apply(state, { type: 'input', value }).state), ['x', value, null])
  }
  const full = apply(createTagsInputState(['x'], 'red'), { type: 'type', value: 'red,' }, { maxTags: 1 })
  assert.deepEqual([read(full.state), full.commands], [['x', 'red', null], []])
  const same = createTagsInputState(['x'], 'red')
  assert.equal(apply(same, { type: 'type', value: 'red' }).state, same)
})

test('a state or an event that a tags input does not know is refused', () => {
  const state = createTagsInputState(['a', 'b'], 'text', 1)
  const refused = [
    ...['0', 0.5, NaN, undefined, null, Infinity].flatMap((index) => ['remove', 'focus-tag'].map((type) => [{ type, index }, 'tags-input-index-outside-domain'])),
    ...[1, null, undefined].flatMap((value) => ['input', 'type'].map((type) => [{ type, value }, 'invalid-tags-input-draft'])),
    [{ type: 'add', value: 1 }, 'invalid-tags-input-draft'],
    [{ type: 'add-all', values: 'dom' }, 'invalid-tags-input-value'], [{ type: 'add-all', values: ['dom', 1] }, 'invalid-tags-input-value'],
    ...['remove', 'nxt', null, undefined, 1, {}, { type: 'other', index: 0 }].map((event) => [event, 'invalid-tags-input-event']),
  ]
  for (const [event, code] of refused) {
    const { error } = applyTagsInputEvent(state, event)
    assert.deepEqual([error.class, error.code], ['transition-rejection', code], JSON.stringify(event))
  }
  for (const current of [2, -1, 0.5, NaN, '0']) assert.equal(tryCreateTagsInputState(['a', 'b'], '', current).error.code, 'invalid-tags-input-current')
  // A gap in a list is no tag either.
  for (const input of [['a', ''], [1], 'a', [, 'a'], ['a', , 'b'], new Array(2)]) assert.equal(tryCreateTagsInputState(input).error.code, 'invalid-tags-input-value')
})

test('a person stays on their tag when the owner changes the list around it', () => {
  const before = ['a', 'b', 'c', 'd']
  let changes = 0
  for (const after of [
    ...powerset(before), ['b', 'a', 'c', 'd'], ['d', 'c', 'b', 'a'], ['x', ...before], ['a', 'x', 'b', 'c', 'd'], [...before, 'x'], ['x', 'y'], ['a', 'x', 'c', 'd'],
  ]) {
    for (const [index, tag] of before.entries()) {
      const { current, tags } = unwrap(synchronizeTagsInputState(createTagsInputState(before, 'text', index), { tags: after }))
      const expected = after.includes(tag) ? after.indexOf(tag) : after.length === 0 ? null : Math.min(index, after.length - 1)
      assert.deepEqual([current, tags], [expected, after], JSON.stringify({ after, tag }))
      changes += 1
    }
  }
  assert.equal(changes, 23 * 4)
  // Of two equal tags the one that was taken out tells which of them a person stood on.
  const twice = createTagsInputState(['a', 'b', 'c', 'b'], '', 1)
  assert.deepEqual(read(unwrap(synchronizeTagsInputState(twice, { tags: ['a', 'c', 'b'] }))), ['a c b', '', 1])
  assert.deepEqual(read(unwrap(synchronizeTagsInputState(createTagsInputState(['b', 'a', 'b'], '', 2), { tags: ['a', 'b'] }))), ['a b', '', 1])
  const state = createTagsInputState(before, 'text', 2)
  assert.equal(unwrap(synchronizeTagsInputState(state, {})), state)
  assert.equal(unwrap(synchronizeTagsInputState(state, { tags: [...before], draft: 'text' })), state)
  assert.equal(unwrap(synchronizeTagsInputState(createTagsInputState(before), { tags: ['a'] })).current, null)
  assert.equal(synchronizeTagsInputState(state, { tags: [''] }).error.code, 'invalid-tags-input-value')
  assert.equal(synchronizeTagsInputState(state, { draft: 1 }).error.code, 'invalid-tags-input-value')
})

const host = (more = {}) => ({
  toEvent: (input) => input,
  toEffect: ({ type, index }) => (index === undefined ? type : `${type}:${index}`),
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-key', message: `${name} has no use for ${input}.` }),
  ...more,
})
function owned(held, { accepts = true, ...options } = {}) {
  const values = { ...held }, heard = [], effects = []
  const controller = unwrap(createTagsInputController({
    policies: { allowDuplicate: true, maxTags: 5 }, ...options, ...held,
    onValueChange: (value) => { heard.push(['value', value.join(' ')]); if ('value' in held && accepts) values.value = [...value] },
    onInputValueChange: (value) => { heard.push(['inputValue', value]); if ('inputValue' in held && accepts) values.inputValue = value },
    onAnnounce: (change) => { heard.push(['announce', change]) },
  }, host({ publishEffect: (effect) => effects.push(effect) })))
  return { controller, heard, effects, answer: () => unwrap(controller.syncControlledValues(values)) }
}

test('an owner that accepts gets the control that keeps its values itself, and one that refuses keeps its own', () => {
  const events = [
    'next', 'previous', 'previous', 'remove-current', 'remove-last', 'clear', 'focus-input',
    ...[0, 1, 2].flatMap((index) => [{ type: 'remove', index }, { type: 'focus-tag', index }]),
    ...['a', 'b', 'c'].flatMap((value) => [{ type: 'add', value }, { type: 'type', value: `${value},` }, { type: 'input', value }]),
    { type: 'add' }, { type: 'add-all', values: ['a', 'b', 'a'] },
  ]
  let state = 7
  const next = (limit) => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return Math.floor((state / 2 ** 32) * limit) }
  const start = { value: ['a', 'b', 'a'], inputValue: 'x' }
  for (const names of powerset(['value', 'inputValue'])) {
    const held = Object.fromEntries(names.map((name) => [name, start[name]]))
    const given = { defaultValue: start.value, defaultInputValue: 'x' }
    for (let run = 0; run < 60; run += 1) {
      const free = owned({}, given), agreeing = owned(held, given), refusing = owned(held, { ...given, accepts: false })
      for (let step = 0; step < 40; step += 1) {
        const event = events[next(events.length)]
        const outcomes = [free, agreeing, refusing].map(({ controller }) => controller.handleEvent(event).ok)
        for (const { answer } of [agreeing, refusing]) answer()
        assert.equal(outcomes[0], outcomes[1])
        assert.deepEqual(read(agreeing.controller.getSnapshot().state), read(free.controller.getSnapshot().state), JSON.stringify({ names, event }))
        const kept = refusing.controller.getSnapshot().state
        if (names.includes('value')) assert.deepEqual(kept.tags, start.value)
        if (names.includes('inputValue')) assert.equal(kept.draft, 'x')
      }
      assert.deepEqual([agreeing.heard, agreeing.effects], [free.heard, free.effects])
    }
  }
})

test('one change is told once, with what it did to the tags', () => {
  const { controller, heard, effects } = owned({ value: ['a', 'b', 'c'] }, { accepts: false })
  controller.handleEvent('clear')
  assert.deepEqual(heard, [['value', ''], ['announce', { added: [], removed: ['a', 'b', 'c'], skipped: [] }]])
  assert.deepEqual(effects, ['announce-tags', 'focus-input'])
  heard.length = 0
  controller.handleEvent({ type: 'add-all', values: ['d', 'e', 'f'] })
  assert.deepEqual(heard, [['value', 'a b c d e'], ['announce', { added: ['d', 'e'], removed: [], skipped: ['f'] }]])
})

test('a tags input that cannot be changed can still be walked through', () => {
  const { controller } = owned({}, { defaultValue: ['a', 'b'], readOnly: true })
  unwrap(controller.handleEvent('previous'))
  assert.equal(controller.handleEvent('remove-current').error.code, 'interaction-read-only')
  assert.equal(controller.handleEvent({ type: 'type', value: 'x' }).error.code, 'interaction-read-only')
  unwrap(controller.configure({ disabled: true }))
  assert.equal(controller.handleEvent('previous').error.code, 'interaction-disabled')
  assert.equal(controller.getSnapshot().state.current, 1)
  unwrap(controller.configure({ policies: { maxTags: 2 } }))
  assert.equal(controller.handleEvent({ type: 'add', value: 'c' }).error.code, 'max-tags-exceeded')
})
