import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/menu' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, nextTick } = await import('vue')
const { MenuButton, MenuButtonContent, MenuButtonTrigger, MenuItem } = await import('@sectile/opus')

async function mount(content) {
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(MenuButton, { items: [{ id: 'a', parentID: null }], label: 'Actions', defaultOpen: true, position: false }, {
    default: () => [h(MenuButtonTrigger), content()],
  }) })
  app.mount(host)
  await nextTick(); await nextTick()
  return { close() { app.unmount(); host.remove(); document.body.replaceChildren() } }
}

test('items composed straight into Content sit in the menu list inside the animated frame', async () => {
  const fixture = await mount(() => h(MenuButtonContent, null, () => h(MenuItem, { value: 'a' }, () => 'Alpha')))
  try {
    const list = document.querySelector('[role="menu"]')
    assert.equal(list.dataset.part, 'list')
    assert.equal(list.getAttribute('aria-label'), 'Actions')
    assert.equal(list.parentElement.classList.contains('opus-overlay-part-frame'), true)
    assert.equal(document.querySelector('[role="menuitem"]').parentElement, list)
    assert.equal(document.querySelector('[data-part="trigger"]').getAttribute('aria-controls'), list.id)
  } finally { fixture.close() }
})

test('with asChild the borrowed element is the list, inside a plain surface', async () => {
  const fixture = await mount(() => h(MenuButtonContent, { asChild: true }, {
    default: () => h('ul', { class: 'mine' }, [h(MenuItem, { value: 'a', as: 'li' }, () => 'Alpha')]),
  }))
  try {
    const list = document.querySelector('[role="menu"]')
    assert.deepEqual([list.localName, list.classList.contains('mine'), list.dataset.part], ['ul', true, 'list'])
    assert.equal(list.parentElement.dataset.part, 'content')
    assert.equal(list.parentElement.getAttribute('role'), null)
  } finally { fixture.close() }
})
