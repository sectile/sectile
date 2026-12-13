import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { connectSearchField } from '../.verification-dist/search-field.js'

function fixture(t, options = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const window = new Window({ url: 'http://localhost/' }), document = window.document, input = document.createElement('input')
  input.type = 'search'; input.value = options.initial ?? ''; document.body.append(input)
  const searches = [], state = { composing: false }
  const listeners = new Map()
  for (const method of ['addEventListener', 'removeEventListener']) {
    const original = input[method].bind(input)
    input[method] = (type, listener, flags) => {
      listeners.set(type, (listeners.get(type) ?? 0) + (method === 'addEventListener' ? 1 : listeners.get(type) > 0 ? -1 : 0)); return original(type, listener, flags)
    }
  }
  const connection = connectSearchField({
    element: input, debounce: options.debounce,
    getText: () => state.composing ? null : input.value,
    clearText: () => { input.value = ''; return true },
    onSearch: (query, details) => searches.push([query, details.reason]),
  })
  const type = (text) => { input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })) }
  const key = (name, init = {}) => {
    const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }); input.dispatchEvent(event); return event
  }
  return { window, input, connection, searches, state, listeners, type, key, tick: (ms) => t.mock.timers.tick(ms) }
}
const open = (listeners) => [...listeners].filter(([, count]) => count > 0).map(([type]) => type).sort()

test('Enter requests the settled query even when it is unchanged and keeps the native form submission', (t) => {
  const { input, connection, searches, key, type, window } = fixture(t)
  type('seoul'); const enter = key('Enter'); assert.equal(enter.defaultPrevented, false)
  key('Enter'); assert.deepEqual(searches, [['seoul', 'enter'], ['seoul', 'enter']])
  assert.equal(connection.submit(), true); assert.equal(searches.length, 3)
  connection.disconnect(); window.happyDOM.abort(); assert.ok(input)
})

test('no request of any reason is made while the field composes, and Enter in a composition is ignored', (t) => {
  const { connection, searches, state, key, type, tick, window } = fixture(t, { debounce: 100 })
  state.composing = true; type('ㅅ'); key('Enter', { isComposing: true }); key('Enter')
  assert.equal(connection.submit(), false); assert.equal(connection.clear(), false); tick(500); assert.deepEqual(searches, [])
  state.composing = false; type('서'); tick(100); assert.deepEqual(searches, [['서', 'debounce']])
  connection.disconnect(); window.happyDOM.abort()
})

test('a debounced request waits for quiet, emits only a changed settled query and restarts after composition', (t) => {
  const { input, connection, searches, state, type, tick, window } = fixture(t, { debounce: 200 })
  type('a'); tick(150); type('ab'); tick(150); assert.deepEqual(searches, []); tick(50); assert.deepEqual(searches, [['ab', 'debounce']])
  type('abc'); type('ab'); tick(200); assert.equal(searches.length, 1, 'the settled text equals the last query')
  state.composing = true; type('abx'); tick(200); assert.equal(searches.length, 1)
  state.composing = false; input.dispatchEvent(new window.Event('compositionend')); tick(200); assert.deepEqual(searches.at(-1), ['abx', 'debounce'])
  connection.disconnect(); window.happyDOM.abort()
})

test('Enter cancels a pending debounced request instead of repeating it', (t) => {
  const { connection, searches, key, type, tick, window } = fixture(t, { debounce: 200 })
  type('station'); key('Enter'); tick(400); assert.deepEqual(searches, [['station', 'enter']])
  connection.disconnect(); window.happyDOM.abort()
})

test('clear empties the field and requests the empty query only after a different query was requested', (t) => {
  const { input, connection, searches, key, type, window } = fixture(t)
  assert.equal(connection.clear(), true); assert.deepEqual(searches, [], 'nothing was requested yet')
  type('seoul'); key('Enter'); assert.equal(connection.clear(), true)
  assert.equal(input.value, ''); assert.deepEqual(searches.at(-1), ['', 'clear'])
  assert.equal(connection.clear(), true); assert.equal(searches.length, 2, 'the empty query was already requested')
  connection.disconnect(); window.happyDOM.abort()
})

