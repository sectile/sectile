import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/guide' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
})
Object.defineProperties(window.document.documentElement, { clientWidth: { value: 1024 }, clientHeight: { value: 768 } })
const { createApp, h, nextTick, shallowRef } = await import('vue')
const { useScrollSpy } = await import('@sectile/opus')

const box = (top, height, width = 300) => ({ x: 0, y: top, left: 0, top, right: width, bottom: top + height, width, height })

function scrollport(t) {
  const frames = new Map()
  let nextFrame = 0
  window.requestAnimationFrame = callback => { frames.set(++nextFrame, callback); return nextFrame }
  window.cancelAnimationFrame = id => frames.delete(id)
  const root = document.createElement('div')
  let scrollTop = 0
  Object.defineProperties(root, {
    scrollTop: { get: () => scrollTop, set: value => { scrollTop = value } },
    clientWidth: { value: 300 }, clientHeight: { value: 400 }, offsetWidth: { value: 300 }, offsetHeight: { value: 400 },
    scrollHeight: { value: 1300 },
  })
  root.getBoundingClientRect = () => box(0, 400)
  root.scrollTo = ({ top }) => { scrollTop = top; root.dispatchEvent(new window.Event('scroll')) }
  for (const [label, position] of [['Intro', 0], ['Usage', 400], ['API', 800], ['Notes', 1200]]) {
    const heading = document.createElement('h2')
    heading.id = label.toLowerCase()
    heading.textContent = label
    heading.getBoundingClientRect = () => box(position - scrollTop, 20)
    heading.getClientRects = () => [heading.getBoundingClientRect()]
    root.append(heading)
  }
  const container = document.createElement('div')
  document.body.append(container, root)
  t.after(() => { container.remove(); root.remove() })
  return {
    root, container,
    run() { const current = [...frames.values()]; frames.clear(); for (const callback of current) callback(0) },
    scroll(top) { scrollTop = top; root.dispatchEvent(new window.Event('scroll')); this.run() },
  }
}

function mount(t, port, options = {}) {
  const changes = []
  let spy
  const root = shallowRef(null)
  const app = createApp({ setup() {
    spy = useScrollSpy({ root, onActiveIdChange: change => changes.push(change), ...options })
    return () => h('span')
  } })
  app.mount(port.container)
  t.after(() => app.unmount())
  return { spy, changes, async attach() { root.value = port.root; await nextTick(); port.run() } }
}

test('scroll spy reads the active section and its progress from the native owner', async t => {
  const port = scrollport(t)
  const { spy, changes, attach } = mount(t, port)
  assert.equal(spy.activeId.value, null)
  await attach()
  assert.deepEqual(spy.headings.value.map(({ id, label }) => [id, label]), [['intro', 'Intro'], ['usage', 'Usage'], ['api', 'API'], ['notes', 'Notes']])
  assert.deepEqual([spy.activeId.value, spy.sectionProgress.value], ['intro', 0])
  port.scroll(200)
  assert.deepEqual([spy.activeId.value, spy.sectionProgress.value], ['intro', 0.5])
  port.scroll(900)
  assert.equal(spy.activeId.value, 'notes')
  await nextTick()

  assert.equal(spy.scrollToSection('usage'), true)
  port.run()
  await nextTick()
  assert.deepEqual([port.root.scrollTop, spy.activeId.value, spy.sectionProgress.value], [400, 'usage', 0])
  assert.deepEqual(changes.at(-1), { previous: 'notes', current: 'usage', reason: 'target' })
  assert.equal(spy.scrollToSection('missing'), false)
})

test('scroll spy reports the scrollport extent in section units', async t => {
  const port = scrollport(t)
  const { spy, attach } = mount(t, port)
  assert.equal(spy.visibleRange.value, undefined)
  await attach()
  // Each section is one scrollport tall, so the extent moves by half a section per 200 pixels.
  assert.deepEqual(spy.visibleRange.value, { start: 0, end: 1 })
  port.scroll(200)
  assert.deepEqual(spy.visibleRange.value, { start: 0.5, end: 1.5 })
  port.scroll(600)
  assert.deepEqual(spy.visibleRange.value, { start: 1.5, end: 2.5 })
})

test('scroll spy holds a chosen section while it stays in view', async t => {
  const port = scrollport(t)
  const { spy, changes, attach } = mount(t, port)
  await attach()
  port.scroll(900)
  assert.equal(spy.activeId.value, 'notes')
  await nextTick()
  // The article end selects Notes, but API is visible and was chosen from the outline.
  spy.markTarget('api')
  assert.deepEqual([spy.activeId.value, spy.sectionProgress.value], ['api', 0.5])
  await nextTick()
  assert.deepEqual(changes.at(-1), { previous: 'notes', current: 'api', reason: 'target' })
  port.scroll(300)
  await nextTick()
  assert.equal(spy.activeId.value, 'intro')
  port.scroll(900)
  assert.equal(spy.activeId.value, 'notes')
})

test('scroll spy holds the section named by the URL hash', async t => {
  const port = scrollport(t)
  const { spy, attach } = mount(t, port, { trackHash: true })
  await attach()
  port.scroll(900)
  window.location.hash = '#api'
  window.dispatchEvent(new window.Event('hashchange'))
  assert.equal(spy.activeId.value, 'api')
})
