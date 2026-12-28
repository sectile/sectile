import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/later' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, SVGElement: window.SVGElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent, PointerEvent: window.PointerEvent,
  MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: callback => setTimeout(() => callback(performance.now()), 0),
  cancelAnimationFrame: handle => clearTimeout(handle),
})
const { createApp, createSSRApp, h, nextTick, ref } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { laterPart } = await import('../dist/components/shared/later-part.js')
const { Tabs, TagsInput } = await import('@sectile/opus')

const turn = () => new Promise(resolve => setTimeout(resolve, 0))
const drain = async () => { for (let count = 0; count < 6; count++) await nextTick(); await turn() }
async function until(found, what) {
  for (const limit = performance.now() + 5_000; performance.now() < limit;) {
    if (found()) return
    await turn()
  }
  assert.fail(`${what} did not come`)
}

/** Mounts or hydrates `render`, and collects what Vue warns about and what reaches the error handler. */
function start(t, render, { create = createApp, markup = '' } = {}) {
  const host = document.createElement('main')
  host.innerHTML = markup
  document.body.append(host)
  const app = create({ render })
  const [warnings, errors] = [[], []]
  app.config.warnHandler = message => { warnings.push(message) }
  app.config.errorHandler = error => { errors.push(error.message) }
  app.mount(host)
  let mounted = true
  const unmount = () => { if (mounted) app.unmount(); mounted = false; host.remove() }
  t.after(unmount)
  return { host, warnings, errors, unmount }
}

/** A part that comes when the test says so. Both faces have two buttons and what the slot gives. */
function controlled() {
  let settle
  let loads = 0
  const answer = new Promise((resolve, reject) => { settle = { resolve, reject } })
  const face = tag => (_, { attrs, slots }) => h(tag, attrs, [h('button', 'first'), h('button', 'second'), slots.default?.()])
  const [waiting, whole] = [face('p'), face('section')]
  for (const part of [waiting, whole]) part.inheritAttrs = false
  const part = laterPart(() => { loads += 1; return answer }, waiting)
  return { part, arrive: () => settle.resolve({ default: whole }), fail: () => settle.reject(new Error('offline')), loads: () => loads }
}

test('a later part is drawn by its stand-in until it comes, and at once after that', async t => {
  const { part, arrive, loads } = controlled()
  const text = ref('one')
  const render = () => h(part, { title: text.value }, () => text.value)
  const { host, errors, warnings } = start(t, render)
  assert.equal(host.innerHTML, '<p title="one"><button>first</button><button>second</button>one</p>')
  text.value = 'two'
  await drain()
  assert.equal(host.innerHTML, '<p title="two"><button>first</button><button>second</button>two</p>')
  arrive()
  await drain()
  assert.equal(host.innerHTML, '<section title="two"><button>first</button><button>second</button>two</section>')
  text.value = 'three'
  await drain()
  assert.equal(host.querySelector('section').title, 'three')
  assert.equal(start(t, render).host.innerHTML, host.innerHTML, 'the next one has nothing to wait for')
  assert.equal(loads(), 1)
  assert.deepEqual([errors, warnings], [[], []])
})

test('the control with the focus keeps it when a later part takes its place', async t => {
  const { part, arrive } = controlled()
  const { host } = start(t, () => [h(part), h('input')])
  host.querySelectorAll('button')[1].focus()
  arrive()
  await drain()
  assert.ok(document.activeElement === host.querySelectorAll('section button')[1])

  const beside = controlled()
  const other = start(t, () => [h(beside.part), h('input')])
  const input = other.host.querySelector('input')
  input.focus()
  beside.arrive()
  await drain()
  assert.ok(other.host.querySelector('section') !== null)
  assert.ok(document.activeElement === input, 'a control beside the part is left alone')
})

test('a later part that comes after its component has gone, or that never comes, breaks nothing', async t => {
  const late = controlled()
  const gone = start(t, () => h(late.part))
  gone.unmount()
  late.arrive()
  await drain()
  assert.deepEqual([gone.errors, gone.warnings], [[], []])

  const broken = controlled()
  const { host, errors } = start(t, () => h(broken.part))
  broken.fail()
  await drain()
  assert.deepEqual(errors, ['offline'], 'the application hears of it')
  assert.equal(host.querySelectorAll('p button').length, 2, 'the stand-in stays')
})

/** The markup of a server, which has no document. */
async function renderOnServer(render) {
  const { window, document } = globalThis
  delete globalThis.window
  delete globalThis.document
  try { return await renderToString(createSSRApp({ render })) }
  finally { Object.assign(globalThis, { window, document }) }
}

const tabs = props => () => h(Tabs, { modelValue: 'b', items: ['a', 'b', 'c'].map(value => ({ value, label: value })), reorderable: true, label: 'Reports', ...props })
const tags = () => h(TagsInput, { modelValue: ['alpha', 'beta'], reorderable: true, label: 'Skills' })
const names = host => [...host.querySelectorAll('[role="tab"], .opus-tags-input__chip')].map(element => element.textContent.trim())

for (const [name, render, reorder, focused] of [
  ['tabs', tabs(), '.opus-tabs__reorder', '[role="tab"][aria-selected="true"]'],
  ['tags', tags, '.opus-tags-input__handle:not([disabled])', '.opus-tags-input__chip:nth-child(2) button:not(.opus-tags-input__handle)'],
]) {
  test(`${name} that can be reordered show the same content before, and take over what a server drew`, async t => {
    const markup = await renderOnServer(render)
    // The second time the part is there from the start, and the markup is still from before it.
    for (const time of ['first', 'second']) {
      const { host, warnings, errors } = start(t, render, { create: createSSRApp, markup })
      const before = names(host)
      assert.ok(host.querySelector(reorder) === null, `${time}: reordering has not come`)
      host.querySelector(focused).focus()
      assert.ok(document.activeElement === host.querySelector(focused))
      await until(() => host.querySelector(reorder) !== null, `${time}: reordering of ${name}`)
      await drain()
      assert.deepEqual(names(host), before)
      assert.ok(document.activeElement === host.querySelector(focused), `${time}: the focus stays`)
      assert.deepEqual([warnings, errors], [[], []])
    }
  })
}

test('tabs that wrap keep wrapping when they can be reordered', async t => {
  const { host } = start(t, tabs({ overflow: 'wrap' }))
  await until(() => host.querySelector('.opus-tabs__reorder') !== null, 'reordering')
  assert.equal(host.querySelector('.opus-tabs__reorder').matches('[data-layout="wrap"], :has([data-layout="wrap"])'), true)
})
