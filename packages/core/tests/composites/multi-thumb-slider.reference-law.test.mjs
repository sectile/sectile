/* Composite evidence: order and gap of the thumbs, which thumb a press takes, the step of the owner */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createRange } from '../../.verification-dist/structures/range.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import {
  applyMultiThumbSliderEvent,
  createMultiThumbSliderController,
  createMultiThumbSliderState,
  getMultiThumbSliderThumbBounds,
  tryCreateMultiThumbSliderState,
} from '../../.verification-dist/multi-thumb-slider.js'
import {
  applyReferenceMultiThumbSliderEvent,
  createReferenceMultiThumbSliderState,
} from '../../.verification-dist/internal/reference/composites/multi-thumb-slider.reference.js'
import { unwrap } from '../support.mjs'

const observe = (result) => result.ok
  ? { ok: true, state: result.value.state, commands: result.value.commands }
  : { ok: false, class: result.error?.class ?? result.errorClass, code: result.error?.code ?? result.errorCode }
/** Every way to put thumbs on the ticks from 0 to `count`. */
const placements = (thumbs, count) => thumbs === 0
  ? [[]]
  : placements(thumbs - 1, count).flatMap((before) => Array.from({ length: count + 1 }, (_, tick) => [...before, tick]))

test('multi-thumb constraints match an independent vector reference for none to three thumbs', () => {
  let transitions = 0
  const range = createRange({ origin: '-1', step: '0.5', count: 4 })
  for (const size of [0, 1, 2, 3]) {
    const names = ['a', 'b', 'c'].slice(0, size), thumbs = createSequence(names)
    for (const policies of [{}, { minGap: 1 }, { minGap: 2 }, { allowCross: true }, { minGap: 2, allowCross: true }]) {
      for (const ticks of placements(size, range.count)) {
        const values = ticks.map((tick) => range.valueAt(tick))
        const allowed = policies.allowCross === true
          || ticks.every((tick, index) => index === 0 || tick - ticks[index - 1] >= (policies.minGap ?? 0))
        for (const current of [null, ...names]) {
          const created = tryCreateMultiThumbSliderState(thumbs, range, values, current, policies)
          assert.equal(created.ok, allowed)
          if (!created.ok) { assert.equal(created.error.code, 'thumb-order-violation'); continue }
          const events = [
            'next-thumb', 'previous-thumb', 'increment', 'decrement', 'home', 'end', 'unknown',
            ...['a', 'c'].flatMap((id) => [{ type: 'focus', id }, ...[-1, 0, 2, 4, 5, 1.5, Infinity].map((tick) => ({ type: 'set-tick', id, tick }))]),
          ]
          for (const event of events) {
            const actual = applyMultiThumbSliderEvent(thumbs, range, created.value, event, policies)
            const expected = applyReferenceMultiThumbSliderEvent(
              thumbs, range, createReferenceMultiThumbSliderState(current, values), event, policies,
            )
            assert.deepEqual(observe(actual), observe(expected), JSON.stringify([ticks, current, event, policies]))
            if (actual.ok) {
              const { state } = actual.value
              assert.equal(state === created.value, state.cursor.current === current && state.values.join() === values.join())
            }
            transitions += 1
          }
        }
      }
    }
  }
  assert.ok(transitions > 10_000)
})

test('multi-thumb refuses events and thumbs that it does not know', () => {
  const thumbs = createSequence(['low', 'high']), range = createRange({ origin: '0', step: '1', count: 10 })
  const state = createMultiThumbSliderState(thumbs, range, ['2', '8'], 'low')
  for (const event of ['page-up', null, undefined, 4, {}, { type: 'move', id: 'low' }, { type: 'set-tick', id: 'low' }]) {
    const { error } = applyMultiThumbSliderEvent(thumbs, range, state, event)
    assert.deepEqual([error.class, error.code], ['transition-rejection', 'invalid-multi-thumb-slider-event'])
  }
  for (const [values, current, policies, code] of [
    [['2'], null, {}, 'thumb-value-count-mismatch'], [['2', 'x'], null, {}, 'slider-value-off-range'], [['2', '11'], null, {}, 'slider-value-off-range'],
    [['8', '2'], null, {}, 'thumb-order-violation'], [['2', '3'], null, { minGap: 2 }, 'thumb-order-violation'],
    [['2', '8'], 'mid', {}, 'multi-thumb-cursor-outside-domain'], [['2', '8'], null, { minGap: -1 }, 'invalid-thumb-gap'],
  ]) {
    assert.equal(tryCreateMultiThumbSliderState(thumbs, range, values, current, policies).error.code, code)
    const { error } = applyMultiThumbSliderEvent(thumbs, range, { cursor: { current }, values }, 'increment', policies)
    assert.deepEqual([error.class, error.code], ['transition-rejection', code])
  }
})

