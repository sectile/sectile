import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createPopover, createPopoverHover, createPopoverTrigger, createPopupTriggerGroup } from '../.verification-dist/popover.js'
import { createTooltip, createTooltipGroup, createTooltipTrigger } from '../.verification-dist/tooltip.js'

const triggerBox = { x: 40, y: 0, width: 40, height: 20 }
const surfaceBox = { x: 40, y: 60, width: 80, height: 40 }
const box = value => () => ({ ...value, top: value.y, left: value.x, right: value.x + value.width, bottom: value.y + value.height })

function page() {
  const window = new Window(), { document } = window
  const listeners = new Map()
  for (const [method, change] of [['addEventListener', 1], ['removeEventListener', -1]]) {
    const native = document[method].bind(document)
    document[method] = (type, ...rest) => { listeners.set(type, (listeners.get(type) ?? 0) + change); native(type, ...rest) }
  }
  const element = (tag, rect) => {
    const created = document.createElement(tag)
    if (rect) created.getBoundingClientRect = box(rect)
    document.body.append(created)
    return created
  }
  const pointer = (target, type, init = {}) => { target.dispatchEvent(new window.PointerEvent(type, { pointerType: 'mouse', clientX: 60, clientY: 20, ...init })) }
  return { window, document, element, pointer, moves: () => listeners.get('pointermove') ?? 0 }
}

const delays = { openDelay: 100, closeDelay: 50 }

function mountGroup(kind, { element }, options) {
  const trigger = element('button', triggerBox), surface = element('div', surfaceBox)
  surface.id = `${kind}-panel`
  let open = false
  const group = createPopupTriggerGroup({ kind, ...options, onOpenChange(next) { if (open !== next) { open = next; group.sync(next) } } })
  group.setContent(surface)
  group.register(trigger, 'only')
  return { trigger, surface, open: () => open, destroy: () => { group.disconnect() } }
}

// As a host that mounts the element of the popup only while it is open: the popup is connected from opening to closing.
function mountWhileOpen({ element }, options, createTrigger, create) {
  const trigger = element('button', triggerBox), surface = element('div', surfaceBox)
  let open = false, popup
  const unmount = () => { popup?.destroy(); popup = undefined }
  const mount = () => { popup ??= create({ root: surface, trigger, position: false, defaultOpen: open, triggerConnection: connection, onOpenChange: accept, ...options }) }
  const accept = (next) => { open = next; if (next) mount(); else unmount() }
  const connection = createTrigger({ trigger, readOpen: () => open, request: (next) => { accept(next); return true }, ...options })
  connection.connect()
  return { trigger, surface, connection, open: () => open, popup: () => popup, accept, mount, unmount, destroy: () => { connection.disconnect(); unmount() } }
}

const users = {
  'tooltip mounted while open': (view, timing = delays) => mountWhileOpen(view, timing, createTooltipTrigger, createTooltip),
  'popover mounted while open': (view, timing = delays) => mountWhileOpen(view, { hover: createPopoverHover(timing) }, createPopoverTrigger, createPopover),
  tooltip(view, timing = delays) {
    const trigger = view.element('button', triggerBox), surface = view.element('div', surfaceBox)
    const tip = createTooltip({ root: surface, trigger, position: false, ...timing })
    return { trigger, surface, open: () => tip.getSnapshot().state.open, destroy: () => { tip.destroy() } }
  },
  popover(view, timing = delays) {
    const trigger = view.element('button', triggerBox), surface = view.element('div', surfaceBox)
    const popover = createPopover({ root: surface, trigger, position: false, hover: createPopoverHover(timing) })
    return { trigger, surface, open: () => popover.getSnapshot().state.open, destroy: () => { popover.destroy() } }
  },
  'tooltip triggers': (view, timing = delays) => mountGroup('tooltip', view, timing),
  'popover triggers': (view, timing = delays) => mountGroup('popover', view, { hover: createPopoverHover(timing) }),
}

