import assert from 'node:assert/strict'
import test from 'node:test'
import { CopyToClipboard, createConfirmAction, startAsyncWork, useActionBinding, useAsyncAction } from '@sectile/opus'
import { createRenderer, createSSRApp, effectScope, h, nextTick, ref, watch } from 'vue'
import { renderToString } from 'vue/server-renderer'

test('async work starts independently and observes cancellation before a late rejection', async () => {
  const controller = new AbortController()
  const executions = new Map()
  const work = (id, { signal }) => new Promise((resolve, reject) => {
    executions.set(id, { resolve, reject, signal })
  })
  const first = startAsyncWork({ work, input: 'first', signal: controller.signal })
  const second = startAsyncWork({ work, input: 'second' })
  controller.abort('replaced')
  assert.deepEqual(await first.outcome, { status: 'canceled', reason: 'replaced' })
  assert.equal(executions.get('first').signal.aborted, true)
  assert.equal(executions.get('second').signal.aborted, false)
  executions.get('first').reject(new Error('late rejection'))
  executions.get('second').resolve(undefined)
  assert.deepEqual(await second.outcome, { status: 'succeeded', result: undefined })
  const skipped = startAsyncWork({ work, input: 'skipped', signal: controller.signal })
  assert.deepEqual(await skipped.outcome, { status: 'canceled', reason: 'replaced' })
  assert.equal(executions.has('skipped'), false)
})

test('synchronous work starts immediately and settles at the observation boundary', async () => {
  const failure = new DOMException('request rejected', 'AbortError')
  const failed = startAsyncWork({ work: () => { throw failure }, input: undefined })
  assert.deepEqual(await failed.outcome, { status: 'failed', error: failure })
  const canceled = startAsyncWork({ work: () => { throw failure }, input: undefined })
  canceled.cancel('before observation')
  assert.deepEqual(await canceled.outcome, { status: 'canceled', reason: 'before observation' })
})

test('a synchronous state subscriber can cancel the reservation before work starts', async () => {
  const scope = effectScope()
  const inputs = []
  let second
  const action = scope.run(() => {
    const action = useAsyncAction(input => {
      inputs.push(input)
      return input
    })
    watch(action.state, state => {
      if (state.status === 'pending' && !second) {
        action.cancel('replaced')
        second = true
        second = action.run('new')
      }
    }, { flush: 'sync' })
    return action
  })
  assert.deepEqual(await action.run('old'), { status: 'canceled', reason: 'replaced' })
  assert.deepEqual(await second, { status: 'succeeded', result: 'new' })
  assert.deepEqual(inputs, ['new'])
  scope.stop()
  assert.equal((await action.run('disposed')).status, 'canceled')
})

test('work and abort listeners can invoke the same action without publishing stale state', async () => {
  let insideWork
  let next
  const action = useAsyncAction((input, { signal }) => {
    if (input === 'next') return input
    insideWork = action.run('duplicate')
    signal.addEventListener('abort', () => { next = action.run('next') }, { once: true })
    return Promise.resolve(input)
  })
  const initial = action.run('initial')
  action.cancel('changed')
  assert.deepEqual(await insideWork, { status: 'busy' })
  assert.deepEqual(await initial, { status: 'canceled', reason: 'changed' })
  assert.deepEqual(await next, { status: 'succeeded', result: 'next' })
  assert.deepEqual(action.state.value, { status: 'succeeded', result: 'next' })
})

test('the copy slot reads the current text and reports when no value is available', async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const writes = []
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { async writeText(value) { writes.push(value) } },
  })
  try {
    let current = 'first'
    let copy
    await renderToString(createSSRApp({
      render: () => h(CopyToClipboard, { value: () => current, copiedDuration: 0 }, {
        default: (state) => { copy = state.copy },
      }),
    }))
    assert.equal(await copy(), true)
    current = 'second'
    assert.equal(await copy(), true)
    current = null
    assert.equal(await copy(), false)
    assert.deepEqual(writes, ['first', 'second'])
  } finally {
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else delete navigator.clipboard
  }
})

