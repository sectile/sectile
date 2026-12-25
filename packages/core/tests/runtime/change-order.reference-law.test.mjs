/* Runtime evidence: changes that callbacks make are told once and in order, also with owners, failures and endless senders */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createSemanticController } from '../../.verification-dist/adapter-runtime.js'
import { createListboxController } from '../../.verification-dist/listbox.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { unwrap } from '../support.mjs'

const NAMES = ['a', 'b', 'c']
const ok = (value) => ({ ok: true, value })
const counter = (options = {}) => unwrap(createSemanticController({
  initial: ok(0),
  reducer: (state, amount) => ok({ state: state + amount, commands: [] }),
  toEffect: (command) => command,
  ...options,
}))

/** A small generator with a seed, so that a failing case can be repeated. */
function random(seed) {
  let state = seed
  return (below) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return Math.floor((state / 2_147_483_648) * below)
  }
}

/**
 * Runs one plan of changes on a control with three values. Each callback answers for its value first and then does what
 * the plan says for that call: nothing, one or two events, or a failure.
 */
function play(plan, owned) {
  const heard = [], held = {}, results = []
  let calls = 0, revision = 0
  const act = () => {
    const { sends = [], fails = false } = plan.calls[calls] ?? {}
    calls += 1
    for (const event of sends) {
      let result
      try { result = controller.handle(event) }
      catch (error) { assert.match(String(error), /planned|Several/); continue }
      results.push([result.ok, result.commands.length])
    }
    if (fails) throw new Error('planned')
  }
  const controller = unwrap(createSemanticController({
    initial: ok({ a: 0, b: 0, c: 0 }),
    reducer: (state, change) => {
      revision += 1
      return ok({ state: { ...state, ...change }, commands: [`first ${revision}`, `second ${revision}`] })
    },
    reconcile: (previous, proposed) => ok(Object.fromEntries(NAMES.map((name) => [name, (owned[name] ? previous : proposed)[name]]))),
    toEffect: (command) => command,
    execute: (command) => { heard.push(['execute', command]) },
    publishEffect: (command) => { heard.push(['effect', command]); act() },
    notify: NAMES.map((name) => (previous, proposed) => {
      if (previous[name] === proposed[name]) return
      if (owned[name]) {
        held[name] = proposed[name]
        assert.equal(controller.replace(ok({ ...controller.getSnapshot().state, [name]: proposed[name] })).ok, true)
      }
      heard.push([name, previous[name], proposed[name], controller.getSnapshot().state[name]])
      act()
    }),
    report: (command) => { heard.push(['report', command]); act() },
    complete: (commands) => { heard.push(['complete', ...commands]) },
  }))
  let failed = 0
  for (const event of plan.events) {
    try { results.push([controller.handle(event).ok]) }
    catch (error) { failed += 1; assert.match(String(error), /planned|Several/) }
  }
  return { heard, results, failed, state: controller.getSnapshot().state, held }
}

test('every callback hears of every change once and in order, whoever holds the values', () => {
  let nested = 0
  for (let seed = 1; seed <= 6_000; seed += 1) {
    const pick = random(seed)
    let number = 0
    const change = () => {
      const names = NAMES.filter(() => pick(2) === 0)
      return Object.fromEntries((names.length === 0 ? [NAMES[pick(3)]] : names).map((name) => [name, number += 1]))
    }
    const plan = {
      events: Array.from({ length: 1 + pick(3) }, change),
      calls: Array.from({ length: 12 }, () => pick(3) === 0
        ? { sends: Array.from({ length: 1 + pick(2) }, change), fails: pick(6) === 0 }
        : { fails: pick(12) === 0 }),
    }
    const owned = Object.fromEntries(NAMES.map((name) => [name, pick(2) === 0]))
    const own = play(plan, {}), other = play(plan, owned), label = `seed ${seed}`
    nested += own.results.length - plan.events.length

    assert.deepEqual({ ...other, held: {} }, { ...own, held: {} }, label)
    for (const name of NAMES) {
      const notices = own.heard.filter(([kind]) => kind === name)
      notices.forEach(([, previous, , live], index) => {
        assert.equal(previous, index === 0 ? 0 : notices[index - 1][2], `${label} ${name}`)
        assert.equal(live, notices[index][2], `${label} ${name}`)
      })
      if (notices.length > 0) assert.equal(own.state[name], notices.at(-1)[2], `${label} ${name}`)
      if (owned[name] && notices.length > 0) assert.equal(other.held[name], own.state[name], `${label} ${name}`)
    }
    // The commands are numbered by the change that they belong to, so in every list the numbers only grow.
    for (const kind of ['execute', 'effect', 'report']) {
      const numbers = own.heard.filter(([of]) => of === kind).map(([, command]) => command)
      const expected = Array.from({ length: numbers.length / 2 }, (_, index) => [`first ${index + 1}`, `second ${index + 1}`])
      assert.deepEqual(numbers, expected.flat(), `${label} ${kind}`)
    }
    const completed = own.heard.filter(([kind]) => kind === 'complete')
    assert.equal(completed.length, own.heard.filter(([kind]) => kind === 'report').length / 2, label)
    for (const [, first] of completed) {
      const at = own.heard.findIndex(([kind, command]) => kind === 'complete' && command === first)
      const told = own.heard.findIndex(([kind, command]) => kind === 'report' && command === first.replace('first', 'second'))
      assert.ok(told < at, label)
    }
  }
  assert.ok(nested > 5_000, String(nested))
})

