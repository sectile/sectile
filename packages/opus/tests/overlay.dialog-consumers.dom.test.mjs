import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/overlay' })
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
const { CommandPalette, Lightbox } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const panel = () => document.querySelector('[role="dialog"]')
const shown = () => !!panel() && !panel().hidden && panel().getAttribute('aria-hidden') !== 'true' && panel().dataset.state !== 'closed'
const buttonNamed = name => [...panel().querySelectorAll('button')].find(button =>
  button.getAttribute('aria-label') === name || button.textContent.trim().startsWith(name))
const key = (name, target = document.activeElement) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true }))
function pressOutside() {
  const init = { bubbles: true, cancelable: true, button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' }
  for (const type of ['pointerdown', 'pointerup']) document.body.dispatchEvent(new PointerEvent(type, init))
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }))
}

const items = ['one', 'two'].map(id => ({ id, kind: 'image', label: id, src: `/${id}.png`, alt: id }))
const groups = [{ id: 'view', label: 'View', items: [{ id: 'zoom', label: 'Zoom' }, { id: 'fit', label: 'Fit' }] }]
const families = {
  lightbox: { component: Lightbox, props: { items }, close: 'Close' },
  'command palette': { component: CommandPalette, props: { groups, shortcut: false }, close: 'Close' },
}

