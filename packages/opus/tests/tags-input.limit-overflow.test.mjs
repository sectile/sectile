import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/tags' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, SVGElement: window.SVGElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: callback => setTimeout(() => callback(performance.now()), 0),
})
const { createApp, h, nextTick, ref } = await import('vue')
const { TagsInput } = await import('@sectile/opus')

const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

async function mount(t, props) {
  const tags = ref(['alpha'])
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(TagsInput, { modelValue: tags.value, 'onUpdate:modelValue': value => { tags.value = value }, label: 'Skills', ...props }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await drain()
  return { tags, root: container.querySelector('.opus-tags-input'), container }
}

test('a full tags input closes its input and shows the count in its place', async t => {
  const { tags, root, container } = await mount(t, { maxTags: 2 })
  assert.equal(root.hasAttribute('data-full'), false)
  assert.equal(container.querySelector('.opus-tags-input__limit'), null)

  tags.value = ['alpha', 'beta']
  await drain()
  assert.equal(root.hasAttribute('data-full'), true)
  assert.equal(container.querySelector('.opus-tags-input__limit')?.textContent, '2 / 2')

  const input = container.querySelector('[data-scope="tags-input"][data-part="input"]')
  assert.equal(input.getAttribute('aria-disabled'), 'true')
  const typing = new window.Event('beforeinput', { cancelable: true, bubbles: true })
  input.dispatchEvent(typing)
  assert.equal(typing.defaultPrevented, true)

  tags.value = ['alpha']
  await drain()
  assert.equal(root.hasAttribute('data-full'), false)
  assert.equal(container.querySelector('.opus-tags-input__limit'), null)
  const open = new window.Event('beforeinput', { cancelable: true, bubbles: true })
  input.dispatchEvent(open)
  assert.equal(open.defaultPrevented, false)
})

test('overflow chooses between wrapping and a single scrolling row', async t => {
  const wrapped = await mount(t, {})
  assert.equal(wrapped.root.getAttribute('data-overflow'), 'wrap')
  const scrolled = await mount(t, { overflow: 'scroll' })
  assert.equal(scrolled.root.getAttribute('data-overflow'), 'scroll')
})

test('a read-only full input shows no count', async t => {
  const { root, container } = await mount(t, { maxTags: 1, readonly: true })
  assert.equal(root.hasAttribute('data-full'), true)
  assert.equal(container.querySelector('.opus-tags-input__limit'), null)
})