test('multi-thumb bounds expose exact neighbor constraints, crossing policy and invalid local input', () => {
  const thumbs = createSequence(['low', 'high']), range = createRange({ origin: '0', step: '1', count: 10 })
  const bounds = (values, id, policies) => getMultiThumbSliderThumbBounds(thumbs, range, { cursor: { current: null }, values }, id, policies)
  assert.deepEqual(unwrap(bounds(['2', '8'], 'low', { minGap: 2 })), { index: 0, tick: 2, lowerTick: 0, upperTick: 6 })
  assert.deepEqual(unwrap(bounds(['2', '8'], 'high', { minGap: 2 })), { index: 1, tick: 8, lowerTick: 4, upperTick: 10 })
  assert.deepEqual(unwrap(bounds(['8', '2'], 'low', { allowCross: true })), { index: 0, tick: 8, lowerTick: 0, upperTick: 10 })
  for (const [values, id, policies, code] of [
    [['2', '8'], 'missing', {}, 'multi-thumb-target-unavailable'], [['2'], 'low', {}, 'thumb-value-count-mismatch'],
    [['2', 'x'], 'low', {}, 'slider-value-off-range'], [['8', '2'], 'low', {}, 'thumb-order-violation'],
    [['8', '2'], 'high', {}, 'thumb-order-violation'], [['2', '8'], 'low', { minGap: -1 }, 'invalid-thumb-gap'],
  ]) assert.equal(bounds(values, id, policies).error.code, code)
})

test('multi-thumb bound query observes only adjacent values independently of domain cardinality', () => {
  const reads = []
  for (const size of [5, 10_000]) {
    const thumbs = createSequence(Array.from({ length: size }, (_, index) => 'thumb-' + index))
    const range = createRange({ origin: '0', step: '1', count: size })
    const state = createMultiThumbSliderState(thumbs, range, Array.from({ length: size }, (_, index) => String(index)))
    let count = 0; const queried = Math.floor(size / 2), touched = new Set()
    // Observe the real immutable array without replacing its values or behavior.
    const values = new Proxy(state.values, { get(target, property, receiver) {
      if (typeof property === 'string' && /^\d+$/u.test(property)) { count++; touched.add(Number(property)) }
      return Reflect.get(target, property, receiver)
    } })
    const bounds = unwrap(getMultiThumbSliderThumbBounds(thumbs, range, { ...state, values }, 'thumb-' + queried))
    assert.deepEqual([bounds.tick, bounds.lowerTick, bounds.upperTick], [queried, queried - 1, queried + 1])
    assert.deepEqual([...touched].sort((a, b) => a - b), [queried - 1, queried, queried + 1]); reads.push(count)
  }
  assert.equal(reads[0], reads[1])
})

const KEYS = ['next-thumb', 'previous-thumb', 'increment', 'decrement', 'home', 'end']
const host = {
  toEvent: (key) => (KEYS.includes(key) ? key : null),
  toEffect: ({ id }) => id,
  unsupported: () => ({ class: 'transition-rejection', code: 'no-key', message: '' }),
}
const bounds = { min: '0', max: '100', step: '1' }
const create = (options) => createMultiThumbSliderController({ thumbs: ['low', 'high'], ...bounds, ...options }, host)
const valuesOf = (controller) => controller.getSnapshot().state.values.join(' ')

test('thumbs without values start as low as their gap lets them', () => {
  assert.equal(valuesOf(unwrap(create({}))), '0 0')
  assert.equal(valuesOf(unwrap(create({ policies: { minGap: 10 } }))), '0 10')
  assert.equal(valuesOf(unwrap(create({ thumbs: ['a', 'b', 'c'], min: '-5', max: '0', policies: { minGap: 2 } }))), '-5 -3 -1')
  assert.equal(valuesOf(unwrap(create({ policies: { minGap: 10, allowCross: true } }))), '0 0')
  assert.equal(create({ policies: { minGap: 101 } }).error.code, 'invalid-thumb-gap')
  assert.equal(create({ policies: { minGap: 0.5 } }).error.code, 'invalid-thumb-gap')
  assert.equal(unwrap(create({ policies: { minGap: 101, allowCross: true } })).getSnapshot().state.cursor.current, 'low')
  assert.equal(unwrap(create({ thumbs: [] })).getSnapshot().state.cursor.current, null)
  assert.equal(unwrap(create({ defaultHighlightedValue: null })).getSnapshot().state.cursor.current, null)
  assert.equal(create({ defaultHighlightedValue: 'mid' }).error.code, 'multi-thumb-cursor-outside-domain')
})

