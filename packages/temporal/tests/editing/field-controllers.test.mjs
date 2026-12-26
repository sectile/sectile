import assert from 'node:assert/strict'
import test from 'node:test'
import { createTextEditingState } from '@sectile/core/text'
import { createDateFieldController, createDateFieldFormat } from '../../.verification-dist/fields/date-field.js'
import { createDateRangeFieldController } from '../../.verification-dist/fields/date-range-field.js'
import { createDateTimeFieldController, createDateTimeFieldFormat } from '../../.verification-dist/fields/date-time-field.js'
import { createDateTimeRangeFieldController } from '../../.verification-dist/fields/date-time-range-field.js'
import { createTimeFieldController, createTimeFieldFormat } from '../../.verification-dist/fields/time-field.js'
import { createTimeRangeFieldController } from '../../.verification-dist/fields/time-range-field.js'

const host = { toEvent: event => event, toEffect: command => command, unsupported: () => 'Unknown input.' }
const value = result => { assert.equal(result.ok, true, result.error?.message); return result.value }
const code = result => { assert.equal(result.ok, false); return result.error.code }
/** `press` sends an event as a key does, which the field may leave to what is around it. */
const create = (construct, options, added) => {
  const controller = value(construct(options, { ...host, ...added }))
  return { ...controller, handleEvent: event => controller.handleEvent(event).ok, press: event => controller.handleKeyboardInput(event).ok }
}
const date = (day, month = 10) => ({ year: 2026, month, day })
const time = (hour, minute = 0, second = 0) => ({ hour, minute, second, millisecond: 0 })
const at = (day, hour, minute = 0, second = 0) => ({ date: date(day), time: time(hour, minute, second) })
const dayFirst = createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] })
const monthFirst = createDateFieldFormat({ order: ['month', 'day', 'year'], literals: ['', '/', '/', ''] })
const minutes = createTimeFieldFormat({ precision: 'minute' })
const halfDay = createTimeFieldFormat({ precision: 'minute', hourCycle: 'h12' })
const stateOf = controller => controller.getSnapshot().state
const textOf = state => state.inputState.snapshot.text
const selectionOf = ({ inputState: { snapshot: { selection } } }) => [selection.anchorCodeUnitOffset, selection.focusCodeUnitOffset]
const typed = (text, anchor = text.length, focus = anchor) => createTextEditingState(text, { anchorCodeUnitOffset: anchor, focusCodeUnitOffset: focus })
const write = (held, text) => ({ type: 'text', event: {
  type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: textOf(held).length, text,
  selection: { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length },
} })
const type = (controller, text) => controller.handleEvent(write(stateOf(controller), text))
const typeInto = (controller, endpoint, text) => controller.handleEvent({ type: 'field', endpoint, event: write(stateOf(controller)[endpoint], text) })
const compose = { type: 'text', event: { type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: 1, text: 'ㅎ', selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 } } }

const kinds = [
  { name: 'date', construct: createDateFieldController, first: date(14), second: date(15), text: '2026-10-14', other: '2026-10-15', unreadable: '2026-10-' },
  { name: 'time', construct: createTimeFieldController, first: time(9, 30), second: time(10, 30), text: '09:30', other: '10:30', unreadable: '09:' },
  { name: 'date-time', construct: createDateTimeFieldController, first: at(14, 9, 30), second: at(15, 9, 30), text: '2026-10-14T09:30', other: '2026-10-15T09:30', unreadable: '2026-10-15T' },
]

