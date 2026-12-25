import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createAsyncContent, getAsyncContentAttributes, getContentView } from '../.verification-dist/async-content.js'
import { lendFocus, watchFocusLoss } from '../.verification-dist/internal/focus-loss.js'

const texts = { loading: 'loading', loaded: 'loaded', empty: 'empty', error: 'error' }
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const holds = (document, element) => document.activeElement === element

function mount(status, data) {
  const window = new Window()
  const { document } = window
  const root = document.createElement('section')
  document.body.append(root)
  const connection = createAsyncContent({ root, view: getContentView({ status, data }), texts, announceAfterMs: 30 })
  const show = (status, data) => connection.update(getContentView({ status, data }))
  return { window, document, root, connection, show, said: () => document.querySelector('[role="status"]').textContent }
}

test('DOM async content: a wait is told once it lasts, and only then its end', async () => {
  const { connection, show, said } = mount('pending')
  await wait(10)
  show('ready', ['a'])
  await wait(150)
  assert.equal(said(), '', 'a load that ends within a moment says nothing')
  show('pending')
  await wait(160)
  assert.equal(said(), 'loading')
  show('ready', ['a'])
  await wait(130)
  assert.equal(said(), 'loaded')
  connection.disconnect()
})

test('DOM async content: a failure and an empty answer are told, and a retry takes the failure back', async () => {
  const { connection, show, said } = mount('ready', ['a'])
  await wait(130)
  assert.equal(said(), '', 'content that is there from the start is read in its place')
  show('pending', ['a'])
  show('failed', ['a'])
  await wait(130)
  assert.equal(said(), 'error')
  show('pending', ['a'])
  assert.equal(said(), '')
  show('ready', [])
  await wait(130)
  assert.equal(said(), 'empty')
  connection.disconnect()
})

test('DOM async content: it leaves nothing behind', async () => {
  const { document, connection, show } = mount('pending')
  connection.disconnect()
  connection.disconnect()
  show('failed')
  await wait(150)
  assert.equal(document.querySelectorAll('[role="status"]').length, 0)
})

test('DOM async content: focus on a control that leaves with its state moves to the region', async () => {
  const { document, root, connection } = mount('failed')
  const notice = document.createElement('div')
  const retry = document.createElement('button')
  notice.append(retry)
  root.append(notice)
  retry.focus()
  // Firefox takes the focus of a removed element without any event.
  notice.remove()
  await wait(5)
  assert.equal(holds(document, root), true)
  assert.equal(root.getAttribute('tabindex'), '-1')
  root.blur()
  assert.equal(root.hasAttribute('tabindex'), false)
  connection.disconnect()
})

test('DOM async content: attributes tell what the region shows', () => {
  const of = (status, data) => getAsyncContentAttributes(getContentView({ status, data }))
  assert.deepEqual([of('pending')['data-notice'], of('pending')['aria-busy'], of('pending')['data-content']], ['loading', 'true', undefined])
  assert.deepEqual([of('failed', ['a'])['data-notice'], of('failed', ['a'])['aria-busy'], of('failed', ['a'])['data-content']], ['error', undefined, ''])
})

test('DOM focus loss: inside a shadow tree, a change beside the focused element is no loss', async () => {
  const { document } = new Window()
  const host = document.createElement('div')
  document.body.append(host)
  const root = document.createElement('div')
  host.attachShadow({ mode: 'open' }).append(root)
  const button = document.createElement('button'), row = document.createElement('div')
  root.append(button, row)
  const told = []
  const stop = watchFocusLoss(root, { place: () => 'button', lost: (place, removed) => told.push([place, removed]) })
  button.focus()
  assert.notEqual(document.activeElement, button, 'the document only names the host')
  row.remove()
  await wait(5)
  assert.deepEqual(told, [])
  button.remove()
  await wait(5)
  assert.deepEqual(told, [['button', true]])
  stop()
})

test('DOM focus loss: a removal, a move and a leave are told apart, and nothing is watched without focus', async () => {
  const window = new Window()
  const { document } = window
  const root = document.createElement('div')
  const first = document.createElement('button')
  const second = document.createElement('button')
  const outside = document.createElement('button')
  root.append(first, second)
  document.body.append(root, outside)
  const told = []
  const stop = watchFocusLoss(root, { place: (element) => (element === first ? 'first' : 'second'), lost: (place, removed) => told.push([place, removed]) })
  first.focus()
  second.focus()
  await wait(5)
  assert.deepEqual(told, [], 'focus that moved on is not lost')
  second.blur()
  await wait(5)
  assert.deepEqual(told.splice(0), [['second', false]])
  second.remove()
  await wait(5)
  assert.deepEqual(told, [], 'a removal without focus is none of its business')
  first.focus()
  first.remove()
  await wait(5)
  assert.deepEqual(told.splice(0), [['first', true]])
  stop()
  root.append(first)
  first.focus()
  first.remove()
  await wait(5)
  assert.deepEqual(told, [])
  outside.focus()
  lendFocus(outside)
  assert.equal(outside.getAttribute('tabindex'), '-1')
})