test('an event from inside a callback comes after what the running one still has to say, and is answered at once', () => {
  const heard = []
  const controller = counter({
    notify: [
      (previous, proposed) => {
        heard.push(`a ${previous}>${proposed}`)
        if (proposed !== 1) return
        const result = controller.handle(10)
        assert.deepEqual([result.ok, result.snapshot], [true, { revision: 2, state: 11 }])
        heard.push('a goes on')
      },
      (previous, proposed) => { heard.push(`b ${previous}>${proposed}`) },
    ],
    complete: (_effects, previous, proposed) => { heard.push(`done ${previous}>${proposed} at ${controller.getSnapshot().state}`) },
  })
  assert.deepEqual(controller.handle(1).snapshot, { revision: 1, state: 1 })
  assert.deepEqual(heard, ['a 0>1', 'b 0>1', 'a 1>11', 'b 1>11', 'done 1>11 at 11', 'a goes on', 'done 0>1 at 11'])
})

test('a state that an owner puts in place inside a callback counts at once, and speaks after the running event', () => {
  const heard = []
  const controller = counter({
    notify: [
      (_previous, proposed) => {
        heard.push(`a ${proposed}`)
        if (proposed !== 1) return
        // Nothing to say, so nothing is told early.
        assert.equal(controller.replace(ok(20)).ok, true)
        heard.push(`accepted ${controller.getSnapshot().state}`)
        controller.replace(ok(30), {
          commit: () => { heard.push('commit') },
          notices: [() => { heard.push(`replaced ${controller.getSnapshot().state}`) }],
          complete: () => { heard.push('done') },
        })
        heard.push('a goes on')
      },
      (_previous, proposed) => { heard.push(`b ${proposed}`) },
    ],
  })
  controller.handle(1)
  assert.deepEqual(heard, ['a 1', 'accepted 20', 'commit', 'b 1', 'replaced 30', 'done', 'a goes on'])

  // An event from a notice that had to wait lets the other notices of the owner go first.
  const order = []
  const second = counter({
    notify: [
      (_previous, proposed) => {
        order.push(`a ${proposed}`)
        if (proposed === 1) second.replace(ok(5), { notices: [() => { order.push('x') }, () => { order.push('y') }] })
      },
      (_previous, proposed) => {
        order.push(`b ${proposed}`)
        if (proposed === 1) second.handle(1)
      },
    ],
  })
  second.handle(1)
  assert.deepEqual(order, ['a 1', 'b 1', 'x', 'y', 'a 6', 'b 6'])
})

test('a change from inside a rule of the application is refused, and nothing is told of it', () => {
  const refusals = [], heard = []
  let tries = []
  const attempt = () => { for (const step of tries) refusals.push(step().error.code) }
  const controller = counter({
    reducer: (state, amount) => { attempt(); return ok({ state: state + amount, commands: [] }) },
    reconcile: (_previous, proposed) => { attempt(); return ok(proposed) },
    toEffect: (command) => command,
    interactionIntent: () => { attempt(); return 'mutate' },
    notify: (previous, proposed) => { heard.push([previous, proposed]) },
  })
  tries = [
    () => controller.handle(100),
    () => controller.replace(ok(100)),
    () => controller.compute(() => ok(100)),
  ]
  assert.deepEqual(controller.handle(1).snapshot, { revision: 1, state: 1 })
  assert.deepEqual(refusals, Array(9).fill('controller-busy'))
  assert.deepEqual(heard, [[0, 1]])

  refusals.length = 0
  assert.deepEqual(controller.compute(() => { attempt(); return ok(2) }), ok(2))
  assert.deepEqual(refusals, Array(3).fill('controller-busy'))
  assert.deepEqual(controller.getSnapshot(), { revision: 1, state: 1 })

  // A rule that fails leaves the control as it was, and usable.
  tries = [() => { throw new Error('rule failed') }]
  assert.throws(() => controller.handle(1), /rule failed/)
  tries = []
  assert.deepEqual(controller.handle(1).snapshot, { revision: 2, state: 2 })
})