for (const { name, construct, first, second, text, other, unreadable } of kinds) {
  test(`a ${name} field that holds its value tells what it becomes`, () => {
    const told = [], controller = create(construct, { defaultValue: first, onValueChange: next => { told.push(next) } })
    assert.equal(textOf(stateOf(controller)), text)
    assert.equal(controller.readDraft(), null)
    assert.equal(type(controller, other), true)
    assert.deepEqual(told, [], 'typing alone changes no value')
    assert.deepEqual(value(controller.readDraft()), second)
    assert.equal(controller.handleEvent('commit'), true)
    assert.deepEqual(told, [second]); assert.deepEqual(stateOf(controller).value, second)
    assert.equal(controller.readDraft(), null)
    controller.handleEvent('commit')
    assert.deepEqual(told, [second], 'a value that stays the same is not told again')
  })

  test(`a ${name} field shows the value of its owner again after a refusal`, () => {
    const asked = [], controller = create(construct, { value: first, onValueChange: next => { asked.push(next) } })
    type(controller, other); controller.handleEvent('commit')
    assert.deepEqual(asked, [second]); assert.deepEqual(stateOf(controller).value, first)
    assert.equal(textOf(stateOf(controller)), other, 'the text stays until the owner has answered')
    value(controller.syncControlledValues({ value: first }))
    assert.equal(textOf(stateOf(controller)), text)
    type(controller, other)
    value(controller.syncControlledValues({ value: first }))
    assert.equal(textOf(stateOf(controller)), other, 'the refused text is a draft when it is typed again')
  })

  test(`a ${name} field tells its owner also of the way back while an answer is missing`, () => {
    const asked = [], controller = create(construct, { value: first, onValueChange: next => { asked.push(next) } })
    controller.handleEvent({ type: 'set-value', value: second })
    type(controller, unreadable)
    assert.deepEqual(asked, [second], 'typing alone asks for nothing')
    controller.handleEvent({ type: 'set-value', value: first })
    assert.deepEqual(asked, [second, first])
  })

  test(`a ${name} field takes the answer of its owner without moving the caret`, () => {
    let controller
    controller = create(construct, { value: first, onValueChange: next => { value(controller.syncControlledValues({ value: next })) } })
    controller.handleEvent({ type: 'text', event: { type: 'select', selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 } } })
    controller.handleEvent('increment-segment')
    const [start, end] = selectionOf(stateOf(controller))
    assert.equal(start, 0, 'the first part is chosen'); assert.notEqual(end, 0)
    controller.handleEvent('increment-segment')
    assert.deepEqual(selectionOf(stateOf(controller)), [start, end])
  })

  test(`what a person types into a ${name} field stays while its owner renders`, () => {
    const controller = create(construct, { value: first })
    for (const draft of [unreadable, other]) {
      type(controller, draft)
      value(controller.syncControlledValues({ value: first }))
      assert.equal(textOf(stateOf(controller)), draft)
    }
    value(controller.syncControlledValues({ value: second }))
    assert.equal(textOf(stateOf(controller)), other, 'the typed text stands for the new value')
    type(controller, unreadable)
    value(controller.syncControlledValues({ value: null }))
    assert.equal(textOf(stateOf(controller)), unreadable); assert.equal(stateOf(controller).value, null)
    assert.equal(controller.handleEvent('cancel'), true)
    assert.equal(textOf(stateOf(controller)), '')
  })

  test(`a ${name} field that a person may not edit keeps no draft`, () => {
    for (const interaction of [{ readOnly: true }, { disabled: true }]) {
      const told = [], controller = create(construct, { value: first, onValueChange: next => { told.push(next) } })
      type(controller, other)
      value(controller.configure(interaction, { value: first }))
      assert.equal(textOf(stateOf(controller)), text); assert.equal(controller.readDraft(), null)
      assert.equal(type(controller, other), false); assert.equal(controller.handleEvent('increment-segment'), false)
      assert.deepEqual(told, [])
      const late = create(construct, { ...interaction, defaultValue: first, defaultInputState: typed(other) })
      assert.equal(textOf(stateOf(late)), text)
    }
  })

  test(`a ${name} field leaves the key that gives up a text to its surroundings while there is none`, () => {
    const controller = create(construct, { defaultValue: first })
    assert.equal(controller.press('cancel'), false)
    type(controller, unreadable)
    assert.equal(controller.press('cancel'), true)
    assert.equal(textOf(stateOf(controller)), text)
    assert.equal(controller.press('cancel'), false)
  })

  test(`a ${name} text that the input method is composing survives every change around it`, () => {
    const controller = create(construct, { value: first })
    controller.handleEvent(compose)
    const { inputState } = stateOf(controller)
    value(controller.syncControlledValues({ value: second }))
    assert.equal(stateOf(controller).inputState, inputState); assert.deepEqual(stateOf(controller).value, second)
    assert.equal(controller.handleEvent('commit'), false)
    value(controller.configure({ readOnly: true }, { value: second }))
    assert.equal(stateOf(controller).inputState.composition, null); assert.equal(textOf(stateOf(controller)), other)
  })

  test(`the owner of the text of a ${name} field may refuse it`, () => {
    const asked = [], controller = create(construct, { defaultValue: first, inputState: typed(text), onInputStateChange: next => { asked.push(next.snapshot.text) } })
    type(controller, other)
    assert.deepEqual(asked, [other]); assert.equal(textOf(stateOf(controller)), text)
    value(controller.syncControlledValues({ inputState: typed(other) }))
    assert.equal(textOf(stateOf(controller)), other)
    assert.equal(code(controller.syncControlledValues({ inputState: typed('x'.repeat(200)) })), `${name}-field-draft-too-long`)
    assert.equal(textOf(stateOf(controller)), other)
    assert.equal(code(controller.syncControlledValues({ value: second })), 'controlled-shape-mismatch')
  })
}

