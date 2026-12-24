import assert from 'node:assert/strict'
import test from 'node:test'
import { replaceConnection } from '../.verification-dist/connection.js'
import { ConnectionListeners } from '../.verification-dist/internal/connection-listeners.js'
import { createToolbar } from '../.verification-dist/toolbar.js'

/** Dispatches as browsers do: over the listeners at the start of the event, without those removed since. */
class Target {
  listeners = []
  attributes = new Map()
  dataset = {}
  style = {}
  addEventListener(type, listener) { this.listeners.push({ type, listener, removed: false }) }
  removeEventListener(type, listener) {
    const index = this.listeners.findIndex((entry) => entry.type === type && entry.listener === listener)
    if (index !== -1) this.listeners.splice(index, 1)[0].removed = true
  }
  dispatch(type, fields = {}) {
    const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, ...fields }
    for (const entry of [...this.listeners]) if (!entry.removed && entry.type === type) entry.listener(event)
    return event
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  removeAttribute(name) { this.attributes.delete(name) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  hasAttribute(name) { return this.attributes.has(name) }
  contains(other) { return other === this }
  closest() { return null }
  querySelectorAll() { return [] }
}

const listen = (target, log, name, types = ['keydown']) => {
  const listeners = new ConnectionListeners()
  for (const type of types) listeners.add(target, type, () => { log.push(`${name}:${type}`) })
  return listeners
}

test('an event whose earlier listener replaces the connection reaches the new connection', () => {
  const target = new Target(), log = []
  let current, replaceNext = () => {}
  target.addEventListener('keydown', () => { replaceNext() })
  current = listen(target, log, 'old')
  replaceNext = () => replaceConnection(() => { current.remove(); current = listen(target, log, 'new') })
  target.dispatch('keydown')
  assert.deepEqual(log, ['new:keydown'])
  assert.equal(target.listeners.length, 2)
  current.remove()
  assert.equal(target.listeners.length, 1)
})

test('a replacement that creates the new connection first keeps the event too', () => {
  const target = new Target(), log = []
  let current, replaceNext = () => {}
  target.addEventListener('keydown', () => { replaceNext() })
  current = listen(target, log, 'old')
  replaceNext = () => replaceConnection(() => {
    const next = listen(target, log, 'new')
    current.remove()
    current = next
  })
  target.dispatch('keydown')
  assert.deepEqual(log, ['new:keydown'])
  target.dispatch('keydown')
  assert.deepEqual(log, ['new:keydown', 'new:keydown'])
  current.remove()
  assert.equal(target.listeners.length, 1)
})

test('an event the old connection has handled does not reach the new one', () => {
  const target = new Target(), log = []
  let current
  const replace = () => replaceConnection(() => { current.remove(); current = listen(target, log, 'new') })
  current = new ConnectionListeners()
  current.add(target, 'keydown', () => { log.push('old:keydown'); replace() })
  target.dispatch('keydown')
  assert.deepEqual(log, ['old:keydown'])
  target.dispatch('keydown')
  assert.deepEqual(log, ['old:keydown', 'new:keydown'])
})

test('two listeners of one type keep their order in a replacement', () => {
  const target = new Target(), log = []
  const create = (name) => {
    const listeners = new ConnectionListeners()
    listeners.add(target, 'keydown', () => { log.push(`${name}:first`) })
    listeners.add(target, 'keydown', () => { log.push(`${name}:second`) })
    return listeners
  }
  let current = create('old')
  replaceConnection(() => { current.remove(); current = create('new') })
  target.dispatch('keydown')
  assert.deepEqual(log, ['new:first', 'new:second'])
})

test('nested replacements keep their own listeners apart', () => {
  const outer = new Target(), inner = new Target(), log = []
  let first = listen(outer, log, 'outer'), second = listen(inner, log, 'inner')
  replaceConnection(() => {
    first.remove()
    replaceConnection(() => { second.remove(); second = listen(inner, log, 'inner-next') })
    first = listen(outer, log, 'outer-next')
  })
  outer.dispatch('keydown')
  inner.dispatch('keydown')
  assert.deepEqual(log, ['outer-next:keydown', 'inner-next:keydown'])
  assert.deepEqual([outer.listeners.length, inner.listeners.length], [1, 1])
})

test('listeners nobody takes over are removed, also after a replacement that throws', () => {
  const target = new Target(), other = new Target(), log = []
  let current = listen(target, log, 'old', ['keydown', 'click', 'blur'])
  replaceConnection(() => { current.remove(); current = listen(target, log, 'new') })
  assert.deepEqual(target.listeners.map((entry) => entry.type), ['keydown'])
  assert.throws(() => replaceConnection(() => {
    current.remove()
    current = listen(other, log, 'partial')
    throw new TypeError('invalid')
  }), /invalid/)
  assert.equal(target.listeners.length, 0)
  target.dispatch('keydown')
  assert.deepEqual(log, [])
  // A later connection attaches its own listeners again.
  current.remove()
  current = listen(target, log, 'later')
  target.dispatch('keydown')
  assert.deepEqual(log, ['later:keydown'])
  assert.equal(other.listeners.length, 0)
})

test('removing the listeners of one element leaves the others', () => {
  const kept = new Target(), dropped = new Target(), log = []
  const listeners = new ConnectionListeners()
  listeners.add(kept, 'click', () => { log.push('kept') })
  listeners.add(dropped, 'click', () => { log.push('dropped') })
  listeners.add(undefined, 'click', () => { log.push('missing') })
  listeners.remove(dropped)
  kept.dispatch('click')
  dropped.dispatch('click')
  assert.deepEqual(log, ['kept'])
  assert.deepEqual([kept.listeners.length, dropped.listeners.length], [1, 0])
  listeners.remove()
  assert.equal(kept.listeners.length, 0)
})

test('a listener that fails to attach or detach leaves no other behind', () => {
  const target = new Target(), log = []
  const attach = target.addEventListener.bind(target), detach = target.removeEventListener.bind(target)
  const listeners = new ConnectionListeners()
  listeners.add(target, 'keydown', () => { log.push('keydown') })
  target.addEventListener = (...args) => { attach(...args); throw new TypeError('attach') }
  assert.throws(() => listeners.add(target, 'click', () => {}), /attach/)
  target.addEventListener = attach
  target.removeEventListener = (...args) => { detach(...args); throw new TypeError(`detach ${args[0]}`) }
  assert.throws(() => listeners.remove(), /detach keydown/)
  assert.equal(target.listeners.length, 0)
})

test('a toolbar replaced by an earlier listener of the same key still moves', () => {
  const root = new Target(), moves = []
  let connection, replaceNext = () => {}
  const connect = () => replaceConnection(() => {
    connection?.disconnect()
    connection = createToolbar({
      root, items: ['bold', 'italic'], defaultHighlightedValue: 'bold',
      onHighlightedValueChange: (value) => { moves.push(value) },
    })
  })
  root.addEventListener('keydown', () => { replaceNext() })
  connect()
  replaceNext = connect
  const event = root.dispatch('keydown', { key: 'ArrowRight' })
  assert.deepEqual(moves, ['italic'])
  assert.equal(event.defaultPrevented, true)
  connection.disconnect()
  assert.equal(root.listeners.length, 1)
})