test('callbacks that send without an end are stopped with a typed refusal, and many events in a row are not', () => {
  for (const sends of [1, 2, 3]) {
    let calls = 0
    const refused = new Set()
    const controller = counter({
      notify: () => {
        calls += 1
        for (let index = 0; index < sends; index += 1) {
          const result = controller.handle(1)
          if (!result.ok) refused.add(`${result.error.class} ${result.error.code}`)
        }
        // An owner that only answers leads to nothing further, so its answer still counts where the events stop.
        assert.equal(controller.replace(ok(controller.getSnapshot().state)).ok, true)
      },
    })
    assert.equal(controller.handle(1).ok, true)
    assert.deepEqual([...refused], ['resource-rejection change-ceiling-exceeded'])
    assert.ok(calls <= 10_001, String(calls))
    assert.equal(controller.getSnapshot().revision, calls * 2)
  }

  // An owner that hears of its own answer and answers again.
  let answers = 0, stopped
  const endless = counter()
  const answer = () => {
    const result = endless.replace(ok(answers += 1), { notices: [answer] })
    if (!result.ok) stopped = result.error.code
  }
  answer()
  assert.deepEqual([stopped, endless.getSnapshot().state, answers], ['change-ceiling-exceeded', 100, 101])

  let row = false
  const controller = counter({
    notify: () => {
      if (!row) return
      row = false
      for (let index = 0; index < 5_000; index += 1) {
        assert.equal(controller.handle(1).ok, true)
        // The answer of an owner is no change that others follow from.
        assert.equal(controller.replace(ok(controller.getSnapshot().state)).ok, true)
      }
    },
  })
  for (let round = 0; round < 3; round += 1) { row = true; assert.equal(controller.handle(1).ok, true) }
  assert.equal(controller.getSnapshot().state, 15_003)
})

test('an event that names the revision it was read from is refused when a callback has changed the state since', () => {
  const codes = []
  const controller = counter({
    notify: [
      () => {
        const { revision } = controller.getSnapshot()
        if (revision === 1) codes.push(controller.handle(10, revision).error?.code)
      },
      (previous) => { if (previous === 0) controller.handle(5) },
    ],
  })
  controller.handle(1)
  assert.deepEqual(codes, ['stale-revision'])
  assert.equal(controller.getSnapshot().state, 6)
})

test('failures go to whoever sent the event: one as it is, several together in their order', () => {
  const heard = []
  const failing = (name) => () => { heard.push(name); throw new Error(name) }
  const controller = counter({
    reducer: (state, amount) => ok({ state: state + amount, commands: [amount] }),
    publishEffect: failing('effect'),
    notify: [failing('first'), failing('second')],
    report: failing('report'),
    complete: failing('complete'),
  })
  const names = ['effect', 'first', 'second', 'report', 'complete']
  assert.throws(() => controller.handle(1), (error) => {
    assert.ok(error instanceof AggregateError)
    assert.deepEqual(error.errors.map(({ message }) => message), names)
    return true
  })
  assert.deepEqual(heard, names)
  assert.equal(controller.getSnapshot().state, 1)

  const inner = new Error('inner'), outer = new Error('outer')
  let caught
  const nested = counter({
    notify: [
      (previous) => {
        if (previous !== 0) throw inner
        try { nested.handle(1) } catch (error) { caught = error }
      },
      (previous) => { if (previous === 0) throw outer },
    ],
  })
  assert.throws(() => nested.handle(1), (error) => error === outer)
  assert.equal(caught, inner)
  assert.equal(nested.getSnapshot().state, 2)

  // Several of an event that a callback sent and did not catch stand beside the others, but one error of the application
  // that happens to hold several is one.
  const own = new AggregateError([inner, outer], 'own')
  const sending = counter({
    notify: (previous) => { if (previous === 0) sending.handle(1); else throw inner },
    complete: () => { throw own },
  })
  assert.throws(() => sending.handle(1), (error) => {
    assert.deepEqual(error.errors, [inner, own, own])
    return true
  })
})

test('a follower sees every new state before the application hears of it, until it stops', () => {
  const heard = []
  const controller = counter({ notify: (_previous, proposed) => { heard.push(`told ${proposed}`) } })
  const stop = controller.follow(() => { heard.push(`first ${controller.getSnapshot().state}`); if (heard.length > 3) stopSecond() })
  const stopSecond = controller.follow(() => { heard.push(`second ${controller.getSnapshot().state}`) })
  controller.handle(1)
  controller.replace(ok(7))
  stop()
  stop()
  controller.handle(1)
  assert.deepEqual(heard, ['first 1', 'second 1', 'told 1', 'first 7', 'told 8'])
})

test('a list whose owner answers and then sends more ends as one that keeps its own value', () => {
  for (const controlled of [false, true]) {
    const changes = []
    const items = ['all', 'b', 'c']
    const options = {
      domain: createSequence(items), selectionMode: 'multiple',
      ...(controlled ? { value: [] } : {}),
      onValueChange: ({ value, previousValue }) => {
        changes.push([previousValue, value])
        if (controlled) assert.equal(list.syncControlledValues({ value }).ok, true)
        if (value.length === 1) for (const id of ['b', 'c']) assert.equal(list.handleEvent({ type: 'toggle', id }).ok, true)
      },
    }
    const list = unwrap(createListboxController(options, {
      toEvent: () => null, toEffect: (command) => command, unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-key', message: '' }),
    }))
    assert.equal(list.handleEvent({ type: 'toggle', id: 'all' }).ok, true)
    assert.deepEqual(changes, [[[], ['all']], [['all'], ['all', 'b']], [['all', 'b'], ['all', 'b', 'c']]])
    assert.deepEqual(list.getSnapshot().state.selection.selected, items)
  }
})