/** Renders a component with a log of its events in the order they arrive. */
async function mount(t, component, options = {}) {
  const log = []
  const instance = ref()
  const container = document.createElement('div')
  document.body.append(container)
  const { slots, onOpenChangeRequest, ...props } = options
  const app = createApp({
    render: () => h(component, {
      ref: instance,
      onOpenChangeRequest(details) {
        log.push(`request:${details.open ? 'open' : details.reason}`)
        onOpenChangeRequest?.(details)
      },
      'onUpdate:open': open => { log.push(`open:${open}`) },
      onAfterClose: () => { log.push('after-close') },
      onInvoke: item => { log.push(`invoke:${item.id}`) },
      ...(typeof props.props === 'function' ? props.props(log) : props),
    }, slots),
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return { log, instance, container }
}

/** A model that starts open, for a component whose open state the application owns. */
const opened = (family, log, open) => ({
  ...family.props, open: open.value, 'onUpdate:open': value => { log.push(`open:${value}`); open.value = value },
})

for (const [name, family] of Object.entries(families)) {
  const closings = {
    escape: () => key('Escape'),
    'interact-outside': pressOutside,
    'close-button': () => buttonNamed(family.close).click(),
  }
  for (const [reason, close] of Object.entries(closings)) {
    test(`${name}: ${reason} asks, then closes`, async t => {
      const open = ref(true)
      const { log } = await mount(t, family.component, { props: log => opened(family, log, open) })
      assert.equal(shown(), true)
      log.length = 0
      close()
      await settle(60)
      assert.deepEqual(log, [`request:${reason}`, 'open:false', 'after-close'])
      assert.equal(shown(), false)
    })

    test(`${name}: a refused ${reason} changes nothing`, async t => {
      const open = ref(true)
      const { log } = await mount(t, family.component, {
        props: log => ({ ...opened(family, log, open), onOpenChangeRequest(details) { log.push(details.reason); details.cancel() } }),
      })
      log.length = 0
      close()
      await settle(60)
      assert.deepEqual(log, [reason])
      assert.equal(shown(), true)
    })
  }

  test(`${name}: an application that ignores the change keeps it open`, async t => {
    const { log } = await mount(t, family.component, { ...family.props, open: true })
    log.length = 0
    key('Escape')
    await settle(60)
    assert.deepEqual(log, ['request:escape', 'open:false'])
    assert.equal(shown(), true)
  })

  test(`${name}: requestClose passes its reason, and the application's own close cannot be refused`, async t => {
    const open = ref(true)
    const refused = []
    const { instance } = await mount(t, family.component, {
      props: log => ({ ...opened(family, log, open), onOpenChangeRequest(details) { refused.push(details.reason); details.cancel() } }),
    })
    instance.value.requestClose('close-button')
    await settle()
    assert.equal(shown(), true)
    instance.value.requestClose()
    await settle(60)
    assert.deepEqual(refused, ['close-button', 'programmatic'])
    assert.equal(shown(), false)
  })

  test(`${name}: closeOnEscape and closeOnInteractOutside turn their input off`, async t => {
    const open = ref(true)
    const { log } = await mount(t, family.component, {
      props: log => ({ ...opened(family, log, open), closeOnEscape: false, closeOnInteractOutside: false }),
    })
    log.length = 0
    key('Escape')
    pressOutside()
    await settle(60)
    assert.deepEqual(log, [])
    assert.equal(shown(), true)
  })
}

test('lightbox: its title is the heading and the name of the viewer', async t => {
  await mount(t, Lightbox, { items, open: true, title: 'Garden' })
  assert.equal(panel().querySelector('[data-part="title"]').textContent, 'Garden')
  assert.equal(panel().getAttribute('aria-label'), 'Garden')
})

test('lightbox: the close control takes the first focus and its own label', async t => {
  await mount(t, Lightbox, { items, open: true, closeLabel: 'Dismiss' })
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Dismiss')
})

test('lightbox: without a close control the viewer takes the focus and Escape still closes', async t => {
  const open = ref(true)
  await mount(t, Lightbox, { props: log => ({ ...opened(families.lightbox, log, open), showClose: false }) })
  assert.equal(buttonNamed('Close'), undefined)
  assert.equal(document.activeElement === panel(), true)
  key('Escape')
  await settle(60)
  assert.equal(shown(), false)
})

test('lightbox: a thumbnail asks to open, and takes the focus back', async t => {
  let refuse = true
  const { log, container } = await mount(t, Lightbox, { items, onOpenChangeRequest(details) { if (refuse) details.cancel() } })
  const thumbnail = container.querySelectorAll('button')[1]
  thumbnail.focus()
  thumbnail.click()
  await settle()
  assert.deepEqual(log, ['request:open'])
  assert.equal(shown(), false)

  refuse = false
  thumbnail.click()
  await settle()
  assert.equal(shown(), true)
  assert.equal(panel().querySelector('img[alt="two"]') !== null, true)
  key('Escape')
  await settle(60)
  assert.equal(shown(), false)
  assert.equal(document.activeElement === thumbnail, true)
})

test('lightbox: a refused close keeps the open picture', async t => {
  await mount(t, Lightbox, { items, open: true, index: 1, onOpenChangeRequest: details => details.cancel() })
  key('Escape')
  await settle()
  assert.equal(panel().querySelector('img[alt="two"]') !== null, true)
})

test('command palette: choosing an item closes with select, and a refusal keeps the query', async t => {
  let refuse = true
  const query = ref('zo')
  const open = ref(true)
  const { log } = await mount(t, CommandPalette, {
    props: log => ({
      groups, shortcut: false, open: open.value, modelValue: query.value,
      'onUpdate:modelValue': value => { query.value = value },
      'onUpdate:open': value => { log.push(`open:${value}`); open.value = value },
      onOpenChangeRequest(details) { log.push(`request:${details.reason}`); if (refuse) details.cancel() },
    }),
  })
  log.length = 0
  panel().querySelector('[role="option"]').click()
  await settle()
  assert.deepEqual(log, ['invoke:zoom', 'request:select'])
  assert.equal(query.value, 'zo')
  assert.equal(shown(), true)

  refuse = false
  log.length = 0
  panel().querySelector('[role="option"]').click()
  await settle(60)
  assert.deepEqual(log, ['invoke:zoom', 'request:select', 'open:false', 'after-close'])
  assert.equal(query.value, '')
})

test('command palette: its shortcut asks to open', async t => {
  let refuse = true
  const { log } = await mount(t, CommandPalette, { groups, shortcut: 'Alt+K', onOpenChangeRequest(details) { if (refuse) details.cancel() } })
  // happy-dom has no `getModifierState`, which the shortcut listener expects of a key event.
  const press = () => document.body.dispatchEvent(Object.assign(
    new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', altKey: true, bubbles: true, cancelable: true }), { getModifierState: () => false },
  ))
  press()
  await settle()
  assert.deepEqual(log, ['request:open'])
  assert.equal(shown(), false)
  refuse = false
  press()
  await settle()
  assert.deepEqual(log, ['request:open', 'request:open', 'open:true'])
  assert.equal(shown(), true)
})

test('command palette: the close function of a custom footer asks like the built-in button', async t => {
  const { log } = await mount(t, CommandPalette, {
    groups, shortcut: false, defaultOpen: true, slots: { footer: ({ close }) => h('button', { onClick: () => close() }, 'Leave') },
  })
  log.length = 0
  buttonNamed('Leave').click()
  await settle(60)
  assert.deepEqual(log, ['request:close-button', 'open:false', 'after-close'])
})

test('command palette: the keys of the list act outside IME composition', async t => {
  const { log, container } = await mount(t, CommandPalette, { groups, inline: true })
  const field = container.querySelector('[role="combobox"]')
  const highlighted = () => document.getElementById(field.getAttribute('aria-activedescendant')).textContent
  function press(name, options = {}) {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
    for (const [property, value] of Object.entries(options)) Object.defineProperty(event, property, { value })
    field.dispatchEvent(event)
    return event.defaultPrevented
  }

  assert.equal(highlighted(), 'Zoom')
  assert.equal(press('ArrowDown', { isComposing: true }), false)
  await settle()
  assert.equal(highlighted(), 'Zoom')
  assert.equal(press('ArrowDown'), true)
  await settle()
  assert.equal(highlighted(), 'Fit')
  assert.equal(press('Enter', { isComposing: true }), false)
  assert.equal(press('Enter', { keyCode: 229 }), false)
  assert.deepEqual(log, [])
  assert.equal(press('Enter'), true)
  assert.deepEqual(log, ['invoke:fit'])
})

test('command palette: its label names the dialog and the search field, and shows in the empty field', async t => {
  await mount(t, CommandPalette, { groups, shortcut: false, defaultOpen: true, label: 'Search the site' })
  const field = panel().querySelector('[role="combobox"]')
  assert.equal(panel().getAttribute('aria-label'), 'Search the site')
  assert.equal(field.getAttribute('aria-label'), 'Search the site')
  assert.equal(field.placeholder, 'Search the site')
})

test('command palette: inline, it is part of the page and has nothing to close', async t => {
  const { log, instance, container } = await mount(t, CommandPalette, { groups, inline: true })
  assert.equal(panel(), null)
  container.querySelector('[role="option"]').click()
  instance.value.requestClose()
  await settle()
  assert.deepEqual(log, ['invoke:zoom'])
  assert.equal([...container.querySelectorAll('button')].some(button => button.textContent.includes('Close')), false)
})