for (const [name, mount] of Object.entries(users)) {
  test(`${name}: a touch opens nothing and does not end a hover`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const view = page(), subject = mount(view)
    view.pointer(subject.trigger, 'pointerenter', { pointerType: 'touch' })
    t.mock.timers.tick(1000)
    assert.equal(subject.open(), false)
    view.pointer(subject.trigger, 'pointerenter')
    t.mock.timers.tick(100)
    assert.equal(subject.open(), true)
    view.pointer(subject.trigger, 'pointerleave')
    view.pointer(view.document, 'pointermove', { pointerType: 'touch', clientX: 500, clientY: 500 })
    t.mock.timers.tick(1000)
    assert.equal(subject.open(), true)
    subject.destroy(); view.window.close()
  })

  test(`${name}: the path between trigger and surface holds it open, and the close delay counts from leaving the path`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const view = page(), subject = mount(view)
    view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100)
    for (const [from, to] of [[subject.trigger, subject.surface], [subject.surface, subject.trigger]]) {
      view.pointer(from, 'pointerleave', { clientY: from === subject.trigger ? 20 : 60 })
      assert.equal(view.moves(), 1)
      for (const y of [30, 40, 50]) { view.pointer(view.document, 'pointermove', { clientY: y }); t.mock.timers.tick(1000) }
      assert.equal(subject.open(), true)
      view.pointer(to, 'pointerenter')
      assert.equal(view.moves(), 0)
    }
    view.pointer(subject.trigger, 'pointerleave')
    t.mock.timers.tick(1000)
    view.pointer(view.document, 'pointermove', { clientX: 300, clientY: 40 })
    assert.equal(view.moves(), 0)
    t.mock.timers.tick(49)
    assert.equal(subject.open(), true)
    t.mock.timers.tick(1)
    assert.equal(subject.open(), false)
    subject.destroy(); view.window.close()
  })

  test(`${name}: a pointer that jumps off the path closes it without moving again`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    for (const part of ['trigger', 'surface']) {
      const view = page(), subject = mount(view)
      view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100)
      if (part === 'surface') { view.pointer(subject.trigger, 'pointerleave'); view.pointer(subject.surface, 'pointerenter') }
      view.pointer(subject[part], 'pointerleave', { clientX: 700, clientY: 400 })
      assert.equal(view.moves(), 0, part)
      t.mock.timers.tick(49)
      assert.equal(subject.open(), true, part)
      t.mock.timers.tick(1)
      assert.equal(subject.open(), false, part)
      subject.destroy(); view.window.close()
    }
  })

  test(`${name}: returning before the close delay ends keeps it open`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const view = page(), subject = mount(view)
    view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100)
    view.pointer(subject.trigger, 'pointerleave')
    view.pointer(view.document, 'pointermove', { clientX: 300 }); t.mock.timers.tick(49)
    view.pointer(subject.surface, 'pointerenter'); t.mock.timers.tick(1000)
    assert.equal(subject.open(), true)
    subject.destroy(); view.window.close()
  })

  test(`${name}: an invalid delay is refused`, () => {
    for (const openDelay of [-1, NaN, Infinity, 2_147_483_648]) {
      assert.throws(() => mount(page(), { openDelay }), { name: 'RangeError', message: 'Hover delay must be finite milliseconds within the native timer range.' })
    }
  })

  test(`${name}: repeated hovering leaves no timer and no document listener`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const view = page()
    for (let round = 0; round < 50; round++) {
      const subject = mount(view)
      view.pointer(subject.trigger, 'pointerenter')
      if (round % 3 !== 0) t.mock.timers.tick(100)
      if (round % 3 !== 1) view.pointer(subject.trigger, 'pointerleave')
      if (round % 5 === 0) view.pointer(view.document, 'pointermove', { clientX: 300 })
      const open = subject.open()
      subject.destroy()
      assert.equal(view.moves(), 0, `round ${round}`)
      t.mock.timers.tick(1000)
      assert.equal(subject.open(), open, `round ${round}`)
      subject.trigger.remove(); subject.surface.remove()
    }
    view.window.close()
  })
}

