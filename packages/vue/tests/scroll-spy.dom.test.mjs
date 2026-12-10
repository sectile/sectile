import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'https://sectile.test/' })
const { document } = window
Object.assign(globalThis, { window, document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement })
const { createApp, nextTick, shallowRef } = await import('vue')
const { useScrollSpy } = await import('../.verification-dist/scroll-spy.js')

test('Vue ScrollSpy waits for its requested root and retires the outline before reconnecting', async () => {
  const container = document.createElement('div')
  const root = document.createElement('div')
  const article = document.createElement('article')
  const heading = document.createElement('h2')
  heading.textContent = 'Overview'
  document.body.append(container, root)
  root.append(article)
  article.append(heading)
  const rect = height => new window.DOMRect(0, 0, 240, height)
  Object.defineProperties(document.documentElement, {
    clientWidth: { value: 240 }, clientHeight: { value: 240 },
  })
  root.getBoundingClientRect = () => rect(120)
  article.getBoundingClientRect = () => rect(240)
  heading.getBoundingClientRect = () => rect(24)
  heading.getClientRects = () => [rect(24)]
  Object.defineProperties(root, {
    clientWidth: { value: 240 }, clientHeight: { value: 120 }, scrollHeight: { value: 240 },
  })

  const content = shallowRef(article)
  const scrollRoot = shallowRef(null)
  const active = shallowRef(true)
  let outline
  const app = createApp({ setup() {
    outline = useScrollSpy({ id: 'outline', content, scrollRoot, active })
    return () => null
  } })
  app.mount(container)
  const navigate = outline.scrollToHeading
  try {
    assert.equal(outline.snapshot.value, undefined)
    assert.equal(navigate('outline-heading-1').error.code, 'dom.scroll-spy-disposed')
    scrollRoot.value = root
    await nextTick()
    assert.equal(outline.activeHeading.value?.label, 'Overview')
    assert.equal(outline.activeProgress.value, 0)
    assert.equal(navigate(heading.id).value, true)
    active.value = false
    assert.equal(outline.snapshot.value, undefined)
    assert.equal(heading.id, '')
    active.value = true
    await nextTick()
    assert.equal(outline.activeHeading.value?.id, heading.id)
    assert.equal(navigate(heading.id).value, true)
  } finally {
    app.unmount()
    root.remove()
    container.remove()
  }
  assert.equal(heading.id, '')
  assert.equal(outline.activeHeading.value, undefined)
  assert.equal(navigate('outline-heading-1').error.code, 'dom.scroll-spy-disposed')
})

test('Vue ScrollSpy forwards a section selector to the native owner', async () => {
  const container = document.createElement('div')
  const article = document.createElement('article')
  const section = document.createElement('section')
  section.id = 'summary'
  section.setAttribute('aria-label', 'Summary')
  section.textContent = 'Body text'
  document.body.append(container, article)
  article.append(section)
  const rect = height => new window.DOMRect(0, 0, 240, height)
  article.getBoundingClientRect = () => rect(240)
  section.getBoundingClientRect = () => rect(120)
  section.getClientRects = () => [rect(120)]
  let outline
  const app = createApp({ setup() {
    outline = useScrollSpy({ id: 'sections', content: shallowRef(article), selector: 'section[id]' })
    return () => null
  } })
  app.mount(container)
  try {
    await nextTick()
    assert.deepEqual(outline.snapshot.value?.headings.map(({ id, label }) => [id, label]), [['summary', 'Summary']])
    assert.equal(outline.activeHeading.value?.id, 'summary')
  } finally {
    app.unmount()
    article.remove()
    container.remove()
  }
})