test('a new format moves the caret with the part it was in', () => {
  const read = (construct, { inputState, from, to, held }) => {
    const controller = create(construct, { value: held, defaultInputState: inputState, ...(from && { format: from }) })
    value(controller.configure({ format: to }, { value: held }))
    assert.deepEqual(stateOf(controller).value, held)
    return [textOf(stateOf(controller)), selectionOf(stateOf(controller))]
  }
  for (const [anchor, focus, expected] of [[0, 2, [3, 5]], [2, 0, [5, 3]], [1, 1, [5, 5]], [0, 10, [0, 10]], [10, 0, [10, 0]]]) {
    assert.deepEqual(read(createDateFieldController, { held: date(14), inputState: typed('10/14/2026', anchor, focus), from: monthFirst, to: dayFirst }), ['14/10/2026', expected])
  }
  const words = createTimeFieldFormat({ precision: 'minute', hourCycle: 'h12', order: ['dayPeriod', 'hour', 'minute'], dayPeriods: ['a', 'afternoon'], literals: ['', ' ', '.', ''] })
  for (const [anchor, focus, expected] of [[3, 5, [13, 15]], [5, 3, [15, 13]], [4, 4, [15, 15]], [0, 5, [0, 15]], [5, 0, [15, 0]]]) {
    assert.deepEqual(read(createTimeFieldController, { held: time(15, 30), inputState: typed('15:30', anchor, focus), to: words }), ['afternoon 03.30', expected])
  }
  assert.deepEqual(read(createTimeFieldController, { held: time(15, 30), inputState: typed('03:30 PM', 6, 8), from: halfDay, to: minutes }), ['15:30', [0, 2]])
  assert.deepEqual(read(createTimeFieldController, { held: time(15, 30), inputState: typed('15:30:00', 6, 8), from: createTimeFieldFormat({ precision: 'second' }), to: minutes }), ['15:30', [3, 5]])
  const timeFirst = createDateTimeFieldFormat({ date: dayFirst, time: minutes, order: ['time', 'date'] })
  const seconds = createDateTimeFieldFormat({ date: createDateFieldFormat({ order: ['year', 'month', 'day'] }), time: createTimeFieldFormat({ precision: 'second' }) })
  const periods = createDateTimeFieldFormat({ date: dayFirst, time: halfDay })
  for (const [selection, expected] of [[[11, 9], [7, 5]], [[0, 16], [0, 19]], [[9, 9], [7, 7]]]) {
    assert.deepEqual(read(createDateTimeFieldController, { held: at(14, 15, 24), inputState: typed('15:24 14/10/2026', ...selection), from: timeFirst, to: seconds }), ['2026-10-14 15:24:00', expected])
  }
  assert.deepEqual(read(createDateTimeFieldController, { held: at(14, 15, 24), inputState: typed('14/10/2026 03:24 PM', 17, 19), from: periods, to: seconds }), ['2026-10-14 15:24:00', [11, 13]])
  assert.deepEqual(read(createDateTimeFieldController, { held: at(14, 15, 24), inputState: typed('2026-10-14 15:24:00', 17, 19), from: seconds, to: timeFirst }), ['15:24 14/10/2026', [3, 5]])
  assert.deepEqual(read(createDateTimeFieldController, { held: at(14, 15, 24), inputState: typed('2026-10-14T15:24:00.000', 0, 0), to: timeFirst }), ['15:24 14/10/2026', [16, 16]])
})