for (const name of ['tooltip mounted while open', 'popover mounted while open']) {
  test(`${name}: a pointer that returns while the popup leaves opens it again after it is gone`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const view = page(), subject = users[name](view)
    view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100)
    view.pointer(subject.trigger, 'pointerleave', { clientX: 700 }); t.mock.timers.tick(50)
    assert.equal(subject.open(), false)
    // The closed popup is still connected, as during its exit.
    subject.mount(); view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(60)
    subject.unmount(); t.mock.timers.tick(39)
    assert.equal(subject.open(), false)
    t.mock.timers.tick(1)
    assert.equal(subject.open(), true)
    subject.destroy(); view.window.close()
  })

  test(`${name}: a disconnected trigger opens nothing until it is connected again`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const view = page(), { connection, ...subject } = users[name](view)
    view.pointer(subject.trigger, 'pointerenter'); connection.disconnect(); connection.disconnect(); t.mock.timers.tick(1000)
    view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(1000)
    assert.equal(subject.open(), false)
    connection.connect(); connection.connect()
    view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100)
    assert.equal(subject.open(), true)
    subject.destroy(); view.window.close()
  })
}

test('a popover that a resting pointer opened before it was connected takes no focus, and one its owner opened does', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const hovered of [true, false]) {
    const view = page(), field = view.document.createElement('input')
    const subject = mountWhileOpen(view, { autoFocus: true, hover: createPopoverHover(delays) }, createPopoverTrigger, options => {
      options.root.append(field)
      return createPopover(options)
    })
    subject.trigger.focus()
    if (hovered) { view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100) }
    else { subject.trigger.click(); subject.accept(true) }
    assert.equal(subject.open(), true)
    assert.equal(view.document.activeElement === field, !hovered)
    view.pointer(subject.trigger, 'pointerenter'); view.pointer(subject.trigger, 'pointerleave', { clientX: 700 }); t.mock.timers.tick(1000)
    assert.equal(subject.open(), !hovered, 'only a hover opening closes with the pointer')
    subject.destroy(); view.window.close()
  }
})

test('tooltips mounted while open share the delay of their group, also when their owner closes one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const view = page(), group = createTooltipGroup({ skipDelay: 300 }), timing = { ...delays, group }
  const [first, second] = [users['tooltip mounted while open'](view, timing), users['tooltip mounted while open'](view, timing)]
  view.pointer(first.trigger, 'pointerenter'); t.mock.timers.tick(100)
  view.pointer(first.trigger, 'pointerleave', { clientX: 700 }); view.pointer(second.trigger, 'pointerenter')
  assert.deepEqual([first.open(), second.open()], [false, true], 'the next one opens at once and replaces the first')
  second.popup().disconnect(); second.accept(false); second.connection.sync()
  t.mock.timers.tick(301)
  view.pointer(first.trigger, 'pointerenter'); t.mock.timers.tick(99)
  assert.equal(first.open(), false)
  t.mock.timers.tick(1)
  assert.equal(first.open(), true)
  first.destroy(); second.destroy(); view.window.close()
})

test('a tooltip that closed under the pointer closes with the focus that opened it again', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const view = page(), subject = users['tooltip mounted while open'](view)
  view.pointer(subject.trigger, 'pointerenter'); t.mock.timers.tick(100)
  view.pointer(subject.trigger, 'pointerleave'); view.pointer(subject.surface, 'pointerenter')
  // The element of the tooltip goes away with it, so no pointer ever leaves it.
  subject.accept(false); subject.connection.sync()
  subject.trigger.focus()
  assert.equal(subject.open(), true)
  subject.trigger.blur(); t.mock.timers.tick(1000)
  assert.equal(subject.open(), false)
  subject.destroy(); view.window.close()
})

test('only a trigger connection from its factory joins a popup', () => {
  const view = page(), root = view.element('div'), trigger = view.element('button')
  const own = { connect() {}, sync() {}, disconnect() {} }
  assert.throws(() => createTooltip({ root, trigger, position: false, triggerConnection: own }), TypeError)
  assert.throws(() => createPopover({ root, trigger, position: false, hover: createPopoverHover(), triggerConnection: own }), TypeError)
  view.window.close()
})

