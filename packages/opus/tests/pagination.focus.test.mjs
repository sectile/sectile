import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/pagination' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, nextTick, ref } = await import('vue')
const { Pagination } = await import('@sectile/opus')

// Chromium runs its focus fixup when the focused element becomes natively disabled and moves the focus to the
// body; happy-dom keeps the element focused, so the fixup is applied the way the browser applies it.
const settle = async () => {
  await nextTick()
  await new Promise(resolve => setTimeout(resolve, 20))
  const focused = document.activeElement
  if (focused !== null && focused !== document.body && focused.disabled === true) focused.blur()
}

function mount(t, props = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const page = ref(props.page ?? 2)
  const changes = []
  const app = createApp({
    setup: () => () => h(Pagination, {
      total: 60, itemsPerPage: 20, modelValue: page.value, disabled: props.disabled,
      'onUpdate:modelValue': (value) => { changes.push(value); page.value = value },
    }),
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  const control = (name) => container.querySelector(`[data-pagination-control="${name}"]`)
  return { container, control, changes, page }
}

// Enter and Space activate a button that is not natively disabled by dispatching a click with no pointer detail.
const activate = (element) => element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))

for (const [pressed, page, reached] of [
  ['previous-page', 2, 1],
  ['next-page', 2, 3],
  ['first-page', 2, 1],
  ['last-page', 2, 3],
]) {
  test(`pressing ${pressed} to reach ${reached === 1 ? 'the first' : 'the last'} page keeps keyboard focus in the pagination`, async t => {
    const { container, control, changes } = mount(t, { page })
    await settle()
    const button = control(pressed)
    button.focus()
    assert.equal(document.activeElement, button)
    button.click()
    await settle()
    assert.deepEqual(changes, [reached])
    assert.notEqual(document.activeElement, document.body, 'focus does not fall to the page')
    assert.ok(container.contains(document.activeElement), 'focus stays inside the pagination')
    assert.equal(button.getAttribute('aria-disabled'), 'true', 'the control that has nowhere to go is unavailable')
    assert.equal(button.disabled, false, 'a native disabled attribute would drop keyboard focus to the page body')
  })
}

test('an unavailable boundary control ignores a click and Enter or Space activation', async t => {
  const { control, changes, page } = mount(t, { page: 1 })
  await settle()
  for (const name of ['first-page', 'previous-page']) {
    const button = control(name)
    assert.equal(button.getAttribute('aria-disabled'), 'true')
    assert.equal(button.disabled, false)
    button.focus()
    button.click()
    activate(button)
    activate(button)
    await settle()
    assert.equal(document.activeElement, button, 'an ignored activation leaves the focus where it was')
  }
  assert.deepEqual(changes, [], 'no page change event')
  assert.equal(page.value, 1)
  assert.equal(control('next-page').getAttribute('aria-disabled'), null)
})

test('a disabled pagination keeps every control natively disabled and unchanged', async t => {
  const { control, changes } = mount(t, { page: 2, disabled: true })
  await settle()
  for (const name of ['first-page', 'previous-page', 'next-page', 'last-page']) {
    const button = control(name)
    assert.equal(button.disabled, true)
    assert.equal(button.getAttribute('aria-disabled'), 'true')
    button.click()
  }
  const current = document.querySelector('[data-pagination-page="2"]')
  assert.equal(current.disabled, true)
  assert.deepEqual(changes, [])
})
