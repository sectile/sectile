import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/motion' })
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

// Vue measures each child twice per update, before and after the patch. The stub reports every chip 40px further
// along on the second measure, which is how a reflow looks to it: the chips moved and nothing else changed.
const measures = new WeakMap()
window.HTMLElement.prototype.getBoundingClientRect = function () {
  const count = measures.get(this) ?? 0
  measures.set(this, count + 1)
  const left = Array.prototype.indexOf.call(this.parentElement?.children ?? [], this) * 20 + (count % 2) * 40
  return { left, top: 0, right: left + 10, bottom: 10, width: 10, height: 10, x: left, y: 0, toJSON() {} }
}
const style = document.createElement('style')
style.textContent = '.opus-tag-move { transition-property: transform; transition-duration: 1s; }'
document.head.append(style)

async function mount(t) {
  const tags = ref(['alpha', 'beta', 'gamma'])
  const tick = ref(false)
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    // Toggling readonly re-renders the chips without touching their keys.
    render: () => h(TagsInput, {
      modelValue: tags.value, readonly: tick.value, 'aria-label': 'Topics',
      'onUpdate:modelValue': value => { tags.value = [...value] },
    }),
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await drain()
  const moved = () => [...container.querySelectorAll('.opus-tags-input__chip')]
    .filter(chip => chip.classList.contains('opus-tag-move')).length
  // A removed chip stays in the document until its leave transition ends, which never happens here.
  const chips = () => [...container.querySelectorAll('.opus-tags-input__chip')]
    .filter(chip => !chip.classList.contains('opus-tag-leave-active')).length
  return { tags, tick, moved, chips }
}

test('chips that a reflow moved do not animate to their new position', async t => {
  const view = await mount(t)
  assert.equal(view.chips(), 3)
  view.tick.value = true
  await drain()
  assert.equal(view.moved(), 0)
})

test('chips that a removal moved still animate', async t => {
  const view = await mount(t)
  view.tags.value = ['alpha', 'gamma']
  await drain()
  assert.equal(view.chips(), 2)
  assert.ok(view.moved() > 0)
})

test('a removed chip is pinned where it was, so the chips after it can move at once', async t => {
  // Pinning reads each box through the element scale, which needs a layout size.
  for (const property of ['offsetWidth', 'offsetHeight']) {
    Object.defineProperty(window.HTMLElement.prototype, property, { configurable: true, get: () => 10 })
  }
  const view = await mount(t)
  view.tags.value = ['alpha', 'gamma']
  await drain()
  const leaving = document.querySelector('.opus-tag-leave-active')
  assert.ok(leaving)
  assert.equal(leaving.textContent.includes('beta'), true)
  assert.notEqual(leaving.style.left, '')
  assert.notEqual(leaving.style.top, '')
  assert.notEqual(leaving.style.width, '')
  // The group shrinks to nothing when the last chip leaves; 100% of that must not squeeze the chip.
  assert.equal(leaving.style.maxWidth, 'none')
})

test('a fractional layout size is no scale, so a pinned box keeps its measured size', async () => {
  const { readElementScale, clientRectToLocal } = await import('../src/utils/element-geometry.ts')
  // offsetWidth rounds 154.4 down to 154; the box must not be resized by 154.4 / 154.
  const scale = readElementScale({ offsetWidth: 154, offsetHeight: 38 }, { width: 154.4, height: 38 })
  assert.deepEqual(scale, { x: 1, y: 1 })
  const local = clientRectToLocal({ left: 0, top: 0, scale }, { left: 87.5, top: 0, width: 66.8125, height: 38 })
  assert.equal(local.width, 66.8125)
  // A real scale stays a scale.
  assert.deepEqual(readElementScale({ offsetWidth: 200, offsetHeight: 100 }, { width: 100, height: 50 }), { x: 0.5, y: 0.5 })
})

test('only the ordered group measures moves in the Opus components', async () => {
  const root = new URL('../src/', import.meta.url)
  const offenders = []
  const visit = async directory => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const location = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
      if (entry.isDirectory()) await visit(location)
      else if (entry.name.endsWith('.vue') && /<TransitionGroup\b/.test(await readFile(location, 'utf8'))) {
        offenders.push(location.pathname.slice(root.pathname.length))
      }
    }
  }
  await visit(root)
  // The reorder group keeps move transitions to its drag preview in CSS, so it is the one direct user.
  assert.deepEqual(offenders, ['components/reorder/UIReorderGroup.vue'])
})
