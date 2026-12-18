import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

test('a full tags input closes its input and nudges the field when typing is refused', async t => {
  const { tags, root, container } = await mount(t, { maxTags: 2 })
  assert.equal(root.hasAttribute('data-full'), false)
  // No count or other text is drawn for the limit.
  assert.equal(container.querySelector('.opus-tags-input__limit'), null)

  tags.value = ['alpha', 'beta']
  await drain()
  assert.equal(root.hasAttribute('data-full'), true)
  assert.equal(container.querySelector('.opus-tags-input__limit'), null)
  assert.equal(root.hasAttribute('data-opus-nudge'), false)

  const input = container.querySelector('[data-scope="tags-input"][data-part="input"]')
  assert.equal(input.getAttribute('aria-disabled'), 'true')
  const typing = new window.Event('beforeinput', { cancelable: true, bubbles: true })
  input.dispatchEvent(typing)
  assert.equal(typing.defaultPrevented, true)
  await drain()
  assert.equal(root.hasAttribute('data-opus-nudge'), true)

  // The nudge ends with its animation and can be triggered again.
  root.dispatchEvent(new window.Event('animationend'))
  await drain()
  assert.equal(root.hasAttribute('data-opus-nudge'), false)

  tags.value = ['alpha']
  await drain()
  assert.equal(root.hasAttribute('data-full'), false)
  const open = new window.Event('beforeinput', { cancelable: true, bubbles: true })
  input.dispatchEvent(open)
  assert.equal(open.defaultPrevented, false)
  await drain()
  assert.equal(root.hasAttribute('data-opus-nudge'), false)
})

test('the nudge motion is one shared rule, not a component style', async () => {
  const shared = await readFile(new URL('../src/styles/interaction.css', import.meta.url), 'utf8')
  assert.match(shared, /\[data-opus-nudge\]\s*\{/)
  assert.match(shared, /@keyframes opus-nudge\b/)
  const tags = await readFile(new URL('../src/styles/tags-input.css', import.meta.url), 'utf8')
  assert.doesNotMatch(tags, /nudge/)
})

test('overflow chooses between wrapping and a single scrolling row', async t => {
  const wrapped = await mount(t, {})
  assert.equal(wrapped.root.getAttribute('data-overflow'), 'wrap')
  const scrolled = await mount(t, { overflow: 'scroll' })
  assert.equal(scrolled.root.getAttribute('data-overflow'), 'scroll')
})

test('the paste result is announced to assistive technology without drawing a line', async () => {
  const css = await readFile(new URL('../src/styles/tags-input.css', import.meta.url), 'utf8')
  const rule = css.match(/\.opus-tags-input__announcement\s*\{([^}]*)\}/)?.[1] ?? ''
  assert.match(rule, /clip-path:\s*inset\(50%\)/)
  assert.doesNotMatch(css, /\.opus-tags-input__announcement:empty/)
})
