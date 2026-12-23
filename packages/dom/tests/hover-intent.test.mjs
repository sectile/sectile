import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createPopover, createPopoverHover, createPopupTriggerGroup } from '../.verification-dist/popover.js'
import { createTooltip, createTooltipGroup } from '../.verification-dist/tooltip.js'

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

const users = {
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

    // An opening the application makes itself belongs to no pointer.
    second.tip.syncControlledValue(false); first.tip.syncControlledValue(true)
    assert.equal(first.open(), true)
    view.pointer(second.trigger, 'pointerenter'); settle()
    assert.equal(first.open(), true)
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
