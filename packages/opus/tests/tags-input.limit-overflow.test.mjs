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
  const change = inputType => new window.InputEvent('beforeinput', { cancelable: true, bubbles: true, inputType })
  // A text that was there before the last tag came can still be taken away, and stays in view until then.
  assert.equal(root.hasAttribute('data-draft'), false)
  input.value = 'gam'
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  await drain()
  assert.deepEqual([root.hasAttribute('data-draft'), input.hasAttribute('aria-disabled')], [true, false])
  for (const inputType of ['deleteContentBackward', 'deleteByCut', 'historyUndo']) {
    const taking = change(inputType)
    input.dispatchEvent(taking)
    assert.equal(taking.defaultPrevented, false, inputType)
  }
  await drain()
  assert.equal(root.hasAttribute('data-opus-nudge'), false)
  const typing = change('insertText')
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

test('a tags input says which tags came and went, and only what their owner took', async t => {
  let takes = true
  const { tags, container } = await mount(t, {
    splitPaste: true, removeLabel: undefined, 'onUpdate:modelValue': (value) => { if (takes) tags.value = value },
  })
  const status = container.querySelector('[role="status"]'), input = container.querySelector('[data-part="input"]')
  const type = async (value) => {
    input.value = value
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText' }))
    await drain()
  }
  const paste = async (text) => {
    const event = new window.Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
    input.dispatchEvent(event)
    await drain()
  }
  assert.equal(status.textContent, '')
  await type('beta,')
  assert.deepEqual([tags.value, status.textContent], [['alpha', 'beta'], 'Added beta.'])
  container.querySelector('[data-part="item-delete"]').click()
  await drain()
  assert.equal(status.textContent, 'Removed alpha.')
  await paste('beta, gamma, delta')
  assert.equal(status.textContent, 'Added 2 tags. Skipped 1 tag.')
  await paste('gamma, delta')
  assert.equal(status.textContent, 'Skipped 2 tags.')
  takes = false
  await type('epsilon,')
  assert.deepEqual([tags.value, status.textContent], [['beta', 'gamma', 'delta'], ''])
})

test('the announcement of a change is for assistive technology and draws no line', async () => {
  const css = await readFile(new URL('../src/styles/tags-input.css', import.meta.url), 'utf8')
  const rule = css.match(/\.opus-tags-input__announcement\s*\{([^}]*)\}/)?.[1] ?? ''
  assert.match(rule, /clip-path:\s*inset\(50%\)/)
  assert.doesNotMatch(css, /\.opus-tags-input__announcement:empty/)
})
