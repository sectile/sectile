import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyTimerEvent,
  canApplyTimerAction,
  createTimerController,
  createTimerState,
  getTimerParts,
  getTimerProgress,
  tryCreateTimerState,
} from '../../.verification-dist/timer.js'
import { unwrap } from '../support.mjs'

const ACTIONS = ['start', 'pause', 'resume', 'reset', 'restart', 'toggle']
const tick = (elapsedMs) => ({ type: 'tick', elapsedMs })
const apply = (state, event, policies) => unwrap(applyTimerEvent(state, event, policies))

test('timer counts up to a target and emits completion once', () => {
  const policies = { startMs: 1_000, targetMs: 3_000 }
  const state = apply(createTimerState(policies), 'start', policies).state
  const update = apply(state, tick(5_000), policies)
  assert.deepEqual(update.state, { valueMs: 3_000, running: false, completed: true })
  assert.deepEqual(update.commands, [{ type: 'timer-completed', valueMs: 3_000 }])
  assert.ok(Object.isFrozen(update.commands[0]))
  assert.deepEqual(apply(update.state, tick(5_000), policies), { state: update.state, commands: [] })
})

test('countdown pauses, resumes, resets, and restarts deterministically', () => {
  const policies = { countdown: true, startMs: 90_000 }
  let state = createTimerState(policies, 90_000, true)
  state = apply(state, tick(30_250), policies).state
  assert.deepEqual(getTimerParts(state.valueMs).value, { days: 0, hours: 0, minutes: 0, seconds: 59, milliseconds: 750 })
  state = apply(state, 'pause', policies).state
  assert.equal(apply(state, tick(20_000), policies).state.valueMs, 59_750)
  assert.deepEqual(apply(state, 'reset', policies).state, { valueMs: 90_000, running: false, completed: false })
  assert.deepEqual(apply(state, 'restart', policies).state, { valueMs: 90_000, running: true, completed: false })
})

test('an action or a time that changes nothing keeps the state, and a button for such an action has no use', () => {
  const policies = { targetMs: 100 }
  for (const state of [createTimerState(policies), createTimerState(policies, 50), createTimerState(policies, 50, true), createTimerState(policies, 100)]) {
    for (const event of [...ACTIONS, tick(0), tick(10)]) {
      const next = apply(state, event, policies).state
      const same = next.valueMs === state.valueMs && next.running === state.running && next.completed === state.completed
      assert.equal(next === state, same, JSON.stringify([state, event]))
      if (typeof event === 'string' && !canApplyTimerAction(state, event)) assert.equal(next, state)
      if (typeof event === 'string' && !event.startsWith('re')) assert.equal(canApplyTimerAction(state, event), !same)
    }
  }
})

test('whether a timer is done follows from the policies of the event', () => {
  const done = createTimerState({ targetMs: 3000 }, 3000)
  for (const event of ['start', 'resume', 'toggle']) {
    assert.deepEqual(apply(done, event, { targetMs: 5000 }).state, { valueMs: 3000, running: true, completed: false }, 'a farther end lets it go on')
    assert.deepEqual(apply(createTimerState({}, 3000), event, { targetMs: 3000 }).state, { valueMs: 3000, running: false, completed: true })
  }
  assert.equal(applyTimerEvent(done, 'start', { targetMs: 1000 }).error.code, 'timer-value-after-target')
  assert.deepEqual(apply(done, 'reset', { targetMs: 1000 }).state, { valueMs: 0, running: false, completed: false }, 'a new start needs no old value')
  assert.deepEqual(apply(done, 'restart', { startMs: 7, targetMs: 7 }).state, { valueMs: 7, running: false, completed: true })
})

test('timer rejects invalid values, policies and events', () => {
  for (const [policies, code] of [
    [{ startMs: -1 }, 'timer-start-invalid'], [{ startMs: NaN }, 'timer-start-invalid'], [{ targetMs: Infinity }, 'timer-target-invalid'],
    [{ countdown: true, startMs: 1000, targetMs: null }, 'timer-target-invalid'],
    [{ countdown: true, startMs: 1_000, targetMs: 2_000 }, 'timer-countdown-order-invalid'], [{ startMs: 2000, targetMs: 1000 }, 'timer-countup-order-invalid'],
  ]) {
    assert.equal(tryCreateTimerState(policies).error.code, code)
    assert.equal(getTimerProgress({ valueMs: 0, running: false, completed: false }, policies).error.code, code)
    assert.deepEqual([applyTimerEvent(createTimerState(), 'reset', policies).error.class, createTimerController(policies).error.code], ['transition-rejection', code])
  }
  assert.equal(tryCreateTimerState({ countdown: true, startMs: 1000, targetMs: 100 }, 99).error.code, 'timer-value-before-target')
  assert.equal(tryCreateTimerState({}, 0, 'yes').error.code, 'timer-running-invalid')
  const state = createTimerState({}, 10, true)
  for (const [event, code] of [
    [tick(-1), 'timer-elapsed-invalid'], [tick(NaN), 'timer-elapsed-invalid'], ['stop', 'invalid-timer-event'], [{ type: 'pause' }, 'invalid-timer-event'],
  ]) assert.deepEqual([applyTimerEvent(state, event).error.class, applyTimerEvent(state, event).error.code], ['transition-rejection', code])
})

test('a timer tells how much of its way is done, and its time in parts', () => {
  const down = { countdown: true, startMs: 1000, targetMs: 200 }, up = { startMs: 200, targetMs: 1000 }
  for (const [part, done] of [[0, 0], [0.25, 25], [0.5, 50], [1, 100]]) {
    assert.equal(getTimerProgress(createTimerState(down, 1000 - 800 * part), down).value, done)
    assert.equal(getTimerProgress(createTimerState(up, 200 + 800 * part), up).value, done)
  }
  assert.equal(getTimerProgress(createTimerState({}, 500)).value, null)
  assert.equal(getTimerProgress(createTimerState({ targetMs: 0 }), { targetMs: 0 }).value, 100)
  assert.deepEqual(getTimerParts(2 * 86_400_000 + 25 * 3_600_000 + 61 * 60_000 + 61_007.9).value, { days: 3, hours: 2, minutes: 2, seconds: 1, milliseconds: 7 })
})

test('a timer tells of the time, then of a stop and then of its end, which may start it again', () => {
  const trace = []
  const timer = unwrap(createTimerController({
    targetMs: 100, onTick: (value, { milliseconds }) => trace.push(`tick ${value}=${milliseconds}`),
    onRunningChange: (running, cause) => trace.push(`${running ? 'runs' : 'stops'} by ${cause}`),
    onComplete: (value) => { trace.push(`complete ${value}`); if (trace.length < 10) unwrap(timer.handleEvent('restart')) },
  }))
  const send = (event) => { unwrap(timer.handleEvent(event)); return trace.splice(0) }
  assert.deepEqual([send('start'), send('start'), send(tick(40)), send(tick(0))], [['runs by start'], [], ['tick 40=40'], []])
  assert.deepEqual([timer.getProgress(), timer.getParts().milliseconds], [40, 40])
  assert.deepEqual(send(tick(500)), ['tick 100=100', 'stops by complete', 'complete 100', 'runs by restart'])
  assert.deepEqual(timer.getSnapshot().state, { valueMs: 0, running: true, completed: false })
  assert.deepEqual([send('pause'), send(tick(10)), send('toggle'), send('reset')], [['stops by pause'], [], ['runs by toggle'], ['stops by reset']])
})