test('a draft follows a new format when it can be read, and otherwise stays as it was typed', () => {
  const controller = create(createDateFieldController, { value: date(14), format: monthFirst })
  type(controller, '10/15/2026')
  value(controller.configure({ format: dayFirst }, { value: date(14) }))
  assert.equal(textOf(stateOf(controller)), '15/10/2026'); assert.deepEqual(stateOf(controller).value, date(14))
  assert.deepEqual(value(controller.readDraft()), date(15))
  type(controller, '16/')
  value(controller.configure({ format: monthFirst }, { value: date(14) }))
  assert.equal(textOf(stateOf(controller)), '16/')
  assert.equal(controller.handleEvent('cancel'), true); assert.equal(textOf(stateOf(controller)), '10/14/2026')
})

test('a text that is being composed waits with a new format', () => {
  const controller = create(createDateFieldController, { value: date(14), format: monthFirst })
  controller.handleEvent({ ...compose, event: { ...compose.event, text: '1' } })
  const { inputState } = stateOf(controller)
  value(controller.configure({ format: dayFirst }, { value: date(14) }))
  assert.equal(stateOf(controller).inputState, inputState)
})

test('a composed text is read in the format that it was begun in', () => {
  const start = { type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: 10, text: '10/09/2026', selection: { anchorCodeUnitOffset: 10, focusCodeUnitOffset: 10 } }
  const commit = text => ({ type: 'composition-commit', startCodeUnitOffset: 0, endCodeUnitOffset: 10, text, selection: { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length } })
  // Every one of these dates is another one in the format that comes meanwhile.
  for (const [formats, end, expected, draft] of [
    [[dayFirst], { type: 'composition-commit' }, '09/10/2026', null],
    [[dayFirst], { type: 'composition-cancel' }, '09/10/2026', null],
    [[dayFirst], commit('10/11/2026'), '11/10/2026', date(11)],
    [[dayFirst, monthFirst], commit('10/11/2026'), '10/11/2026', date(11)],
    [[dayFirst, monthFirst, dayFirst], commit('10/11/2026'), '11/10/2026', date(11)],
    [[dayFirst], commit('10/11'), '10/11', undefined],
  ]) {
    const field = create(createDateFieldController, { defaultValue: date(9), format: monthFirst })
    const range = create(createDateRangeFieldController, { defaultValue: { start: date(9), end: date(12) }, format: monthFirst })
    const starts = event => ({ type: 'field', endpoint: 'start', event: { type: 'text', event } })
    assert.equal(field.handleEvent({ type: 'text', event: start }), true); assert.equal(range.handleEvent(starts(start)), true)
    for (const format of formats) { value(field.configure({ format })); value(range.configure({ format })) }
    assert.equal(field.handleEvent({ type: 'text', event: end }), true); assert.equal(range.handleEvent(starts(end)), true)
    for (const [state, read] of [[stateOf(field), field.readDraft()], [stateOf(range).start, range.fields.start.readDraft()]]) {
      assert.deepEqual([textOf(state), state.value], [expected, date(9)])
      if (draft === undefined) assert.equal(read.ok, false)
      else assert.deepEqual(read && value(read), draft)
    }
    assert.equal(textOf(stateOf(range).end), formats.at(-1) === dayFirst ? '12/10/2026' : '10/12/2026')
    // The next text is one of the present format.
    type(field, '11/12/2026')
    assert.deepEqual(value(field.readDraft()), formats.at(-1) === dayFirst ? date(11, 12) : date(12, 11))
    assert.equal(textOf(stateOf(field)), '11/12/2026')
  }
})

test('a text that the owner gives together with a new format is one of that format', () => {
  const controller = create(createDateFieldController, { value: date(14), inputState: typed('10/14/2026'), format: monthFirst })
  value(controller.configure({ format: dayFirst }, { value: date(14), inputState: typed('10/11/2026') }))
  assert.equal(textOf(stateOf(controller)), '10/11/2026')
})

