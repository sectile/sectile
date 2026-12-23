import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/confirm' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, shallowRef } = await import('vue')
const { AlertDialog, AppProvider, ConfirmProvider, useConfirm } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const dialog = () => document.querySelector('[role="alertdialog"][data-state="open"]')
const ask = title => ({ title, description: `About ${title}`, trigger: null })

function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
}

function provider(t, dialogSlot) {
  const out = { states: [] }
  mount(t, () => h(ConfirmProvider, null, {
    default: ({ confirm }) => { out.confirm = confirm },
    dialog: state => { out.state = state; out.states.push([state.open, state.request.title]); return dialogSlot(state) },
  }))
  return out
}
const controlled = ({ controller, request }) => h(AlertDialog, { controller, title: request.title })

test('the confirm slot controller opens for each request and follows accept, cancel and a close by the user', async t => {
  const out = provider(t, controlled)
  for (const [finish, expected] of [
    [() => out.state.accept(), true],
    [() => out.state.cancel(), false],
    [() => dialog().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })), false],
    [() => { void out.state.controller.close() }, false],
  ]) {
    const answer = out.confirm(ask(String(finish)))
    assert.equal(await out.confirm(ask('second')), false, 'one request at a time')
    await settle()
    assert.ok(dialog())
    finish()
    assert.equal(await answer, expected)
    await settle()
    assert.equal(dialog(), null)
  }
})

test('a request made while the dialog leaves waits for it and then shows its own text', async t => {
  const out = provider(t, controlled)
  const first = out.confirm(ask('first'))
  await settle()
  const seen = []
  const chained = first.then(() => out.confirm(ask('second')).then(answer => seen.push(answer)))
  out.state.accept()
  await settle()
  assert.match(dialog().textContent, /second/)
  assert.equal(seen.length, 0)
  out.state.accept()
  await chained
  assert.deepEqual(seen, [true])
})

test('a dialog that is loaded later opens for the waiting request, and one that disappears cancels it', async t => {
  const loaded = shallowRef(false)
  const out = provider(t, state => loaded.value ? controlled(state) : undefined)
  let answer
  void out.confirm(ask('late')).then(value => { answer = value })
  await settle()
  assert.equal(dialog(), null)
  assert.equal(answer, undefined)
  loaded.value = true
  await settle()
  assert.ok(dialog())
  loaded.value = false
  await settle()
  assert.equal(answer, false)
})

test('a dialog without the controller gets the open state and the next request at once', async t => {
  const out = provider(t, () => undefined)
  const first = out.confirm(ask('first'))
  await settle()
  assert.deepEqual(out.states.at(-1), [true, 'first'])
  out.state.accept()
  assert.equal(await first, true)
  void out.confirm(ask('second'))
  await settle()
  assert.deepEqual(out.states.at(-1), [true, 'second'])
})

test('the default dialog of AppProvider answers useConfirm', async t => {
  let confirm
  const Child = { setup() { ({ confirm } = useConfirm()); return () => null } }
  mount(t, () => h(AppProvider, { confirm: { acceptLabel: 'Yes', cancelLabel: 'No' } }, () => h(Child)))
  await settle()
  for (const [label, expected] of [['Yes', true], ['No', false]]) {
    const answer = confirm(ask('Leave'))
    await settle()
    assert.match(dialog().textContent, /About Leave/)
    ;[...dialog().querySelectorAll('button')].find(button => button.textContent.trim() === label).click()
    assert.equal(await answer, expected)
    await settle()
  }
})

test('a requester that is unmounted cancels its confirmation and closes the dialog', async t => {
  const shown = shallowRef(true)
  let confirm
  const Child = { setup() { ({ confirm } = useConfirm()); return () => null } }
  mount(t, () => h(AppProvider, null, () => shown.value ? h(Child) : undefined))
  await settle()
  const answer = confirm(ask('Leave'))
  await settle()
  assert.ok(dialog())
  shown.value = false
  assert.equal(await answer, false)
  await settle()
  assert.equal(dialog(), null)
  assert.equal(await confirm(ask('Again')), false)
})
