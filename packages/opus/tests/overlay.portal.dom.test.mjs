import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/portal' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h } = await import('vue')
const { HostProvider, Popover, SharedPopover, SharedTooltip, Tooltip } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 30))
const trigger = () => h('button', { type: 'button' }, 'Details')

const overlays = {
  popover: {
    role: 'dialog',
    render: options => h(Popover, { defaultOpen: true, position: false, title: 'Note', triggerLabel: 'Details', ...options }),
  },
  tooltip: {
    role: 'tooltip',
    render: options => h(Tooltip, { defaultOpen: true, position: false, text: 'Note', ...options }, { trigger }),
  },
  'shared popover': {
    role: 'dialog',
    open: element => element.click(),
    render: options => h(SharedPopover, { label: 'Note', ...options }, {
      default: ({ trigger: bind }) => h('button', { type: 'button', ...bind('note') }, 'Details'),
    }),
  },
  'shared tooltip': {
    role: 'tooltip',
    open: element => element.focus(),
    render: options => h(SharedTooltip, { openDelay: 0, ...options }, {
      default: ({ trigger: bind }) => h('button', { type: 'button', ...bind('note') }, 'Details'),
    }),
  },
}

/** Mounts one overlay inside `#app` with a provided portal target and returns the element that holds its surface. */
async function surfaceHome(t, overlay, options) {
  const app = document.createElement('div')
  const layer = document.createElement('div')
  app.id = 'app'
  layer.id = 'layer'
  document.body.append(app, layer)
  const instance = createApp({ render: () => h(HostProvider, { portalTarget: '#layer' }, () => overlay.render(options)) })
  instance.mount(app)
  t.after(() => { instance.unmount(); app.remove(); layer.remove() })
  await settle()
  if (overlay.open) {
    overlay.open(app.querySelector('button'))
    await settle()
  }
  const surface = document.querySelector(`[role="${overlay.role}"]`)
  assert.ok(surface, 'the overlay is open')
  return surface.closest('#app, #layer')?.id
}

for (const [name, overlay] of Object.entries(overlays)) {
  test(`${name} renders in the portal target by default and in place with portal false`, async t => {
    await t.test('default', async t => { assert.equal(await surfaceHome(t, overlay, {}), 'layer') })
    await t.test('in place', async t => { assert.equal(await surfaceHome(t, overlay, { portal: false }), 'app') })
  })
}