test('the values of the owner are put on the range, in order and apart', () => {
  for (const [defaultValues, policies, expected] of [
    [['20.4', '79.5'], {}, '20 80'], [['-5', '200'], {}, '0 100'], [['60', '40'], {}, '60 60'], [['60', '40'], { allowCross: true }, '60 40'],
    [['50', '55'], { minGap: 10 }, '50 60'], [['95', '99'], { minGap: 10 }, '90 100'], [['100', '0'], { minGap: 100 }, '0 100'],
  ]) assert.equal(valuesOf(unwrap(create({ defaultValues, policies }))), expected)
  assert.equal(create({ defaultValues: ['1'] }).error.code, 'thumb-value-count-mismatch')
  assert.equal(create({ defaultValues: ['1', 'x'] }).error.code, 'invalid-decimal')

  const heard = [], controller = unwrap(create({ values: ['20', '80'], onValuesChange: (values) => heard.push(values.join(' ')) }))
  assert.ok(controller.handleEvent({ type: 'set-tick', id: 'high', tick: 10 }).ok)
  assert.deepEqual([heard.splice(0), valuesOf(controller), controller.getSnapshot().state.cursor.current], [['20 20'], '20 80', 'high'])
  unwrap(controller.syncControlledValues({ values: ['20', '20.0'] }))
  assert.deepEqual([heard, valuesOf(controller)], [[], '20 20'])
  unwrap(controller.configure({ thumbs: ['low', 'high'], ...bounds, policies: { minGap: 5 } }, { values: ['20', '20'] }))
  assert.deepEqual([heard, valuesOf(controller)], [['20 25'], '20 25'])
})

test('a thumb keeps its value and its place in use when others come or go', () => {
  const heard = [], controller = unwrap(create({ defaultValues: ['20', '80'], defaultHighlightedValue: 'high', onValuesChange: () => heard.push(1) }))
  unwrap(controller.configure({ thumbs: ['low', 'mid', 'high'], ...bounds }))
  assert.deepEqual([valuesOf(controller), controller.getSnapshot().state.cursor.current], ['20 20 80', 'high'])
  unwrap(controller.configure({ thumbs: ['low', 'mid'], ...bounds, step: '50' }))
  assert.deepEqual([valuesOf(controller), controller.getSnapshot().state.cursor.current], ['0 0', 'low'])
  assert.deepEqual([controller.domain.ids, controller.range.step, heard], [['low', 'mid'], '50', []])
  assert.equal(controller.configure({ thumbs: ['low', 'low'], ...bounds }).ok, false)
  assert.deepEqual(controller.domain.ids, ['low', 'mid'])
  assert.deepEqual([controller.getThumbBounds('mid').tick, controller.getThumbBounds('high')], [0, null])
})

test('a press takes the thumb that can follow the pointer', () => {
  let stacks = 0
  for (const size of [1, 2, 3]) {
    const names = ['a', 'b', 'c'].slice(0, size), range = { min: '0', max: '4', step: '1' }
    for (const allowCross of [false, true]) {
      for (const ticks of placements(size, 4)) {
        if (!allowCross && ticks.some((tick, index) => index > 0 && tick < ticks[index - 1])) continue
        for (const current of names) {
          const start = () => unwrap(create({
            thumbs: names, ...range, defaultValues: ticks.map(String), defaultHighlightedValue: current, policies: { allowCross },
          }))
          const controller = start()
          for (let tick = 0; tick <= 4; tick += 1) {
            const least = Math.min(...ticks.map((at) => Math.abs(at - tick)))
            for (let toward = 0; toward <= 4; toward += 1) {
              const id = controller.getPressedThumb(tick, toward)
              if (id === null) {
                // Only while the pointer stands on a stack that is nearest to the press.
                assert.ok(!allowCross && Math.abs(toward - tick) === least && ticks.filter((at) => at === toward).length > 1)
                stacks += 1
                continue
              }
              const from = ticks[names.indexOf(id)]
              assert.equal(Math.abs(from - tick), least)
              if (Math.abs(ticks[names.indexOf(current)] - tick) === least) assert.equal(from, ticks[names.indexOf(current)])
              if (toward === from) continue
              // The thumb moves with the pointer, at least one tick.
              const moving = start()
              unwrap(moving.handleEvent({ type: 'set-tick', id, tick: toward }))
              const to = Number(moving.getSnapshot().state.values[names.indexOf(id)])
              if (tick === from) assert.equal(Math.sign(to - from), Math.sign(toward - from), JSON.stringify([ticks, current, tick, toward]))
            }
          }
        }
      }
    }
  }
  assert.ok(stacks > 0)
  assert.equal(unwrap(create({ thumbs: [] })).getPressedThumb(3), null)
})

test('a read-only slider still lets a person go from thumb to thumb', () => {
  const effects = [], publishing = { ...host, publishEffect: (id) => effects.push(id) }
  const make = (flags) => unwrap(createMultiThumbSliderController({ thumbs: ['low', 'high'], ...bounds, ...flags }, publishing))
  const readOnly = make({ readOnly: true })
  assert.ok(readOnly.handleKeyboardInput('next-thumb').ok)
  assert.deepEqual([effects.splice(0), readOnly.getSnapshot().state.cursor.current], [['high'], 'high'])
  assert.equal(readOnly.handleKeyboardInput('increment').error.code, 'interaction-read-only')
  assert.equal(make({ disabled: true }).handleKeyboardInput('next-thumb').error.code, 'interaction-disabled')
  assert.deepEqual(effects, [])
})