test('an initial value counts as the last requested query', (t) => {
  const { connection, searches, type, tick, window } = fixture(t, { initial: 'busan', debounce: 50 })
  type('busan'); tick(50); assert.deepEqual(searches, [])
  connection.clear(); assert.deepEqual(searches, [['', 'clear']])
  connection.disconnect(); window.happyDOM.abort()
})

test('Escape clears a non-empty field and yields to the enclosing layer when it is empty', (t) => {
  const { input, searches, key, type, window, connection } = fixture(t)
  type('seoul'); key('Enter')
  const first = key('Escape'); assert.equal(first.defaultPrevented, true); assert.equal(input.value, ''); assert.deepEqual(searches.at(-1), ['', 'clear'])
  const second = key('Escape'); assert.equal(second.defaultPrevented, false); assert.equal(searches.length, 2)
  type('x'); key('Escape', { isComposing: true }); assert.equal(input.value, 'x')
  connection.disconnect(); window.happyDOM.abort()
})

test('Escape in a read-only or disabled field is left to the enclosing layer', (t) => {
  const { input, searches, key, window, connection } = fixture(t, { initial: 'seoul' })
  input.readOnly = true
  const readOnly = key('Escape'); assert.equal(readOnly.defaultPrevented, false, 'nothing was cleared, so Escape is not swallowed'); assert.equal(input.value, 'seoul')
  input.readOnly = false; input.disabled = true
  const disabled = key('Escape'); assert.equal(disabled.defaultPrevented, false); assert.deepEqual(searches, [])
  connection.disconnect(); window.happyDOM.abort()
})

test('configure changes the debounce and keeps the last query and a pending request', (t) => {
  const { input, connection, searches, listeners, type, tick, window } = fixture(t, { debounce: 100 })
  type('seoul'); tick(100); assert.deepEqual(searches, [['seoul', 'debounce']])
  type('seou'); connection.configure({ debounce: 300 }); tick(100); assert.deepEqual(searches.at(-1), ['seou', 'debounce'], 'the pending request is not lost')
  type('seoul'); tick(299); assert.equal(searches.length, 2, 'the next request waits for the new delay'); tick(1); assert.deepEqual(searches.at(-1), ['seoul', 'debounce'])
  connection.configure({ debounce: 50 }); type('busan'); tick(50); assert.deepEqual(searches.at(-1), ['busan', 'debounce'])
  assert.equal(connection.clear(), true); assert.deepEqual(searches.at(-1), ['', 'clear'], 'the last query survived every configure')
  type('daegu'); connection.configure({ debounce: undefined }); tick(1000); assert.equal(searches.length, 5, 'turning debounce off drops the pending request')
  assert.deepEqual(open(listeners), ['keydown']); connection.configure({ debounce: 20 }); assert.deepEqual(open(listeners), ['compositionend', 'input', 'keydown'])
  type('jeju'); tick(20); assert.deepEqual(searches.at(-1), ['jeju', 'debounce']); assert.ok(input)
  connection.disconnect(); connection.configure({ debounce: 5 }); assert.deepEqual(open(listeners), []); window.happyDOM.abort()
})

test('disconnect cancels the timer and removes every listener, idempotently', (t) => {
  const { connection, searches, listeners, type, key, tick, window } = fixture(t, { debounce: 100 })
  assert.deepEqual(open(listeners), ['compositionend', 'input', 'keydown'])
  type('late'); connection.disconnect(); connection.disconnect(); tick(1000)
  assert.deepEqual(searches, []); assert.deepEqual(open(listeners), [])
  type('after'); key('Enter'); assert.equal(connection.submit(), false); assert.deepEqual(searches, [])
  window.happyDOM.abort()
})

test('without a debounce only the keyboard listener is installed', (t) => {
  const { connection, listeners, window } = fixture(t)
  assert.deepEqual(open(listeners), ['keydown']); connection.disconnect(); window.happyDOM.abort()
})