test('a single and a shared tooltip replace each other in both orders, and one opened by focus stays', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const view = page(), single = users.tooltip(view), shared = users['tooltip triggers'](view)
  const state = () => [single, shared].map(subject => [subject.open(), subject.surface.hasAttribute('data-replaced')])
  view.pointer(single.trigger, 'pointerenter'); t.mock.timers.tick(100)
  assert.deepEqual(state(), [[true, false], [false, false]])
  view.pointer(single.trigger, 'pointerleave'); view.pointer(shared.trigger, 'pointerenter')
  assert.equal(single.open(), false, 'entering another trigger closes the open one')
  t.mock.timers.tick(100)
  assert.deepEqual(state(), [[false, true], [true, false]])
  view.pointer(shared.trigger, 'pointerleave'); view.pointer(single.trigger, 'pointerenter'); t.mock.timers.tick(100)
  assert.deepEqual(state(), [[true, false], [false, true]])
  view.pointer(single.trigger, 'pointerleave'); view.pointer(view.document, 'pointermove', { clientX: 300 }); t.mock.timers.tick(50)
  assert.equal(single.open(), false)

  for (const [focused, hovered] of [[single, shared], [shared, single]]) {
    focused.trigger.focus()
    view.pointer(hovered.trigger, 'pointerenter'); t.mock.timers.tick(100)
    assert.deepEqual([focused.open(), hovered.open()], [true, true])
    assert.equal(focused.surface.hasAttribute('data-replaced'), false)
    focused.trigger.blur()
    view.pointer(hovered.trigger, 'pointerleave'); view.pointer(view.document, 'pointermove', { clientX: 300 }); t.mock.timers.tick(100)
    assert.deepEqual([focused.open(), hovered.open()], [false, false])
  }
  single.destroy(); shared.destroy()
  assert.deepEqual(state().map(([, replaced]) => replaced), [false, false])
  view.window.close()
})

test('a controlled tooltip, which opens after its request, still gives way to the next one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const group of [undefined, createTooltipGroup()]) {
    const view = page(), accept = []
    const mount = () => {
      const trigger = view.element('button', triggerBox), surface = view.element('div', surfaceBox)
      const tip = createTooltip({ root: surface, trigger, position: false, open: false, group, ...delays, onOpenChange(open) { accept.push(() => tip.syncControlledValue(open)) } })
      return { trigger, surface, tip, open: () => tip.getSnapshot().state.open }
    }
    const settle = () => { for (const run of accept.splice(0)) run() }
    const first = mount(), second = mount()
    view.pointer(first.trigger, 'pointerenter'); t.mock.timers.tick(100); settle()
    assert.equal(first.open(), true)
    view.pointer(first.trigger, 'pointerleave'); view.pointer(second.trigger, 'pointerenter'); settle()
    assert.equal(first.open(), false, 'entering another trigger closes the open one')
    t.mock.timers.tick(100); settle()
    assert.deepEqual([first.open(), second.open()], [false, true])
    assert.equal(first.surface.hasAttribute('data-replaced'), true)

    // An opening the application makes itself belongs to no pointer, also when a pointer had asked for it long before.
    second.tip.syncControlledValue(false)
    for (const asked of [false, true]) {
      if (asked) {
        view.pointer(first.trigger, 'pointerenter'); t.mock.timers.tick(100)
        view.pointer(first.trigger, 'pointerleave'); t.mock.timers.tick(50)
        accept.length = 0
      }
      first.tip.syncControlledValue(true)
      view.pointer(second.trigger, 'pointerenter'); settle()
      assert.equal(first.open(), true)
      view.pointer(second.trigger, 'pointerleave'); first.tip.syncControlledValue(false)
    }
    first.tip.destroy(); second.tip.destroy(); view.window.close()
  }
})

test('a tooltip without a trigger of its own follows no pointer', () => {
  const view = page(), surface = view.element('div', surfaceBox)
  const added = []
  const native = surface.addEventListener.bind(surface)
  surface.addEventListener = (type, ...rest) => { added.push(type); native(type, ...rest) }
  const tip = createTooltip({ root: surface, defaultOpen: true, position: false, group: createTooltipGroup() })
  view.pointer(surface, 'pointerenter'); view.pointer(surface, 'pointerleave')
  assert.equal(tip.getSnapshot().state.open, true)
  assert.deepEqual(added.filter(type => /^(?:pointer(?:enter|leave)|mouse)/u.test(type)), [])
  tip.destroy(); view.window.close()
})