test('a draft that the next format has no room for gives way to the value', () => {
  for (const [draft, text] of [['2027-10-3', '2027'], ['2027-10-', '2026']]) {
    const controller = create(createDateFieldController, { value: date(14) })
    type(controller, draft)
    value(controller.configure({ granularity: 'year' }, { value: date(14) }))
    assert.equal(textOf(stateOf(controller)), text); assert.deepEqual(stateOf(controller).value, date(1, 1))
  }
})

test('a text with seconds that the value does not need stays with that value only', () => {
  const controller = create(createTimeFieldController, { value: time(9, 30) })
  type(controller, '09:30:00'); controller.handleEvent('commit')
  value(controller.syncControlledValues({ value: time(9, 30) }))
  assert.equal(textOf(stateOf(controller)), '09:30:00')
  value(controller.syncControlledValues({ value: time(10, 30) }))
  assert.equal(textOf(stateOf(controller)), '10:30')
})

test('a format that cannot write the value leaves the field as it is', () => {
  const controller = create(createTimeFieldController, { value: time(15, 30, 1), format: createTimeFieldFormat({ precision: 'second' }) })
  const before = controller.getSnapshot()
  assert.equal(code(controller.configure({ format: minutes }, { value: time(15, 30, 1) })), 'time-field-format-precision-loss')
  assert.equal(controller.getSnapshot(), before); assert.equal(textOf(stateOf(controller)), '15:30:01')
  const dateTime = create(createDateTimeFieldController, { defaultValue: at(14, 15, 24, 1) })
  assert.equal(code(dateTime.configure({ format: createDateTimeFieldFormat({ date: dayFirst, time: minutes }) })), 'time-field-format-precision-loss')
})

test('a field gives its text the length and the digits that its format has', () => {
  const controller = create(createDateFieldController, { value: date(14), format: dayFirst })
  assert.equal(controller.getMaximumLength(), 10); assert.equal(controller.getValueText(), '14/10/2026')
  assert.deepEqual(controller.findDigits('14/10/2026', 4), [3, 5])
  assert.deepEqual(controller.findDigits('14/10/2026', 4, '7'), [3, 5]); assert.equal(controller.findDigits('14/10/2026', 4, 'x'), null)
  assert.equal(controller.findDigits('14/', 1), null)
  assert.deepEqual(controller.readLoosely('2026-10-20'), date(20))
  assert.equal(controller.readLoosely('20/10/2026'), null, 'the browser puts such a text in itself')
  assert.equal(controller.readLoosely('soon'), null)
})

test('what surrounds a field has a say in its value but not in its text', () => {
  const asked = [], told = []
  const controller = create(createDateFieldController, { defaultValue: date(14), onValueChange: next => { told.push(next) } }, {
    admit: next => { asked.push(next); return next?.day === 15 ? { ok: false, error: { class: 'transition-rejection', code: 'calendar-value-unavailable', message: 'Taken.' } } : { ok: true, value: null } },
  })
  type(controller, '2026-10-15')
  assert.deepEqual(asked, [])
  assert.equal(controller.handleEvent('commit'), false)
  assert.equal(textOf(stateOf(controller)), '2026-10-15'); assert.deepEqual(stateOf(controller).value, date(14))
  assert.equal(controller.handleEvent('cancel'), true)
  assert.equal(controller.handleEvent({ type: 'set-value', value: date(16) }), true)
  assert.deepEqual(told, [date(16)]); assert.deepEqual(asked, [date(15), date(16)])
})

const ranges = [
  { name: 'date', construct: createDateRangeFieldController, points: [date(10), date(14), date(20)], texts: ['2026-10-10', '2026-10-14', '2026-10-20'] },
  { name: 'time', construct: createTimeRangeFieldController, points: [time(9), time(12), time(17)], texts: ['09:00', '12:00', '17:00'] },
  { name: 'date-time', construct: createDateTimeRangeFieldController, points: [at(14, 9), at(14, 12), at(15, 1)], texts: ['2026-10-14T09:00', '2026-10-14T12:00', '2026-10-15T01:00'] },
]
const set = (endpoint, next) => ({ type: 'field', endpoint, event: { type: 'set-value', value: next } })

