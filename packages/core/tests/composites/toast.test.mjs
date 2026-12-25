import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyToastEvent,
  createToastController,
  createToastState,
  getToastInputs,
  isToastCountdownPaused,
  isToastCountdownRunning,
  synchronizeToastState,
  tryCreateToastState,
} from '../../.verification-dist/toast.js'
import { unwrap } from '../support.mjs'

const apply = (state, event, policies) => unwrap(applyToastEvent(state, event, policies))
const step = (state, event, policies) => apply(state, event, policies).state
const lefts = (state) => state.items.map(({ remainingMs }) => remainingMs)
const ids = (state) => state.items.map(({ id }) => id)

const host = {
  toEvent: (input) => input === '?' ? null : input,
  toEffect: (command) => command,
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.` }),
}
const make = (options) => unwrap(createToastController(options, host))

/** The rules of toasts written down once more, without any structure of the control. */
function createModel({ maxVisible = Infinity, persistentOverflow = 'oldest', defaultDurationMs = 5000 } = {}) {
  let toasts = [], stopped = false
  const waits = new Set(), told = []
  const limit = () => {
    const overflow = []
    while (toasts.length > maxVisible) {
      const newest = toasts.at(-1)
      const timed = toasts.slice(0, -1).find(({ duration }) => duration !== null)
      const leaving = timed ?? (persistentOverflow === 'newest' ? newest : toasts[0])
      toasts = toasts.filter((toast) => toast !== leaving)
      overflow.push(leaving)
    }
    for (const { id } of overflow) told.push(`dismiss ${id} overflow`)
  }
  const send = (event) => {
    if (event === 'pause' || event === 'resume') { stopped = event === 'pause'; return }
    if (event === 'dismiss-all') { for (const { id } of toasts) told.push(`dismiss ${id} manual`); toasts = []; return }
    if (event.type === 'pause-for') { waits.add(event.reason); return }
    if (event.type === 'resume-for') { waits.delete(event.reason); return }
    if (event.type === 'push') {
      const { id, title, description = null, kind = 'info', durationMs = defaultDurationMs } = event.toast
      const toast = { id, title, description, kind, duration: durationMs, left: durationMs }
      toasts = [...toasts, toast]
      limit()
      if (toasts.includes(toast)) told.push(`announce ${id} ${title}`)
      return
    }
    if (event.type === 'dismiss') { toasts = toasts.filter(({ id }) => id !== event.id); told.push(`dismiss ${event.id} manual`); return }
    if (event.type === 'update') {
      const toast = toasts.find(({ id }) => id === event.id), before = { ...toast }
      for (const name of ['title', 'description', 'kind']) if (event.toast[name] !== undefined) toast[name] = event.toast[name]
      if (event.toast.durationMs !== undefined) toast.duration = event.toast.durationMs
      const said = toast.title !== before.title || toast.description !== before.description
      if (said || toast.kind !== before.kind || event.toast.durationMs !== undefined) toast.left = toast.duration
      if (said) told.push(`announce ${toast.id} ${toast.title}`)
      return
    }
    if (stopped || waits.size > 0) return
    for (const toast of toasts) if (toast.left !== null) toast.left = Math.max(0, toast.left - event.elapsedMs)
    for (const { id, left } of toasts) if (left === 0) told.push(`dismiss ${id} timeout`)
    toasts = toasts.filter(({ left }) => left !== 0)
  }
  return {
    send, has: (id) => toasts.some((toast) => toast.id === id), told: () => told.splice(0),
    view: () => ({
      paused: stopped || waits.size > 0,
      items: toasts.map(({ id, title, description, kind, duration, left }) => [id, title, description, kind, duration, left]),
    }),
  }
}

function randomEvent(random, model) {
  const pick = (values) => values[Math.floor(random() * values.length)]
  const duration = () => pick([undefined, undefined, null, 100, 200]), id = pick(['a', 'b', 'c', 'd', 'e'])
  const fields = () => Object.fromEntries(Object.entries({
    title: pick([undefined, 'One', 'Two']), description: pick([undefined, null, 'More']), kind: pick([undefined, 'info', 'error']), durationMs: duration(),
  }).filter(([, value]) => value !== undefined))
  const roll = random()
  if (roll < 0.4) return { type: 'tick', elapsedMs: pick([0, 10, 60, 100, 170]) }
  if (roll < 0.65) return model.has(id) ? { type: 'update', id, toast: fields() } : { type: 'push', toast: { title: 'One', ...fields(), id } }
  if (roll < 0.75) return model.has(id) ? { type: 'dismiss', id } : { type: 'push', toast: { id, title: 'Two' } }
  if (roll < 0.77) return 'dismiss-all'
  if (roll < 0.85) return pick(['pause', 'resume', 'resume'])
  return { type: pick(['pause-for', 'resume-for', 'resume-for']), reason: pick(['focus', 'hover', 'visibility']) }
}

function createRandom(seed) {
  let value = seed
  return () => { value = (value * 1_664_525 + 1_013_904_223) % 4_294_967_296; return value / 4_294_967_296 }
}

test('toasts follow the reference model, whoever holds the list and whenever its owner answers', () => {
  for (const maxVisible of [undefined, 1, 2, 3]) for (const persistentOverflow of ['oldest', 'newest']) for (const answers of ['nobody', 'at once', 'later']) {
    for (let seed = 1; seed <= 25; seed += 1) {
      const policies = { defaultDurationMs: 150, persistentOverflow, ...(maxVisible === undefined ? {} : { maxVisible }) }
      const random = createRandom(seed), model = createModel(policies), told = []
      const owned = answers !== 'nobody', later = []
      const controller = make({
        ...policies, ...(owned ? { items: [] } : {}),
        onItemsChange: (items) => {
          if (answers === 'at once') unwrap(controller.syncControlledValues({ items: getToastInputs(items) }))
          if (answers === 'later') later.push(items)
        },
        onAnnounce: ({ id, title }) => { told.push(`announce ${id} ${title}`) },
        onDismiss: (id, reason) => { told.push(`dismiss ${id} ${reason}`) },
      })
      for (let count = 0; count < 60; count += 1) {
        const event = randomEvent(random, model), at = `${maxVisible} ${persistentOverflow} ${answers} ${seed}/${count} ${JSON.stringify(event)}`
        model.send(event)
        unwrap(controller.handleEvent(event))
        for (const items of later.splice(0)) unwrap(controller.syncControlledValues({ items }))
        const { state } = controller.getSnapshot()
        assert.deepEqual({
          paused: isToastCountdownPaused(state),
          items: state.items.map((item) => [item.id, item.title, item.description, item.kind, item.durationMs, item.remainingMs]),
        }, model.view(), at)
        assert.deepEqual(told.splice(0), model.told(), at)
        assert.equal(isToastCountdownRunning(state), !model.view().paused && state.items.some(({ remainingMs }) => remainingMs !== null))
        assert.deepEqual(unwrap(synchronizeToastState(state, undefined, policies)), { state, commands: [] })
      }
    }
  }
})

test('an update gives a toast its whole time again when it says something new or names a duration', () => {
  const toast = { id: 'a', title: 'Saving', description: 'One file', kind: 'info', durationMs: 5000 }
  const running = step(createToastState({ items: [toast] }), { type: 'tick', elapsedMs: 4900 })
  const cases = [
    [{ title: 'Saved' }, 5000], [{ description: 'Two files' }, 5000], [{ description: null }, 5000], [{ kind: 'success' }, 5000],
    [{ durationMs: 5000 }, 5000], [{ durationMs: 3000 }, 3000], [{ durationMs: null }, null],
    [{}, 100], [{ title: ' Saving ', description: 'One file' }, 100],
  ]
  for (const [changes, left] of cases) for (const stopped of [false, true]) {
    const start = stopped ? step(running, 'pause') : running
    const next = step(start, { type: 'update', id: 'a', toast: changes })
    assert.deepEqual(lefts(next), [left], JSON.stringify(changes))
    assert.equal(next.paused, stopped, 'a pause goes on')
    // An owner gives the whole list, so a duration that it names again changes nothing in it.
    const listed = unwrap(synchronizeToastState(start, [{ ...toast, ...changes }])).state
    if (!('durationMs' in changes)) assert.deepEqual(lefts(listed), [left], JSON.stringify(changes))
    if (left === 100) assert.ok(next === start && listed === start, 'nothing new makes no new state')
  }
  const loading = createToastState({ items: [{ id: 'job', title: 'Uploading', durationMs: null }] })
  const failed = step(loading, { type: 'update', id: 'job', toast: { title: 'Failed', kind: 'error' } })
  assert.deepEqual(lefts(failed), [null], 'a toast that stays goes on staying until a duration is named')
  assert.deepEqual(ids(step(step(failed, { type: 'update', id: 'job', toast: { durationMs: 50 } }), { type: 'tick', elapsedMs: 50 })), [])
})

test('other toasts keep their time when one changes, comes, goes or moves', () => {
  const items = ['a', 'b', 'c'].map((id) => ({ id, title: id, durationMs: 1000 }))
  const state = step(createToastState({ items }), { type: 'tick', elapsedMs: 400 })
  const [a, b, c] = items
  const cases = [
    [[a, { ...b, title: 'Changed' }, c], [600, 1000, 600]], [[c, a, b], [600, 600, 600]], [[a, c], [600, 600]],
    [[a, b, c, { id: 'd', title: 'New' }], [600, 600, 600, 5000]], [[], []],
  ]
  for (const [list, expected] of cases) assert.deepEqual(lefts(unwrap(synchronizeToastState(state, list)).state), expected)
  assert.deepEqual(lefts(unwrap(synchronizeToastState(state, undefined, { defaultDurationMs: 1 })).state), [600, 600, 600])
})

test('an owner that refuses keeps its list, and the time and the pause go on', () => {
  const proposals = [], told = []
  const items = [{ id: 'a', title: 'A', durationMs: 1000 }, { id: 'b', title: 'B', durationMs: null }]
  const controller = make({
    items, onItemsChange: (next) => { proposals.push(getToastInputs(next)) },
    onAnnounce: ({ id }) => { told.push(`announce ${id}`) }, onDismiss: (id, reason) => { told.push(`dismiss ${id} ${reason}`) },
  })
  const send = (event) => unwrap(controller.handleEvent(event)), state = () => controller.getSnapshot().state
  send({ type: 'tick', elapsedMs: 400 })
  assert.deepEqual([lefts(state()), proposals.length], [[600, null], 0], 'time alone changes no list')
  const before = state()
  send({ type: 'update', id: 'a', toast: { title: 'Changed', durationMs: 2000 } })
  send({ type: 'push', toast: { id: 'c', title: 'C' } })
  send({ type: 'dismiss', id: 'b' })
  assert.equal(state(), before, 'a refused change starts no time again')
  assert.deepEqual(proposals.splice(0).map((list) => list.map(({ id, title }) => `${id} ${title}`)), [
    ['a Changed', 'b B'], ['a A', 'b B', 'c C'], ['a A'],
  ])
  assert.deepEqual(told.splice(0), ['dismiss b manual'], 'a toast that is not there is not announced')
  send({ type: 'update', id: 'a', toast: { durationMs: 1000 } })
  assert.deepEqual([lefts(state()), proposals.length], [[1000, null], 0], 'naming the duration again starts the time without another list')
  send({ type: 'pause-for', reason: 'hover' })
  send({ type: 'tick', elapsedMs: 5000 })
  assert.deepEqual(lefts(state()), [1000, null])
  send({ type: 'resume-for', reason: 'hover' })
  for (let count = 0; count < 3; count += 1) send({ type: 'tick', elapsedMs: 600 })
  assert.deepEqual([lefts(state()), proposals.splice(0).length, told.splice(0)], [[0, null], 1, ['dismiss a timeout']], 'the owner is asked once')
  unwrap(controller.syncControlledValues({ items: [...items, { id: 'c', title: 'C' }] }))
  assert.deepEqual([lefts(state()), told.splice(0)], [[0, null, 5000], ['announce c']])
  unwrap(controller.syncControlledValues({ items: [{ ...items[0], title: 'Again' }] }))
  assert.deepEqual([lefts(state()), told.splice(0)], [[1000], ['announce a']])
})

test('an owner hears of the toasts that have no room, also when it changes the limit', () => {
  const proposals = [], left = []
  const hear = { onItemsChange: (items) => { proposals.push(items.map(({ id }) => id)) }, onDismiss: (id, reason) => { left.push([id, reason]) } }
  const items = ['a', 'b', 'c'].map((id) => ({ id, title: id }))
  const owned = make({ ...hear, items: items.slice(0, 2), maxVisible: 2 })
  unwrap(owned.handleEvent({ type: 'tick', elapsedMs: 4900 }))
  unwrap(owned.syncControlledValues({ items }))
  assert.deepEqual([ids(owned.getSnapshot().state), proposals.splice(0), left.splice(0)], [['b', 'c'], [['b', 'c']], [['a', 'overflow']]])
  unwrap(owned.configure({ maxVisible: 1 }, { items: items.slice(1) }))
  assert.deepEqual([ids(owned.getSnapshot().state), proposals.splice(0), left.splice(0)], [['c'], [['c']], [['b', 'overflow']]])

  const own = make({ ...hear, defaultItems: items, maxVisible: 3 })
  unwrap(own.configure({ maxVisible: 1 }))
  assert.deepEqual([ids(own.getSnapshot().state), left.splice(0)], [['c'], [['a', 'overflow'], ['b', 'overflow']]])
  assert.equal(own.configure({ maxVisible: 0 }).error.code, 'toast-max-visible-invalid')
  unwrap(own.handleEvent({ type: 'push', toast: { id: 'd', title: 'D' } }))
  assert.deepEqual(ids(own.getSnapshot().state), ['d'], 'refused policies change nothing')
})

test('a list of toasts beyond the limit ends where pushing them one by one ends', () => {
  for (const persistentOverflow of [undefined, 'oldest', 'newest']) for (const maxVisible of [1, 2, 3]) {
    const policies = { maxVisible, ...(persistentOverflow && { persistentOverflow }) }
    for (let mask = 0; mask < 64; mask += 1) {
      const items = Array.from({ length: 6 }, (_, index) => ({ id: index, title: 'x', durationMs: (mask >> index) & 1 ? 1000 : null }))
      const pushed = items.reduce((state, toast) => step(state, { type: 'push', toast }, policies), createToastState({}, policies))
      const listed = createToastState({ items }, policies)
      assert.deepEqual(ids(listed), ids(pushed), `${persistentOverflow} ${maxVisible} ${mask}`)
      assert.deepEqual(ids(unwrap(synchronizeToastState(createToastState(), items, policies)).state), ids(pushed))
    }
  }
})

test('toasts wait as long as the application or any reason says so', () => {
  const state = createToastState({ items: [{ id: 'a', title: 'A', durationMs: 100 }], pauseReasons: ['hover', 'hover'] })
  const hovered = step(state, 'pause')
  const left = step(hovered, { type: 'resume-for', reason: 'hover' })
  assert.ok(isToastCountdownPaused(left), 'leaving with the pointer does not end the pause of the application')
  assert.ok(!isToastCountdownPaused(step(left, 'resume')))
  for (const event of ['pause', { type: 'pause-for', reason: 'hover' }, { type: 'resume-for', reason: 'focus' }]) assert.equal(step(hovered, event), hovered)
  for (const event of [{ type: 'tick', elapsedMs: 1000 }, { type: 'push', toast: { id: 'b', title: 'B' } }, { type: 'update', id: 'a', toast: { title: 'C' } }, { type: 'dismiss', id: 'a' }]) {
    const next = step(hovered, event)
    assert.deepEqual([next.paused, next.pauseReasons, next.items.find(({ id }) => id === 'a')?.remainingMs ?? 100], [true, ['hover'], 100])
  }
  for (const input of [{ paused: 1 }, { pauseReasons: ['tired'] }, { pauseReasons: 'hover' }]) {
    assert.equal(tryCreateToastState(input).error.code, 'invalid-toast-pause')
  }
})

test('toasts take only what can be shown and found again', () => {
  const state = createToastState({ items: [{ id: 'a', title: 'A' }] })
  const toasts = [
    [{ id: NaN, title: 'A' }, 'invalid-id-type'], [{ id: '', title: 'A' }, 'empty-id'], [{ id: '\ud800', title: 'A' }, 'ill-formed-id'],
    [{ id: 'b', title: undefined }, 'toast-text-invalid'], [{ id: 'b', title: 'B', description: 5 }, 'toast-text-invalid'], [{ id: 'b', title: 'B', kind: null }, 'toast-text-invalid'],
    [{ id: 'b', title: '  ' }, 'toast-title-empty'],
    ...[0, -1, NaN, Infinity, '5'].map((durationMs) => [{ id: 'b', title: 'B', durationMs }, 'toast-duration-invalid']),
  ]
  for (const [toast, code] of toasts) {
    assert.deepEqual([tryCreateToastState({ items: [toast] }).error.code, synchronizeToastState(state, [toast]).error.code], [code, code])
    const refused = applyToastEvent(state, { type: 'push', toast }).error
    assert.deepEqual([refused.class, refused.code], ['transition-rejection', code])
  }
  for (const [event, code] of [
    [{ type: 'push', toast: { id: 'a', title: 'A' } }, 'toast-id-duplicate'], [{ type: 'dismiss', id: 'b' }, 'toast-id-missing'],
    [{ type: 'update', id: 'b', toast: {} }, 'toast-id-missing'], [{ type: 'update', id: 'a', toast: { title: ' ' } }, 'toast-title-empty'],
    [{ type: 'tick', elapsedMs: -1 }, 'toast-elapsed-invalid'], [{ type: 'tick', elapsedMs: NaN }, 'toast-elapsed-invalid'],
    [{ type: 'close', id: 'a' }, 'invalid-toast-event'], ['stop', 'invalid-toast-event'], [{ type: 'pause-for', reason: 'tired' }, 'invalid-toast-event'],
  ]) assert.deepEqual([applyToastEvent(state, event).error.class, applyToastEvent(state, event).error.code], ['transition-rejection', code])
  const twice = [{ id: 'a', title: 'A' }, { id: 'a', title: 'B' }]
  assert.equal(tryCreateToastState({ items: twice }, { maxVisible: 1 }).error.code, 'toast-id-duplicate', 'also one that has no room is checked')
  for (const maxVisible of [0, -1, 1.5, NaN, -Infinity, '2']) assert.equal(tryCreateToastState({}, { maxVisible }).error.code, 'toast-max-visible-invalid')
  for (const defaultDurationMs of [0, -1, NaN, Infinity]) assert.equal(tryCreateToastState({}, { defaultDurationMs }).error.code, 'toast-duration-invalid')
  assert.deepEqual(state.items, [{ id: 'a', title: 'A', description: null, kind: 'info', durationMs: 5000, remainingMs: 5000 }])
  assert.deepEqual(createToastState({ items: [{ id: 1, title: ' A ', description: ' ', kind: ' own ' }] }, { defaultDurationMs: null }).items, [
    { id: 1, title: 'A', description: null, kind: 'own', durationMs: null, remainingMs: null },
  ])
})

test('the list that an owner keeps holds no time that passes', () => {
  const state = step(createToastState({ items: [{ id: 'a', title: 'A', durationMs: 1000 }, { id: 'b', title: 'B', description: 'More', durationMs: null }] }), { type: 'tick', elapsedMs: 100 })
  const inputs = getToastInputs(state.items)
  assert.deepEqual(inputs, [{ id: 'a', title: 'A', kind: 'info', durationMs: 1000 }, { id: 'b', title: 'B', description: 'More', kind: 'info', durationMs: null }])
  assert.ok(Object.isFrozen(inputs) && inputs.every(Object.isFrozen))
  assert.equal(unwrap(synchronizeToastState(state, inputs)).state, state)
})

test('a state that somebody else made is checked at every event', () => {
  const item = { id: 'a', title: 'A', description: null, kind: 'info', durationMs: 1000, remainingMs: 1000 }
  const foreign = { items: [item], paused: false, pauseReasons: [] }
  const paused = step(foreign, 'pause')
  assert.ok(Object.isFrozen(paused))
  for (const [name, value, code] of [
    ['title', ' ', 'toast-title-empty'], ['durationMs', 0, 'toast-duration-invalid'], ['remainingMs', null, 'toast-remaining-invalid'],
    ['remainingMs', NaN, 'toast-remaining-invalid'], ['remainingMs', 1001, 'toast-remaining-invalid'], ['remainingMs', -1, 'toast-remaining-invalid'],
    ['durationMs', null, 'toast-remaining-invalid'],
  ]) {
    const kept = item[name]
    item[name] = value
    for (const state of [foreign, paused]) {
      assert.deepEqual([applyToastEvent(state, 'resume').error.code, synchronizeToastState(state).error.code], [code, code])
    }
    item[name] = kept
  }
  foreign.items.push({ ...item })
  assert.equal(applyToastEvent(paused, 'resume').error.code, 'toast-id-duplicate')
})

test('a pause and a time that changes nothing cost the same for any number of toasts', () => {
  for (const size of [1000, 16_000]) {
    let reads = 0
    const items = Array.from({ length: size }, (_, id) => ({ get id() { reads += 1; return id }, title: 'x', durationMs: null }))
    let state = createToastState({ items })
    assert.equal(reads, size, 'each identity is read once')
    for (const event of ['pause', { type: 'tick', elapsedMs: 1 }, { type: 'pause-for', reason: 'hover' }, 'resume', { type: 'tick', elapsedMs: 0 }, { type: 'resume-for', reason: 'hover' }]) {
      const { value, visits } = countVisits(() => step(state, event))
      assert.ok(visits <= 3, `${JSON.stringify(event)} looks at the reasons to wait and at no toast`)
      assert.equal(value.items, state.items)
      if (event.type === 'tick') assert.equal(value, state)
      state = value
    }
    for (const event of [{ type: 'push', toast: { id: size, title: 'Added', durationMs: 10 } }, { type: 'update', id: size, toast: { title: 'Changed' } }, { type: 'tick', elapsedMs: 1 }, { type: 'dismiss', id: size }]) {
      state = step(state, event)
      assert.equal(countVisits(() => step(state, 'pause')).visits, 0, 'every state of this control is known to be right')
    }
  }
})

/** How many times a run looks at an element of an array by one of its methods. */
function countVisits(run) {
  const names = ['every', 'filter', 'find', 'map', 'some'], originals = names.map((name) => Array.prototype[name])
  let visits = 0
  try {
    names.forEach((name, index) => {
      Array.prototype[name] = function (callback, owner) {
        return originals[index].call(this, (...values) => { visits += 1; return callback.call(owner, ...values) })
      }
    })
    return { value: run(), visits }
  } finally {
    names.forEach((name, index) => { Array.prototype[name] = originals[index] })
  }
}
