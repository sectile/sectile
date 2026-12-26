import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/navigation' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, UIEvent: window.UIEvent,
  KeyboardEvent: window.KeyboardEvent, MouseEvent: window.MouseEvent, MutationObserver: window.MutationObserver,
  ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent, getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h, ref } = await import('vue')
const { NavigationMenu } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const branch = (id, ...children) => ({ id, label: id, children: children.map(child => ({ id: child, label: child, href: `#${child}` })) })
const items = [branch('Products', 'Parts', 'Tools'), branch('Company', 'About')]
const panel = () => document.querySelector('[role="dialog"]')
const shown = () => panel()?.dataset.state === 'open'
const key = (name, target = document.activeElement) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true }))
const press = (target, detail = 1) => {
  target.focus()
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail }))
}

async function mount(t, accept = () => true) {
  const container = document.createElement('div')
  const after = document.createElement('button')
  document.body.append(container, after)
  const open = ref(false), log = [], invoked = []
  const app = createApp({
    render: () => h(NavigationMenu, {
      presentation: 'popover', items, 'aria-label': 'Site', open: open.value,
      'onUpdate:open': value => { log.push(value); if (accept(value)) open.value = value },
      onInvoke: id => { invoked.push(id) },
    }),
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove(); after.remove() })
  await settle()
  const trigger = name => [...container.querySelectorAll('button')].find(button => button.textContent.trim() === name)
  const expanded = () => items.map(({ id }) => trigger(id).getAttribute('aria-expanded'))
  return { after, trigger, log, invoked, open, expanded }
}

test('navigation popover: the triggers show the open state that the application holds', async t => {
  let accepted = false
  const { trigger, log, open, expanded } = await mount(t, () => accepted)
  press(trigger('Company'))
  await settle()
  assert.deepEqual([shown(), expanded(), log], [false, ['false', 'false'], [true]], 'a refused opening')

  open.value = true
  await settle()
  assert.deepEqual([shown(), expanded()], [true, ['false', 'true']], 'the branch that was asked for last')
  press(trigger('Company'))
  await settle()
  assert.deepEqual([shown(), expanded(), log], [true, ['false', 'true'], [true, false]], 'a refused closing')
  open.value = false
  await settle()
  accepted = true
  press(trigger('Products'))
  await settle()
  assert.deepEqual([shown(), expanded()], [true, ['true', 'false']])
})

test('navigation popover: an application that opens it shows the first branch and marks its trigger', async t => {
  const { open, expanded } = await mount(t)
  open.value = true
  await settle()
  assert.deepEqual([shown(), expanded()], [true, ['true', 'false']])
  assert.match(panel().textContent, /Tools/u)
})

test('navigation popover: a key opening focuses the first link and Escape returns to the trigger', async t => {
  const { trigger, log } = await mount(t)
  trigger('Products').focus()
  key('ArrowDown')
  await settle()
  assert.equal(document.activeElement.textContent.trim(), 'Parts')
  key('Escape')
  await settle()
  assert.equal(shown(), false)
  assert.ok(document.activeElement === trigger('Products'))
  assert.deepEqual(log, [true, false])
})

test('navigation popover: a pointer press keeps the focus on the trigger, and another trigger moves the popup', async t => {
  const { trigger, log } = await mount(t)
  press(trigger('Products'))
  await settle()
  assert.ok(document.activeElement === trigger('Products'))
  press(trigger('Company'))
  await settle()
  assert.equal(shown(), true)
  assert.match(panel().textContent, /About/u)
  assert.deepEqual(log, [true])
  press(trigger('Company'))
  await settle()
  assert.equal(shown(), false)
})

test('navigation popover: focus that leaves for the page closes it and stays there', async t => {
  const { after, trigger, log } = await mount(t)
  trigger('Products').focus()
  key('ArrowDown')
  await settle()
  after.focus()
  await settle()
  assert.equal(shown(), false)
  assert.ok(document.activeElement === after)
  assert.deepEqual(log, [true, false])
})

test('navigation popover: following a link closes once and reports it', async t => {
  const { trigger, log, invoked } = await mount(t)
  press(trigger('Products'))
  await settle()
  press([...panel().querySelectorAll('a')].find(link => link.textContent.trim() === 'Tools'))
  await settle()
  assert.equal(shown(), false)
  assert.deepEqual(log, [true, false])
  assert.deepEqual(invoked, ['Tools'])
})