test('a page without the Clipboard API copies through a selection and says when the browser refuses', async t => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  delete navigator.clipboard
  const copied = []
  let accepted = true
  const focused = []
  const active = { parentElement: null, focus: options => focused.push(options) }
  const appended = []
  const hosts = []
  const body = { append: field => { hosts.push('body'); appended.push(field) } }
  const parent = { append: field => { hosts.push('parent'); appended.push(field) } }
  active.parentElement = parent
  // The reader's own selection, which the copy replaces and then puts back.
  const readerRange = { reader: true }
  let ranges = [readerRange]
  const selection = {
    get rangeCount() { return ranges.length },
    getRangeAt: index => ranges[index],
    removeAllRanges() { ranges = [] },
    addRange(range) { ranges.push(range) },
  }
  const doc = {
    body,
    documentElement: {},
    activeElement: active,
    getSelection: () => selection,
    createElement: () => {
      const field = {
        style: {}, setAttribute() {}, setSelectionRange() {},
        select() { ranges = [{ field: true }] },
        remove() { appended.splice(appended.indexOf(field), 1) },
      }
      return field
    },
    execCommand(command) {
      assert.equal(command, 'copy')
      assert.equal(appended.length, 1)
      copied.push(appended[0].value)
      return accepted
    },
  }
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc })
  t.after(() => {
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument)
    else delete globalThis.document
  })

  let feedback
  await renderToString(createSSRApp({
    render: () => h(CopyToClipboard, { value: 'npm i @sectile/opus', copiedDuration: 0 }, {
      default: state => { feedback = state },
    }),
  }))
  assert.equal(await feedback.copy(), true)
  assert.deepEqual(copied, ['npm i @sectile/opus'])
  assert.equal(appended.length, 0)
  assert.deepEqual(hosts, ['parent'], 'the field goes beside the focused element')
  assert.deepEqual(focused, [{ preventScroll: true }])
  assert.deepEqual(ranges, [readerRange], 'the reader selection comes back')
  accepted = false
  assert.equal(await feedback.copy(), false)
  assert.equal(appended.length, 0)
  assert.deepEqual(ranges, [readerRange])

  // With nothing focused the active element is the body, and the field goes inside it rather than beside it.
  doc.activeElement = body
  body.parentElement = doc.documentElement
  accepted = true
  hosts.length = 0
  assert.equal(await feedback.copy(), true)
  assert.deepEqual(hosts, ['body'])
})

/** Mounts a component into a list of nodes, for a page without a document. */
function mountCopy(t, component) {
  const container = {}
  const children = []
  const app = createRenderer({
    createText: () => ({}),
    createComment: () => ({}),
    insert(node, _parent, anchor) {
      const index = children.indexOf(anchor)
      children.splice(index === -1 ? children.length : index, 0, node)
    },
    remove(node) { children.splice(children.indexOf(node), 1) },
    parentNode: () => container,
    nextSibling: node => children[children.indexOf(node) + 1] ?? null,
  }).createApp(component)
  app.mount(container)
  t.after(() => app.unmount())
}

test('a host clipboard writer owns the copy result and keeps its failure visible', async t => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const browserWrite = t.mock.fn()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: browserWrite } })
  t.after(() => {
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else delete navigator.clipboard
  })

  const failure = new Error('Clipboard unavailable')
  const writes = []
  let value = 'first'
  let feedback
  let rejectWrite
  mountCopy(t, {
    render: () => h(CopyToClipboard, {
      value: () => value,
      writeText(text) {
        writes.push(text)
        if (text === 'first') return new Promise((_, reject) => { rejectWrite = reject })
      },
    }, { default: (state) => { feedback = state; return null } }),
  })

  const first = feedback.copy()
  await nextTick()
  assert.equal(feedback.status, 'pending')
  assert.equal(await feedback.copy(), false)
  rejectWrite(failure)
  assert.equal(await first, false)
  await nextTick()
  assert.equal(feedback.status, 'failed')
  assert.equal(feedback.error, failure)

  value = 'second'
  assert.equal(await feedback.copy(), true)
  await nextTick()
  assert.equal(feedback.status, 'copied')
  assert.equal(feedback.error, undefined)
  assert.deepEqual(writes, ['first', 'second'])
  assert.equal(browserWrite.mock.callCount(), 0)
})

test('a value function written in the template is new at every render and still ends as copied', async t => {
  const written = Promise.withResolvers()
  const renders = ref(0)
  const text = ref()
  let feedback
  mountCopy(t, {
    render: () => {
      void renders.value
      return h(CopyToClipboard, {
        value: text.value ?? (() => 'install'),
        copiedDuration: 0,
        writeText: () => written.promise,
      }, { default: state => { feedback = state; return null } })
    },
  })
  const copied = feedback.copy()
  renders.value++
  await nextTick()
  assert.equal(feedback.status, 'pending')
  written.resolve()
  assert.equal(await copied, true)
  renders.value++
  await nextTick()
  assert.equal(feedback.status, 'copied')
  text.value = 'other text'
  await nextTick()
  await nextTick()
  assert.equal(feedback.status, 'idle', 'another text is not the one that was copied')
})

test('action bindings expose owner state and pass each source on the same stack', async () => {
  const pending = ref(true)
  const canInvoke = ref(true)
  const sources = []
  const first = { id: Symbol('first') }
  const second = { id: Symbol('second') }
  const call = Promise.resolve()
  const binding = useActionBinding({ pending, canInvoke, invoke(source) { sources.push(source); return call } })
  assert.equal(binding.pending.value, true)
  assert.equal(binding.invoke(first), call)
  assert.deepEqual(sources, [first])
  canInvoke.value = false
  assert.equal(binding.invoke(second), undefined)
  await call
  assert.equal(binding.pending.value, true)
  pending.value = false
  canInvoke.value = true
  binding.invoke(second)
  assert.deepEqual(sources, [first, second])
})

test('confirmed actions run only for accepted requests', async () => {
  const seen = []
  const action = createConfirmAction({
    createRequest: row => ({ title: 'Delete draft?', description: row }),
    execute: row => { seen.push(row) },
  })
  assert.equal(await action(async () => false, 'first'), false)
  assert.equal(await action(async request => request.description === 'second', 'second'), true)
  assert.deepEqual(seen, ['second'])
})
