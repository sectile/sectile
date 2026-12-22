// Behavior every overlay root shares. Later families join this table.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, h, nextTick, ref } = await import('vue')
const families = []
for (const [scope, name, placement] of [['dialog', 'Dialog', 'free'], ['alert-dialog', 'AlertDialog', 'free'], ['drawer', 'Drawer', 'edge'], ['popover', 'Popover', 'anchored']]) {
  const module = await import(`../.verification-dist/overlay/${scope}.js`)
  const part = (suffix) => module[`${name}${suffix}`]
  families.push({ scope, placement, Root: part('Root'), Trigger: part('Trigger'), Content: part('Content'), Title: part('Title'), Description: part('Description'), Close: part('Close'), Portal: part('Portal') })
}

async function settle() { for (let index = 0; index < 4; index += 1) await nextTick() }

async function mount(render) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  await settle()
  return {
    part: (name) => host.querySelector(`[data-part="${name}"]`),
    dispose() { app.unmount(); host.remove() },
  }
}

function recorder() {
  const events = []
  const state = { refuse: false }
  return {
    events, state,
    listeners: {
      onOpenChangeRequest(details) {
        events.push(`request:${details.open}:${details.reason ?? '-'}`)
        if (state.refuse) details.cancel()
      },
      'onUpdate:open': (open) => { events.push(`update:${open}`) },
      onAfterClose: () => { events.push('afterClose') },
    },
  }
}

const { HostProvider } = await import('../.verification-dist/host-provider.js')

for (const family of families) {
  test(`${family.scope}: moving the portal keeps the popup open with its focus and scroll offset`, async () => {
    const { Root, Portal, Content } = family
    const first = document.createElement('div'), second = document.createElement('div')
    document.body.append(first, second)
    const target = ref(first)
    const view = await mount(() => h(Root, { defaultOpen: true, position: false }, {
      default: () => h(Portal, { to: target.value }, { default: () => h(Content, null, {
        default: () => h('div', { 'data-probe': 'scroller' }, [h('input', { value: 'selected' })]),
      }) }),
    }))
    const scroller = first.querySelector('[data-probe="scroller"]'), input = first.querySelector('input')
    input.focus()
    input.setSelectionRange(1, 4)
    scroller.scrollTop = 40
    // happy-dom keeps offsets across a move; a browser drops them.
    const append = second.insertBefore.bind(second)
    let dropped = false
    second.insertBefore = (node, child) => { const result = append(node, child); scroller.scrollTop = 0; dropped = true; return result }
    target.value = second
    await settle()
    assert.equal(dropped, true)
    assert.equal(second.querySelector('[data-probe="scroller"]'), scroller)
    assert.equal(scroller.scrollTop, 40)
    assert.equal(document.activeElement, input)
    assert.deepEqual([input.selectionStart, input.selectionEnd], [1, 4])
    view.dispose()
    first.remove()
    second.remove()
  })
}

for (const family of families) {
  test(`${family.scope}: a portaled surface keeps the host direction`, async () => {
    const { Root, Content } = family
    const view = await mount(() => h(HostProvider, { direction: 'rtl' }, { default: () => h(Root, { defaultOpen: true, position: false }, {
      default: () => h(family.Portal, null, { default: () => h(Content, { 'data-probe': family.scope }) }),
    }) }))
    const content = document.body.querySelector(`[data-probe="${family.scope}"]`)
    assert.equal(document.documentElement.dir === 'rtl', false)
    assert.equal(content.getAttribute('dir'), 'rtl')
    view.dispose()
  })
}

for (const family of families) {
  const { Root, Trigger, Content, Title, Description, Close } = family

  test(`${family.scope}: a request precedes the update and afterClose, and can be refused`, async () => {
    for (const unmountOnExit of [false, true]) {
      // With unmounted content the trigger is used before a connection exists.
      const { events, state, listeners } = recorder()
      const view = await mount(() => h(Root, { unmountOnExit, position: false, ...listeners }, {
        default: () => [h(Trigger, null, { default: () => 'Open' }), h(Content, null, { default: () => h(Close, null, { default: () => 'Close' }) })],
      }))
      state.refuse = true
      view.part('trigger').click()
      await settle()
      assert.equal(view.part('trigger').dataset.state, 'closed')
      assert.equal(events.length, 1)
      assert.match(events[0], /^request:true:/u)

      state.refuse = false
      events.length = 0
      view.part('trigger').click()
      await settle()
      assert.equal(view.part('trigger').dataset.state, 'open')
      assert.deepEqual(events.map((event) => event.split(':', 2).join(':')), ['request:true', 'update:true'])

      // An alert dialog keeps Escape too; only its outside presses are ignored.
      events.length = 0
      state.refuse = true
      view.part('content').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await settle()
      assert.deepEqual(events, ['request:false:escape'])
      assert.equal(view.part('trigger').dataset.state, 'open')
      state.refuse = false

      events.length = 0
      view.part('close').click()
      await settle()
      assert.deepEqual(events, ['request:false:close-button', 'update:false', 'afterClose'])
      view.dispose()
    }
  })

  test(`${family.scope}: a controlled root follows only its open prop`, async () => {
    const open = ref(false)
    const { events, listeners } = recorder()
    const view = await mount(() => h(Root, { open: open.value, position: false, ...listeners }, {
      default: () => [h(Trigger, null, { default: () => 'Open' }), h(Content)],
    }))
    view.part('trigger').click()
    await settle()
    assert.equal(view.part('trigger').dataset.state, 'closed')
    assert.deepEqual(events.map((event) => event.split(':', 2).join(':')), ['request:true', 'update:true'])
    open.value = true
    await settle()
    assert.equal(view.part('trigger').dataset.state, 'open')
    view.dispose()
  })

  test(`${family.scope}: references name only mounted parts`, async () => {
    const title = ref(true)
    const description = ref(true)
    const open = ref(false)
    const view = await mount(() => h(Root, { open: open.value, unmountOnExit: true, position: false }, {
      default: () => [
        h(Trigger, null, { default: () => 'Open' }),
        h(Content, { 'aria-labelledby': 'caller-label' }, { default: () => [
          title.value ? h(Title, null, { default: () => 'Title' }) : null,
          description.value ? h(Description, null, { default: () => 'Description' }) : null,
        ] }),
      ],
    }))
    const trigger = view.part('trigger')
    assert.equal(trigger.getAttribute('aria-controls'), null, 'closed content is not mounted')
    assert.equal(trigger.getAttribute('aria-expanded'), 'false')
    assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')

    open.value = true
    await settle()
    const content = view.part('content')
    assert.equal(content.dataset.placement, family.placement)
    assert.equal(trigger.getAttribute('aria-controls'), content.id)
    assert.equal(content.getAttribute('aria-labelledby'), view.part('title').id)
    assert.equal(content.getAttribute('aria-describedby'), view.part('description').id)

    description.value = false
    title.value = false
    await settle()
    assert.equal(content.getAttribute('aria-describedby'), null)
    assert.equal(content.getAttribute('aria-labelledby'), 'caller-label')

    open.value = false
    await settle()
    assert.equal(view.part('content'), null)
    assert.equal(trigger.getAttribute('aria-controls'), null)
    view.dispose()
  })
}