for (const { name, construct, points: [early, middle, late], texts } of ranges) {
  test(`a ${name} range field tells its owner only of complete ranges`, () => {
    const told = [], controller = create(construct, { onValueChange: next => { told.push(next) } })
    assert.equal(controller.handleEvent(set('start', early)), true)
    assert.deepEqual(told, []); assert.equal(stateOf(controller).value, null)
    assert.equal(controller.handleEvent(set('end', middle)), true)
    assert.deepEqual(told, [{ start: early, end: middle }])
    assert.equal(controller.handleEvent(set('start', late)), false, 'an end never comes before the start')
    assert.deepEqual(stateOf(controller).value, { start: early, end: middle })
    assert.equal(controller.handleEvent(set('end', null)), true)
    assert.deepEqual(told.at(-1), null)
    assert.deepEqual(stateOf(controller).start.value, early)
  })

  test(`a ${name} range field keeps an end that a person entered alone while its owner holds no range`, () => {
    const asked = [], controller = create(construct, { value: null, onValueChange: next => { asked.push(next) } })
    controller.handleEvent(set('start', early))
    assert.deepEqual(stateOf(controller).start.value, early)
    value(controller.syncControlledValues({ value: null }))
    assert.deepEqual(stateOf(controller).start.value, early); assert.equal(textOf(stateOf(controller).start), texts[0])
    controller.handleEvent(set('end', late))
    value(controller.syncControlledValues({ value: null }))
    assert.equal(stateOf(controller).value, null, 'the owner refused the range')
    assert.deepEqual(stateOf(controller).start.value, early); assert.equal(textOf(stateOf(controller).end), '')
    controller.handleEvent(set('end', middle))
    assert.deepEqual(asked, [{ start: early, end: late }, { start: early, end: middle }])
    asked.shift()
    value(controller.syncControlledValues({ value: asked[0] }))
    assert.deepEqual(stateOf(controller).value, asked[0])
    controller.handleEvent(set('end', null))
    assert.deepEqual(asked.at(-1), null); assert.deepEqual(stateOf(controller).value, { start: early, end: middle }, 'the owner has not answered')
    value(controller.syncControlledValues({ value: null }))
    assert.deepEqual(stateOf(controller).start.value, early, 'clearing one end leaves the other')
    assert.equal(textOf(stateOf(controller).end), ''); assert.equal(stateOf(controller).value, null)
  })

  test(`a ${name} range field shows the range of its owner again after a refusal`, () => {
    const range = { start: early, end: late }, controller = create(construct, { value: range })
    typeInto(controller, 'end', texts[1])
    controller.handleEvent({ type: 'field', endpoint: 'end', event: 'commit' })
    assert.equal(textOf(stateOf(controller).end), texts[1])
    value(controller.syncControlledValues({ value: range }))
    assert.equal(textOf(stateOf(controller).end), texts[2]); assert.deepEqual(stateOf(controller).value, range)
    typeInto(controller, 'end', texts[1])
    value(controller.syncControlledValues({ value: range }))
    assert.equal(textOf(stateOf(controller).end), texts[1], 'the refused text is a draft when it is typed again')
    value(controller.configure({ readOnly: true }, { value: range }))
    assert.equal(textOf(stateOf(controller).end), texts[2])
    value(controller.configure({}, { value: range }))
    controller.handleEvent(set('start', null))
    value(controller.syncControlledValues({ value: range }))
    assert.deepEqual(stateOf(controller).value, range); assert.equal(textOf(stateOf(controller).start), texts[0])
    value(controller.syncControlledValues({ value: null }))
    for (const end of [stateOf(controller).start, stateOf(controller).end]) { assert.equal(end.value, null); assert.equal(textOf(end), '') }
  })

  test(`a ${name} range field shows the texts and the caret that its surroundings hold`, () => {
    const asked = [], range = { start: early, end: late }
    const controller = create(construct, { defaultValue: range, startInputState: typed(texts[0]), onStartInputStateChange: next => { asked.push(next.snapshot.text) } })
    typeInto(controller, 'start', texts[1]); typeInto(controller, 'end', texts[1])
    assert.deepEqual(asked, [texts[1]])
    assert.equal(textOf(stateOf(controller).start), texts[0]); assert.equal(textOf(stateOf(controller).end), texts[1])
    const own = create(construct, { defaultValue: range })
    own.handleEvent({ type: 'focus', endpoint: 'end' })
    value(own.syncControlledValues({ selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 2 } }))
    assert.deepEqual(selectionOf(stateOf(own).end), [1, 2])
    assert.deepEqual(selectionOf(stateOf(own).start), [texts[0].length, texts[0].length], 'the caret is in one text only')
  })

  test(`clearing a ${name} range from outside takes a lone end along`, () => {
    const controller = create(construct, { value: null })
    controller.handleEvent(set('start', early))
    value(controller.configure({}, { value: null, startValue: null, endValue: null }))
    assert.equal(stateOf(controller).start.value, null); assert.equal(textOf(stateOf(controller).start), '')
    const own = create(construct, { defaultStartValue: early })
    assert.deepEqual(stateOf(own).start.value, early)
    value(own.configure({}, { value: null }))
    assert.deepEqual(stateOf(own).start.value, early)
  })

  test(`a ${name} range field gives up its drafts, and leaves the key to its surroundings without one`, () => {
    const controller = create(construct, { defaultValue: { start: early, end: late } })
    assert.equal(controller.press('cancel'), false)
    assert.equal(controller.press({ type: 'field', endpoint: 'start', event: 'cancel' }), false)
    typeInto(controller, 'end', texts[1].slice(0, -1))
    assert.equal(controller.press({ type: 'field', endpoint: 'start', event: 'cancel' }), false)
    assert.equal(controller.press('cancel'), true)
    assert.equal(textOf(stateOf(controller).end), texts[2])
  })

  test(`both texts of a ${name} range are taken together`, () => {
    const told = [], controller = create(construct, { defaultValue: { start: early, end: early }, onValueChange: next => { told.push(next) } })
    typeInto(controller, 'start', texts[1]); typeInto(controller, 'end', texts[2])
    assert.deepEqual(value(controller.fields.start.readDraft()), middle)
    assert.equal(controller.handleEvent('commit'), true)
    assert.deepEqual(told, [{ start: middle, end: late }])
    assert.equal(controller.fields.start.readDraft(), null); assert.equal(controller.fields.end.readDraft(), null)
  })

  test(`a ${name} range field lets a person look at it while it cannot be edited`, () => {
    const effects = [], controller = create(construct, { value: { start: early, end: late }, readOnly: true }, { publishEffect: effect => { effects.push(effect) } })
    assert.equal(controller.handleEvent({ type: 'focus', endpoint: 'end' }), true)
    assert.equal(stateOf(controller).active, 'end'); assert.deepEqual(effects, [{ type: 'focus-endpoint', endpoint: 'end' }])
    assert.equal(controller.handleEvent(set('end', middle)), false)
  })
}

