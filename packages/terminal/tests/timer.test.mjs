import assert from 'node:assert/strict'
import test from 'node:test'
import { createTimer } from '../.verification-dist/timer.js'

test('terminal timer exposes deterministic ticking and conventional controls', () => {
  let completed = 0
  const timer = createTimer({ countdown: true, startMs: 3_000, autoStart: true, onComplete: () => { completed += 1 } })
  timer.tick(1_250)
  assert.equal(timer.getSnapshot().state.valueMs, 1_750)
  assert.equal(timer.getParts().seconds, 1)
  timer.handleKeyboardInput({ key: 'space' })
  timer.tick(1_000)
  assert.equal(timer.getSnapshot().state.valueMs, 1_750)
  timer.handleKeyboardInput({ key: 'space' })
  timer.tick(2_000)
  assert.equal(timer.getSnapshot().state.completed, true)
  assert.equal(completed, 1)
  timer.handleKeyboardInput({ key: 'r' })
  assert.equal(timer.getSnapshot().state.running, true)
  assert.equal(timer.handleKeyboardInput({ key: 'r', ctrlKey: true }), false, 'a chord belongs to the terminal')
})

test('terminal timer tells of the time, of whether it runs and of its end in this order', () => {
  const trace = []
  const timer = createTimer({
    countdown: true, startMs: 1_000,
    onTick: (valueMs) => trace.push(`tick ${valueMs}`),
    onRunningChange: (running, cause) => trace.push(`${running} by ${cause}`),
    onComplete: (valueMs) => trace.push(`complete ${valueMs}`),
    onUpdate: () => trace.push('update'),
  })
  assert.equal(timer.start(), true)
  assert.equal(timer.tick(2_000), true)
  assert.deepEqual(trace.splice(0), ['true by start', 'update', 'tick 0', 'false by complete', 'complete 0', 'update'])
  assert.equal(timer.tick(1), true)
  assert.deepEqual(trace, ['update'], 'a timer at its end counts no more')
})

test('a terminal timer that its end starts again is running when it is told', () => {
  const running = []
  const timer = createTimer({
    countdown: true, startMs: 10, autoStart: true,
    onComplete: () => { timer.restart() },
    onRunningChange: (now) => running.push([now, timer.getSnapshot().state.running]),
    onUpdate: () => running.push('update'),
  })
  timer.tick(10)
  assert.deepEqual(running, [[false, false], [true, true], 'update'])
  assert.equal(timer.getSnapshot().state.valueMs, 10)
})
