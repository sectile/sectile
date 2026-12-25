import assert from 'node:assert/strict'
import test from 'node:test'
import { createToast } from '../.verification-dist/toast.js'

const list = (...ids) => ids.map((id) => ({ id, title: id }))
const ids = (toast) => toast.state.items.map(({ id }) => id)

/** What each callback tells, in the order in which they run. */
function trace(create) {
  const told = []
  const toast = create({
    onItemsChange: (items) => { told.push(`items ${items.map(({ title }) => title).join('')}`) },
    onAnnounce: ({ title }) => { told.push(`announce ${title}`) },
    onDismiss: (id, reason) => { told.push(`dismiss ${id} ${reason}`) },
    onUpdate: () => { told.push('update') },
  })
  return { toast, told }
}

test('terminal toast exposes deterministic ticking and Escape dismissal', () => {
  const toast = createToast({ defaultDurationMs: 1_000 })
  toast.push({ id: 'saved', title: 'Saved' })
  toast.tick(500)
  assert.equal(toast.state.items[0].remainingMs, 500)
  assert.equal(toast.handleKeyboardInput({ key: 'escape' }), true)
  assert.equal(toast.state.items.length, 0)
  assert.equal(toast.handleKeyboardInput({ key: 'escape' }), false, 'an Escape without a toast is left to the application')
})

test('terminal toast tells of the list first, then of what came and went, and of the time only that it passed', () => {
  const { toast, told } = trace((callbacks) => createToast({
    ...callbacks, defaultItems: list('a', 'b'), defaultDurationMs: 10, maxVisible: 2,
  }))
  const heard = () => told.splice(0)
  assert.equal(toast.push({ id: 'c', title: 'c' }), true)
  assert.deepEqual(heard(), ['items bc', 'dismiss a overflow', 'announce c', 'update'])
  assert.equal(toast.updateToast('c', { title: 'C' }), true)
  assert.deepEqual(heard(), ['items bC', 'announce C', 'update'])
  assert.equal(toast.tick(4), true)
  assert.deepEqual(heard(), ['update'], 'the time that passes changes no list')
  assert.equal(toast.handleKeyboardInput({ key: 'pause' }), true)
  assert.equal(toast.tick(100), true)
  assert.deepEqual(ids(toast), ['b', 'c'])
  assert.equal(toast.handleKeyboardInput({ key: 'resume' }), true)
  heard()
  assert.equal(toast.tick(100), true)
  assert.deepEqual(heard(), ['items ', 'dismiss b timeout', 'dismiss c timeout', 'update'])
  toast.destroy()
})

test('terminal toast tells everything of a change also when callbacks fail, and throws what failed in order', () => {
  const failures = ['items', 'dismiss a', 'dismiss b', 'observer', 'update'].map((name) => new Error(name))
  const [items, dismissA, dismissB, observer, update] = failures
  const fail = (error) => () => { throw error }
  const toast = createToast({
    defaultItems: list('a', 'b'),
    onItemsChange: fail(items),
    onDismiss: (id) => { throw id === 'a' ? dismissA : dismissB },
    onUpdate: fail(update),
  })
  toast.subscribe(fail(observer))
  assert.throws(() => toast.dismissAll(), (error) => {
    assert.ok(error instanceof AggregateError)
    assert.deepEqual(error.errors, failures)
    return true
  })
  assert.deepEqual([ids(toast), toast.getSnapshot().revision], [[], 1])
  toast.destroy()

  for (const only of [new Error('only'), undefined, null]) {
    const single = createToast({ onAnnounce: () => { throw only } })
    let thrown = 'nothing'
    try { single.push({ id: 'a', title: 'a' }) }
    catch (error) { thrown = error }
    assert.equal(thrown, only)
    assert.deepEqual(ids(single), ['a'])
    single.destroy()
    single.push({ id: 'late', title: 'late' })
    assert.equal(single.handleEvent({ type: 'push', toast: { id: 'late', title: 'late' } }), false)
    assert.equal(single.configure({ maxVisible: 1 }).ok, false)
    assert.deepEqual(ids(single), ['a'])
  }
})

test('terminal toast rejected transitions produce no callback publication', () => {
  const { toast, told } = trace((callbacks) => createToast({ ...callbacks, defaultItems: list('a') }))
  toast.subscribe(() => told.push('observer'))
  assert.equal(toast.dismiss('missing'), false)
  assert.equal(toast.updateToast('missing', { title: 'Missing' }), false)
  assert.equal(toast.push({ id: 'a', title: 'Duplicate' }), false)
  assert.equal(toast.push({ id: 'b', title: ' ' }), false)
  assert.equal(toast.tick(-1), false)
  assert.equal(toast.getSnapshot().revision, 0)
  assert.deepEqual(told, [])
  toast.destroy()
})

test('a callback of a terminal toast that sends hears of its own change first', () => {
  const told = [], revisions = []
  const toast = createToast({
    defaultItems: list('old'), maxVisible: 1,
    onItemsChange: (items) => { told.push(`items ${items.map(({ title }) => title).join('')}`) },
    onDismiss: (id) => {
      told.push(`dismiss ${id}`)
      if (id === 'old') assert.equal(toast.updateToast('new', { title: 'later' }), true)
    },
    onAnnounce: ({ title }) => { told.push(`announce ${title}`) },
    onUpdate: () => { told.push('update') },
  })
  toast.subscribe(({ revision }) => { revisions.push(revision) })
  assert.equal(toast.push({ id: 'new', title: 'first' }), true)
  assert.deepEqual(told, ['items first', 'dismiss old', 'announce first', 'items later', 'announce later', 'update'])
  assert.deepEqual(revisions, [2])
  toast.destroy()
})

test('an owner of terminal toasts has the last word on its list', () => {
  const { toast, told } = trace((callbacks) => createToast({ ...callbacks, items: list('a'), defaultDurationMs: 10 }))
  const heard = () => told.splice(0)
  assert.equal(toast.push({ id: 'b', title: 'b' }), true)
  assert.deepEqual([heard(), ids(toast)], [['items ab', 'update'], ['a']])
  assert.equal(toast.syncControlledValues({ items: list('a', 'b') }).ok, true)
  assert.deepEqual([heard(), ids(toast)], [['announce b', 'update'], ['a', 'b']])
  assert.equal(toast.syncControlledValues({}).ok, false)

  assert.equal(toast.configure({ defaultDurationMs: 10, maxVisible: 1 }, { items: list('a', 'b') }).ok, true)
  assert.deepEqual([heard(), ids(toast)], [['items b', 'dismiss a overflow', 'update'], ['b']])
  toast.destroy()
})