test('both ends of a range take a new format at once, or none does', () => {
  const range = { start: at(14, 23), end: at(15, 1) }
  const first = createDateTimeFieldFormat({ date: dayFirst, time: minutes })
  const next = createDateTimeFieldFormat({ date: createDateFieldFormat({ order: ['year', 'month', 'day'] }), time: createTimeFieldFormat({ precision: 'second' }), order: ['time', 'date'] })
  const controller = create(createDateTimeRangeFieldController, { value: range, format: first })
  controller.handleEvent({ type: 'focus', endpoint: 'end' })
  typeInto(controller, 'end', '16/')
  value(controller.configure({ format: next }, { value: range }))
  const { start, end, active, value: held } = stateOf(controller)
  assert.equal(textOf(start), '23:00:00 2026-10-14'); assert.equal(textOf(end), '16/'); assert.equal(active, 'end'); assert.deepEqual(held, range)
  const precise = create(createTimeRangeFieldController, { defaultValue: { start: time(9, 30), end: time(17, 45, 1) }, format: createTimeFieldFormat({ precision: 'second' }) })
  const before = precise.getSnapshot()
  assert.equal(code(precise.configure({ format: minutes })), 'time-field-format-precision-loss')
  assert.equal(precise.getSnapshot(), before)
})

test('new bounds leave a held range alone and count for the next change', () => {
  const controller = create(createDateRangeFieldController, { defaultValue: { start: date(10), end: date(20) } })
  value(controller.configure({ policies: { max: date(15) } }))
  assert.deepEqual(stateOf(controller).value, { start: date(10), end: date(20) })
  assert.equal(controller.handleEvent(set('end', date(18))), false); assert.equal(controller.handleEvent(set('end', date(12))), true)
})
