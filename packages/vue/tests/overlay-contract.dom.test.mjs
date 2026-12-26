// Behavior every overlay root shares. Later families join this table.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  HTMLFormElement: browserWindow.HTMLFormElement, SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { KeepAlive, createApp, h, nextTick, ref, shallowRef } = await import('vue')
const families = []
for (const [scope, name, placement] of [['dialog', 'Dialog', 'free'], ['alert-dialog', 'AlertDialog', 'free'], ['drawer', 'Drawer', 'edge'], ['popover', 'Popover', 'anchored']]) {
  const module = await import(`../.verification-dist/overlay/${scope}.js`)
  const part = (suffix) => module[`${name}${suffix}`]
  families.push({
    scope, placement, haspopup: 'dialog', props: {}, Root: part('Root'), Trigger: part('Trigger'), Content: part('Content'),
    Title: part('Title'), Description: part('Description'), Portal: part('Portal'),
    body: () => h(part('Close'), null, { default: () => 'Close' }),
    open: (view) => { press(view) },
    close: (view) => { view.part('close').click() }, closeReason: 'close-button',
  })
}
const menus = await import('../.verification-dist/menu.js')
const items = [{ id: 'first', parentID: null }, { id: 'branch', parentID: null }, { id: 'child', parentID: 'branch' }, { id: 'last', parentID: null }]
const menuItem = (value) => h(menus.MenuItem, { value, 'data-probe': value }, { default: () => value })
for (const [scope, name] of [['menu-button', 'MenuButton'], ['context-menu', 'ContextMenu']]) {
  families.push({
    scope, placement: 'anchored', haspopup: 'menu', props: { items }, list: 'list',
    Root: menus[`${name}Root`], Trigger: menus[`${name}Trigger`], Content: menus[`${name}Content`],
    body: () => h(menus[`${name}List`], null, { default: () => [
      menuItem('first'), menuItem('branch'), h(menus.MenuSubContent, { for: 'branch' }, { default: () => menuItem('child') }), menuItem('last'),
    ] }),
    open: (view) => {
      view.part('trigger').dispatchEvent(scope === 'menu-button' ? new window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true })
        : new window.MouseEvent('contextmenu', { button: 2, clientX: 30, clientY: 40, bubbles: true, cancelable: true }))
    },
    close: (view) => { view.probe('first').click() }, closeReason: 'select',
  })
}
const press = (view) => { view.part('trigger').dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true })) }
const selects = await import('../.verification-dist/select.js')
const cascades = await import('../.verification-dist/cascade-select.js')
families.push({
  scope: 'select', placement: 'anchored', field: true, haspopup: 'listbox', props: { items: ['first', 'last'], label: 'Choice' }, list: 'viewport',
  Root: selects.SelectRoot, Trigger: selects.SelectTrigger, Content: selects.SelectContent,
  body: () => h(selects.SelectViewport, null, { default: () => ['first', 'last'].map((value) => h(selects.SelectItem, { value, 'data-probe': value }, { default: () => value })) }),
  open: press, close: (view) => { view.probe('first').click() }, closeReason: 'select',
}, {
  scope: 'cascade-select', placement: 'anchored', field: true, haspopup: 'listbox',
  props: { nodes: [{ id: 'first', parentID: null }, { id: 'last', parentID: null }], label: 'Choice' },
  Root: cascades.CascadeSelectRoot, Trigger: cascades.CascadeSelectTrigger, Content: cascades.CascadeSelectContent,
  body: () => h(cascades.CascadeSelectColumn, { depth: 0 }, { default: ({ items }) => items.map((value) => h(cascades.CascadeSelectItem, { value, 'data-probe': value }, { default: () => value })) }),
  open: press, close: (view) => { view.probe('first').click() }, closeReason: 'select',
})
const combos = await import('../.verification-dist/combobox.js')
const trees = await import('../.verification-dist/tree-select.js')
// The text input is what these open from.
const editable = {
  placement: 'anchored', trigger: 'input', closeReason: 'select',
  open: (view) => { view.part('input').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })) },
  close: (view) => { view.probe('first').click() },
}
families.push({
  ...editable, scope: 'combobox', haspopup: null, props: { items: ['first', 'last'].map((id) => ({ id, label: id })), label: 'Choice' },
  Root: combos.ComboboxRoot, Trigger: combos.ComboboxInput, Content: combos.ComboboxContent,
  body: () => ['first', 'last'].map((value) => h(combos.ComboboxItem, { value, 'data-probe': value }, { default: () => value })),
}, {
  ...editable, scope: 'tree-select', haspopup: 'tree', props: { nodes: ['first', 'last'].map((id) => ({ id, parentID: null })), label: 'Choice' },
  Root: trees.TreeSelectRoot, Trigger: trees.TreeSelectInput, Content: trees.TreeSelectContent,
  body: () => ['first', 'last'].map((value) => h(trees.TreeSelectItem, { value, 'data-probe': value }, { default: () => value })),
})
const times = await import('../.verification-dist/temporal/time-picker.js')
const dates = await import('../.verification-dist/temporal/date-picker.js')
const tooltips = await import('../.verification-dist/overlay/tooltip.js')
families.push({
  scope: 'time-picker', placement: 'anchored', haspopup: 'dialog', props: {},
  Root: times.TimePickerRoot, Trigger: times.TimePickerTrigger, Content: times.TimePickerContent,
  Title: times.TimePickerTitle, Description: times.TimePickerDescription, Portal: times.TimePickerPortal,
  body: () => h(times.TimePickerClose, null, { default: () => 'Close' }),
  open: press, close: (view) => { view.part('close').click() }, closeReason: 'close-button',
}, {
  scope: 'date-picker', placement: 'anchored', haspopup: 'dialog', props: { label: 'Date', defaultValue: { year: 2026, month: 8, day: 22 } },
  Root: dates.DatePickerRoot, Content: dates.DatePickerContent,
  Trigger: { render() { return [h(dates.DatePickerInput), h(dates.DatePickerTrigger, null, this.$slots)] } }, Shape: dates.DatePickerTrigger,
  body: () => h(dates.DatePickerGrid, null, { default: () => h('div', { role: 'row' }, h(dates.DatePickerCell, { value: { year: 2026, month: 8, day: 23 }, 'data-probe': 'first' }, { default: () => '23' })) }),
  open: press, close: (view) => { view.probe('first').click() }, closeReason: 'select',
}, {
  // It describes its trigger, which therefore announces no popup.
  scope: 'tooltip', placement: 'anchored', haspopup: null, describes: true, props: {},
  Root: tooltips.TooltipRoot, Trigger: tooltips.TooltipTrigger, Content: tooltips.TooltipContent, Portal: tooltips.TooltipPortal,
  body: () => 'Help',
  open: (view) => { view.part('trigger').blur(); view.part('trigger').focus() },
  close: (view) => { view.part('trigger').blur() }, closeReason: 'trigger',
})
// A tooltip holds nothing to focus or scroll.
const dialogs = families.filter((family) => family.Portal !== undefined && !family.describes)

async function settle() { for (let index = 0; index < 4; index += 1) await nextTick() }

async function mount(render) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  await settle()
  return {
    part: (name) => host.querySelector(`[data-part="${name}"]`),
    probe: (name) => host.querySelector(`[data-probe="${name}"]`),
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

for (const family of dialogs) {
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

for (const family of dialogs) {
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
  const { Root, Trigger, Content, Title, Description, props } = family
  const triggerOf = (view) => view.part(family.trigger ?? 'trigger')
  const expanded = (view) => family.describes ? String(triggerOf(view).dataset.state === 'open') : triggerOf(view).getAttribute('aria-expanded')

  test(`${family.scope}: a request precedes the update and afterClose, and can be refused`, async () => {
    for (const unmountOnExit of [false, true]) {
      // With unmounted content the trigger is used before a connection exists.
      const { events, state, listeners } = recorder()
      const view = await mount(() => h(Root, { ...props, unmountOnExit, position: false, ...listeners }, {
        default: () => [h(Trigger, null, { default: () => 'Open' }), h(Content, null, { default: family.body })],
      }))
      state.refuse = true
      family.open(view)
      await settle()
      assert.equal(expanded(view), 'false')
      assert.equal(events.length, 1)
      assert.match(events[0], /^request:true:/u)

      state.refuse = false
      events.length = 0
      family.open(view)
      await settle()
      assert.equal(expanded(view), 'true')
      assert.deepEqual(events.map((event) => event.split(':', 2).join(':')), ['request:true', 'update:true'])

      // An alert dialog keeps Escape too; only its outside presses are ignored.
      events.length = 0
      state.refuse = true
      view.part('content').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await settle()
      assert.deepEqual(events, ['request:false:escape'])
      assert.equal(expanded(view), 'true')
      state.refuse = false

      events.length = 0
      family.close(view)
      await settle()
      assert.deepEqual(events, [`request:false:${family.closeReason}`, 'update:false', 'afterClose'])
      view.dispose()
    }
  })

  // What opens a choice is the field itself, and only an HTML element can be one.
  if (family.trigger === undefined && !family.field) test(`${family.scope}: a shape of a drawing opens it, and has the focus back after Escape`, async () => {
    for (const unmountOnExit of [false, true]) {
      const { events, listeners } = recorder()
      let asked
      const view = await mount(() => h(Root, { ...props, unmountOnExit, position: false, ...listeners, onOpenChangeRequest: (details) => { asked ??= details.trigger } }, {
        default: () => [h('svg', null, [h(family.Shape ?? Trigger, { as: 'g', tabindex: 0 }, { default: () => h('rect') })]), h(Content, null, { default: family.body })],
      }))
      const shape = triggerOf(view)
      assert.equal(shape instanceof window.HTMLElement, false)
      // The focus alone opens a tooltip.
      if (!family.describes) shape.focus()
      family.open(view)
      await settle()
      assert.equal(expanded(view), 'true')
      assert.equal(asked, shape)
      view.part('content').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await settle()
      assert.equal(expanded(view), 'false')
      assert.equal(document.activeElement, shape)
      assert.deepEqual(events, ['update:true', 'update:false', 'afterClose'])
      view.dispose()
    }
  })

  test(`${family.scope}: a controlled root follows only its open prop`, async () => {
    for (const unmountOnExit of [false, true]) {
      const open = ref(false)
      const { events, listeners } = recorder()
      const view = await mount(() => h(Root, { ...props, open: open.value, unmountOnExit, position: false, ...listeners }, {
        default: () => [h(Trigger, null, { default: () => 'Open' }), h(Content, null, { default: family.body })],
      }))
      family.open(view)
      await settle()
      assert.equal(expanded(view), 'false')
      assert.deepEqual(events.map((event) => event.split(':', 2).join(':')), ['request:true', 'update:true'])
      for (const next of [true, false, true]) {
        open.value = next
        await settle()
        assert.equal(expanded(view), String(next))
      }
      view.dispose()
    }
  })

  test(`${family.scope}: a popup that is disabled while it is open can still be closed, and does not open again`, async () => {
    for (const way of ['escape', 'request']) {
      const disabled = ref(false), root = ref()
      const { events, listeners } = recorder()
      const view = await mount(() => h(Root, { ...props, ref: root, defaultOpen: true, disabled: disabled.value, position: false, ...listeners }, {
        default: () => [h(Trigger, null, { default: () => 'Open' }), h(Content, null, { default: family.body })],
      }))
      disabled.value = true
      await settle()
      assert.equal(expanded(view), 'true')
      if (way === 'request') root.value.requestClose()
      else view.part('content').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await settle()
      assert.equal(expanded(view), 'false', way)
      assert.deepEqual(events, [`request:false:${way === 'escape' ? 'escape' : 'programmatic'}`, 'update:false', 'afterClose'])
      events.length = 0
      family.open(view)
      await settle()
      assert.equal(expanded(view), 'false')
      assert.deepEqual(events, [])
      view.dispose()
    }
  })

  test(`${family.scope}: references name only mounted parts`, async () => {
    const title = ref(true)
    const description = ref(true)
    const open = ref(false)
    const view = await mount(() => h(Root, { ...props, open: open.value, unmountOnExit: true, position: false }, {
      default: () => [
        h(Trigger, null, { default: () => 'Open' }),
        h(Content, { 'aria-labelledby': 'caller-label' }, { default: () => Title === undefined ? family.body() : [
          title.value ? h(Title, null, { default: () => 'Title' }) : null,
          description.value ? h(Description, null, { default: () => 'Description' }) : null,
        ] }),
      ],
    }))
    const trigger = triggerOf(view)
    assert.equal(trigger.getAttribute('aria-controls'), null, 'closed content is not mounted')
    assert.equal(expanded(view), 'false')
    assert.equal(trigger.dataset.state, 'closed')
    assert.equal(trigger.getAttribute('aria-haspopup'), family.haspopup)

    open.value = true
    await settle()
    const content = view.part('content')
    assert.equal(content.dataset.placement, family.placement)
    const list = family.list ? view.part(family.list) : undefined
    assert.equal(trigger.getAttribute(family.describes ? 'aria-describedby' : 'aria-controls'), (list ?? content).id)
    if (family.haspopup === 'menu') assert.equal(list.getAttribute('aria-labelledby'), trigger.id)
    else if (list !== undefined) assert.equal(list.getAttribute('aria-label'), props.label)
    if (Title !== undefined) {
      assert.equal(content.getAttribute('aria-labelledby'), view.part('title').id)
      assert.equal(content.getAttribute('aria-describedby'), view.part('description').id)

      description.value = false
      title.value = false
      await settle()
      assert.equal(content.getAttribute('aria-describedby'), null)
      assert.equal(content.getAttribute('aria-labelledby'), 'caller-label')
    }

    open.value = false
    await settle()
    assert.equal(view.part('content'), null)
    assert.equal(trigger.getAttribute('aria-controls'), null)
    if (family.describes) assert.equal(trigger.getAttribute('aria-describedby'), null)
    view.dispose()
  })
}

const dialogModule = await import('../.verification-dist/overlay/dialog.js')
const popoverModule = await import('../.verification-dist/overlay/popover.js')
const switching = [
  ['dialog', dialogModule, 'Dialog'], ['popover', popoverModule, 'Popover'],
  ['menu-button', menus, 'MenuButton'], ['context-menu', menus, 'ContextMenu'],
  ['select', selects, 'Select'], ['cascade-select', cascades, 'CascadeSelect'],
  ['time-picker', times, 'TimePicker'], ['date-picker', dates, 'DatePicker'],
].map(([scope, module, name]) => ({
  ...families.find((family) => family.scope === scope),
  Overlay: module[`${name}Overlay`], Handle: module[`${name}Handle`], Close: module[`${name}Close`],
}))

function swipeDown(target) {
  for (const [type, clientY, timeStamp] of [['pointerdown', 0, 0], ['pointermove', 100, 300], ['pointerup', 120, 400]]) {
    const buttons = type === 'pointerup' ? 0 : 1
    const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, buttons, pointerType: 'touch', clientX: 0, clientY })
    Object.defineProperty(event, 'timeStamp', { value: timeStamp })
    target.dispatchEvent(event)
  }
}

for (const family of switching) {
  const { Root, Trigger, Content, Overlay, Handle, Close, props, scope } = family
  const anchored = family.placement === 'anchored'

  test(`${scope}: sheet changes the open overlay without an event`, async () => {
    const sheet = ref(false), slots = []
    const { events, listeners } = recorder()
    const view = await mount(() => h(Root, { ...props, sheet: sheet.value, ...listeners }, {
      default: (slot) => { slots.push(slot.sheet); return [
        h(Trigger, null, { default: () => 'Open' }), h(Overlay),
        h(Content, null, { default: () => [h(Handle), h(Close, { 'data-probe': 'dismiss' }), h('input', { 'data-probe': 'field', value: 'kept' }), family.body()] }),
      ] },
    }))
    family.open(view)
    // A menu hands the focus to its item once it is placed.
    await new Promise((resolve) => { setTimeout(resolve, 30) })
    const content = view.part('content'), field = view.probe('field')
    const base = { modal: content.getAttribute('aria-modal'), popup: view.part('trigger').getAttribute('aria-haspopup') }
    const assertBase = () => {
      assert.equal(content.dataset.placement, family.placement)
      assert.equal(content.getAttribute('aria-modal'), base.modal)
      assert.equal(content.hasAttribute('data-swipe-direction'), false)
      assert.equal(view.part('handle'), null)
      assert.equal(view.part('overlay') === null, anchored)
      assert.equal(slots.at(-1), false)
    }
    assertBase()
    field.focus()
    events.length = 0
    sheet.value = true
    await settle()
    assert.ok(view.part('content') === content, 'the content is not replaced')
    assert.ok(document.activeElement === field, 'focus stays where it was')
    assert.equal(field.value, 'kept')
    assert.equal(content.dataset.placement, 'edge')
    assert.equal(content.dataset.side, 'bottom')
    assert.equal(view.part('overlay').dataset.placement, 'edge')
    assert.equal(view.part('overlay').inert, false)
    assert.notEqual(view.part('handle'), null)
    if (family.haspopup === 'dialog') assert.equal(content.getAttribute('aria-modal'), 'true')
    assert.equal(document.body.style.overflow, 'hidden', 'a sheet is modal')
    assert.equal(view.part('trigger').getAttribute('aria-haspopup'), base.popup)
    assert.equal(slots.at(-1), true)

    sheet.value = false
    await settle()
    assertBase()
    assert.ok(document.activeElement === field)
    assert.deepEqual(events, [])

    sheet.value = true
    await settle()
    view.probe('dismiss').click()
    await settle()
    assert.deepEqual(events, ['request:false:close-button', 'update:false', 'afterClose'])
    assert.equal(document.body.style.overflow, '')
    view.dispose()
  })

  test(`${scope}: a value that arrives with the opening applies at once and stays through the exit`, async () => {
    const open = ref(false), sheet = ref(false), placements = []
    const view = await mount(() => h(Root, { ...props, unmountOnExit: false, open: open.value, sheet: sheet.value }, {
      default: () => [h(Trigger, null, { default: () => 'Open' }), h(Overlay), h(Content, {
        style: { transitionProperty: 'opacity', transitionDuration: '20ms' },
      }, { default: () => [h(Handle), family.body()] })],
    }))
    const content = view.part('content')
    const observer = new MutationObserver(() => { if (!content.hidden) placements.push(content.dataset.placement) })
    observer.observe(content, { attributes: true })
    open.value = true
    sheet.value = true
    await settle()
    assert.equal(content.hidden, false)
    assert.deepEqual([...new Set(placements)], ['edge'])

    open.value = false
    sheet.value = false
    await settle()
    assert.equal(content.dataset.state, 'closed')
    assert.equal(content.hidden, false, 'the exit still plays')
    assert.equal(content.dataset.placement, 'edge')
    assert.notEqual(view.part('handle'), null)
    observer.disconnect()
    await new Promise((resolve) => { setTimeout(resolve, 25) })
    content.dispatchEvent(new window.Event('transitionend', { bubbles: true }))
    await settle()
    assert.equal(content.hidden, true)
    assert.equal(content.dataset.placement, family.placement)
    view.dispose()
  })

  test(`${scope}: only a mounted Handle lets a swipe close the sheet`, async () => {
    const handle = ref(false)
    const { events, listeners } = recorder()
    const view = await mount(() => h(Root, { ...props, sheet: true, defaultOpen: true, ...listeners }, {
      default: () => [h(Trigger, null, { default: () => 'Open' }), h(Overlay), h(Content, null, { default: () => [handle.value ? h(Handle) : null, family.body()] })],
    }))
    const content = view.part('content')
    swipeDown(content)
    await settle()
    assert.deepEqual(events, [])
    handle.value = true
    await settle()
    handle.value = false
    await settle()
    swipeDown(content)
    await settle()
    assert.deepEqual(events, [])
    handle.value = true
    await settle()
    swipeDown(view.part('handle'))
    await settle()
    assert.deepEqual(events, ['request:false:swipe', 'update:false', 'afterClose'])
    view.dispose()
  })
}

// A context menu opens from an area and the editable families from their input, so neither has a trigger to disable.
for (const { scope, trigger, props, Root, Trigger, Content, body, describes } of families.filter((family) => family.trigger === undefined && family.scope !== 'context-menu')) {
  test(`${scope}: the trigger keeps its own disabled state and adds that of the root`, async () => {
    const writes = {
      disabled: (own) => h(Trigger, { disabled: own }, { default: () => 'Open' }),
      'aria-disabled': (own) => h(Trigger, { 'aria-disabled': own ? 'true' : undefined }, { default: () => 'Open' }),
      child: (own) => h(Trigger, { asChild: true }, { default: () => h('button', { disabled: own }, 'Open') }),
    }
    // The date picker of this table renders its trigger itself, so nothing reaches it from outside.
    if (scope === 'date-picker') {
      writes.disabled = (own) => h(dates.DatePickerTrigger, { disabled: own }, { default: () => 'Open' })
      writes['aria-disabled'] = (own) => h(dates.DatePickerTrigger, { 'aria-disabled': own ? 'true' : undefined }, { default: () => 'Open' })
      writes.child = (own) => h(dates.DatePickerTrigger, { asChild: true }, { default: () => h('button', { disabled: own }, 'Open') })
    }
    for (const [way, write] of Object.entries(writes)) {
      const own = ref(true), root = ref(false), open = ref(false), position = ref(false)
      const view = await mount(() => h(Root, { ...props, disabled: root.value, open: open.value, position: position.value && {} }, {
        default: () => [write(own.value), h(Content, null, { default: body })],
      }))
      const state = () => { const element = view.part('trigger'); return [element.disabled, element.getAttribute('aria-disabled')] }
      const authored = way === 'aria-disabled' ? [false, 'true'] : [true, null]
      assert.deepEqual(state(), authored, `${way}: connected`)
      open.value = true; await settle(); assert.deepEqual(state(), authored, `${way}: open`)
      open.value = false; await settle(); assert.deepEqual(state(), authored, `${way}: closed`)
      root.value = true; await settle(); assert.deepEqual(state(), [true, 'true'], `${way}: disabled root`)
      root.value = false; await settle(); assert.deepEqual(state(), authored, `${way}: enabled root`)
      own.value = false; await settle(); assert.deepEqual(state(), [false, null], `${way}: enabled by the application`)
      root.value = true; await settle(); assert.deepEqual(state(), [true, 'true'], `${way}: disabled root again`)
      own.value = true; await settle(); assert.deepEqual(state(), [true, 'true'], `${way}: disabled by both`)
      root.value = false; await settle(); assert.deepEqual(state(), authored, `${way}: left by the root`)
      view.dispose()
    }
  })

  // Focus alone explains a trigger, also one that is not available.
  if (!describes) test(`${scope}: a trigger marked as unavailable opens nothing`, async () => {
    for (const unmountOnExit of [false, true]) {
      const { events, listeners } = recorder()
      const view = await mount(() => h(Root, { ...props, unmountOnExit, position: false, ...listeners }, {
        default: () => [h(scope === 'date-picker' ? dates.DatePickerTrigger : Trigger, { 'aria-disabled': 'true' }, { default: () => 'Open' }), h(Content, null, { default: body })],
      }))
      press(view)
      await settle()
      assert.deepEqual(events, [])
      view.dispose()
    }
  })
}

// The tooltip closes with its trigger, which its owner makes inert.
for (const { scope, props, Root, Trigger, Content, body } of families.filter((family) => !family.describes)) {
  test(`${scope}: a child plays its own exit when its owner closes`, async () => {
    const [{ Root: OwnerRoot, Content: OwnerContent }] = families
    // An exit ends with an event after its duration, so the child ends first and the owner not on its own.
    const motion = (milliseconds) => ({ style: { transitionProperty: 'opacity', transitionDuration: `${milliseconds}ms` } })
    for (const accepts of [true, false]) {
      const owner = ref(true), open = ref(true), closed = []
      const view = await mount(() => h(OwnerRoot, { open: owner.value, autoFocus: false, onAfterClose: () => { closed.push('owner') } }, {
        default: () => h(OwnerContent, { ...motion(100), 'data-probe': 'owner' }, { default: () => h(Root, {
          ...props, open: open.value, position: false, autoFocus: false, unmountOnExit: false,
          'onUpdate:open': (next) => { if (accepts) open.value = next }, onAfterClose: () => { closed.push('child') },
        }, { default: () => [h(Trigger, null, { default: () => 'Open' }), h(Content, { ...motion(20), 'data-probe': 'child' }, { default: body })] }) }),
      }))
      const surfaces = [view.probe('owner'), view.probe('child')]
      const read = (surface) => [surface.dataset.state, surface.hidden, surface.inert]
      const end = async (surface) => {
        await new Promise((resolve) => setTimeout(resolve, Number.parseInt(surface.style.transitionDuration, 10) + 5))
        surface.dispatchEvent(new Event('transitionend'))
        await settle()
      }
      for (const surface of surfaces) assert.deepEqual(read(surface), ['open', false, false])
      owner.value = false
      await settle()
      for (const surface of surfaces) assert.deepEqual(read(surface), ['closed', false, true])
      if (!accepts) {
        // The owner returns during the exit, and the child with it.
        owner.value = true
        await settle()
        for (const surface of surfaces) assert.deepEqual(read(surface), ['open', false, false])
        owner.value = false
        await settle()
      }
      await end(surfaces[1])
      assert.equal(surfaces[1].hidden, true)
      assert.deepEqual(closed, accepts ? ['child'] : [])
      await end(surfaces[0])
      assert.deepEqual(closed, accepts ? ['child', 'owner'] : ['owner'])
      owner.value = true
      await settle()
      assert.deepEqual(read(surfaces[1]).slice(0, 2), accepts ? ['closed', true] : ['open', false])
      view.dispose()
    }
  })
}

test('an owner that unmounts on exit waits for everything opened from it', async () => {
  const { PopoverRoot, PopoverContent } = popoverModule, [{ Root: OwnerRoot, Content: OwnerContent }] = families
  const motion = (milliseconds) => ({ style: { transitionProperty: 'opacity', transitionDuration: `${milliseconds}ms` } })
  const owner = ref(true), closed = []
  const level = (name, milliseconds, body) => h(PopoverRoot, { defaultOpen: true, unmountOnExit: true, position: false, onAfterClose: () => { closed.push(name) } }, {
    default: () => h(PopoverContent, { ...motion(milliseconds), 'data-probe': name }, { default: body }),
  })
  const view = await mount(() => h(OwnerRoot, { open: owner.value, unmountOnExit: true, onAfterClose: () => { closed.push('owner') } }, {
    default: () => h(OwnerContent, { ...motion(10), 'data-probe': 'owner' }, { default: () => level('middle', 20, () => level('last', 60, () => 'Text')) }),
  }))
  const surfaces = ['owner', 'middle', 'last'].map(view.probe)
  owner.value = false
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 25))
  for (const surface of surfaces.slice(0, 2)) surface.dispatchEvent(new Event('transitionend'))
  await settle()
  assert.deepEqual(surfaces.map((surface) => [surface.isConnected, surface.hidden]), [[true, true], [true, true], [true, false]])
  assert.deepEqual(closed, [])
  await new Promise((resolve) => setTimeout(resolve, 40))
  surfaces[2].dispatchEvent(new Event('transitionend'))
  await settle()
  await settle()
  assert.deepEqual(closed, ['last', 'middle', 'owner'])
  assert.deepEqual(surfaces.map((surface) => surface.isConnected), [false, false, false])
  view.dispose()
})

// What a resting pointer does with a tooltip and with a popover that opens on hover, wherever their content is.
const hovering = {
  tooltip: { ...families.at(-1), timing: { openDelay: 100, closeDelay: 50 } },
  popover: { ...families.find(({ scope }) => scope === 'popover'), timing: { hover: popoverModule.createPopoverHover({ openDelay: 100, closeDelay: 50 }) } },
}
const rest = (element, type, init = {}) => { element.dispatchEvent(new window.PointerEvent(type, { pointerType: 'mouse', ...init })) }

for (const [name, { Root, Trigger, Content, timing }] of Object.entries(hovering)) {
  for (const unmountOnExit of [false, true]) {
    const content = unmountOnExit ? 'content that mounts on opening' : 'mounted content'
    test(`${name}: ${content} opens and closes with the delays of a resting pointer`, async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] })
      const { events, state, listeners } = recorder()
      const view = await mount(() => h(Root, { ...timing, unmountOnExit, position: false, ...listeners }, { default: () => [h(Trigger), h(Content, null, { default: () => h('input') })] }))
      const trigger = view.part('trigger'), open = () => trigger.dataset.state === 'open'
      const wait = async (milliseconds) => { t.mock.timers.tick(milliseconds); await settle() }
      for (let round = 0; round < 3; round += 1) {
        rest(trigger, 'pointerenter'); await wait(99)
        assert.deepEqual([open(), view.part('content') !== null], [false, !unmountOnExit])
        rest(trigger, 'pointerleave'); await wait(1000)
        assert.equal(open(), false, 'a pointer that only passes opens nothing')
        assert.deepEqual(events.splice(0), [])
        rest(trigger, 'pointerenter', { pointerType: 'touch' }); await wait(1000)
        assert.equal(open(), false)

        rest(trigger, 'pointerenter'); await wait(100)
        assert.equal(open(), true)
        assert.equal(view.part('content').dataset.inputMethod, 'pointer')
        assert.notEqual(document.activeElement, view.part('content').querySelector('input'), 'it takes no focus')
        rest(trigger, 'pointerleave'); await wait(20)
        rest(view.part('content'), 'pointerenter'); await wait(1000)
        assert.equal(open(), true, 'the pointer may move into the content')
        rest(view.part('content'), 'pointerleave'); await wait(49)
        assert.equal(open(), true)
        await wait(1)
        assert.deepEqual([open(), view.part('content') !== null], [false, !unmountOnExit])
        assert.deepEqual(events.splice(0), ['request:true:-', 'update:true', 'request:false:trigger', 'update:false', 'afterClose'])
      }
      state.refuse = true
      rest(trigger, 'pointerenter'); await wait(100)
      assert.equal(open(), false)
      assert.deepEqual(events.splice(0), ['request:true:-'])
      rest(trigger, 'pointerleave'); view.dispose()
      rest(trigger, 'pointerenter'); await wait(1000)
      assert.deepEqual(events, [])
    })

    test(`${name}: ${content} opens nothing for a pointer that its page left behind`, async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] })
      const shown = ref(true), changes = []
      const Page = { render: () => h(Root, { ...timing, unmountOnExit, position: false, 'onUpdate:open': (next) => { changes.push(next) } }, { default: () => [h(Trigger), h(Content)] }) }
      const view = await mount(() => h(KeepAlive, null, { default: () => shown.value ? h(Page) : h({ render: () => null }) }))
      const trigger = view.part('trigger')
      rest(trigger, 'pointerenter')
      shown.value = false; await settle(); t.mock.timers.tick(1000)
      assert.deepEqual(changes, [])
      shown.value = true; await settle(); t.mock.timers.tick(1000)
      assert.deepEqual(changes, [])
      rest(trigger, 'pointerenter'); t.mock.timers.tick(100); await settle()
      assert.deepEqual(changes, [true])
      view.dispose()
    })
  }
}

test('tooltip: content that mounts on opening keeps one pointer tooltip and the shared delay of its group', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const { Root, Trigger, Content, timing } = hovering.tooltip
  for (const group of [undefined, tooltips.createTooltipGroup({ skipDelay: 300 })]) {
    const view = await mount(() => ['first', 'second'].map((value) => h(Root, { ...timing, group, unmountOnExit: true, position: false, key: value }, {
      default: () => [h(Trigger, { 'data-probe': value }), h(Content, { 'data-probe': `${value}-content` })],
    })))
    const [first, second] = ['first', 'second'].map(view.probe)
    const state = () => ['first', 'second'].map((value) => view.probe(`${value}-content`) !== null)
    rest(first, 'pointerenter'); t.mock.timers.tick(100); await settle()
    assert.deepEqual(state(), [true, false])
    rest(first, 'pointerleave', { clientX: 900 }); rest(second, 'pointerenter'); await settle()
    assert.deepEqual(state(), [false, group !== undefined], 'only a group skips the delay for the next one')
    t.mock.timers.tick(100); await settle()
    assert.deepEqual(state(), [false, true])
    view.dispose()
  }
})

test('popover: hover keeps the anchored placement', async () => {
  const { createPopoverHover, PopoverRoot, PopoverTrigger, PopoverContent, PopoverOverlay } = popoverModule
  const hover = shallowRef(createPopoverHover())
  const view = await mount(() => h(PopoverRoot, { sheet: true, defaultOpen: true, hover: hover.value }, {
    default: () => [h(PopoverTrigger), h(PopoverOverlay), h(PopoverContent)],
  }))
  assert.equal(view.part('content').dataset.placement, 'anchored')
  assert.equal(view.part('overlay'), null)
  hover.value = undefined
  await settle()
  assert.equal(view.part('content').dataset.placement, 'edge')
  view.dispose()
})

test('popover: a sheet without an anchor stays one and says so once', async () => {
  const { PopoverRoot, PopoverAnchor, PopoverContent } = popoverModule
  const sheet = ref(true), anchor = ref(false), warnings = []
  const warn = console.warn
  console.warn = (message) => { warnings.push(message) }
  try {
    const view = await mount(() => h(PopoverRoot, { sheet: sheet.value, defaultOpen: true }, {
      default: () => [anchor.value ? h(PopoverAnchor) : null, h(PopoverContent)],
    }))
    sheet.value = false
    await settle()
    assert.equal(view.part('content').dataset.placement, 'edge')
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /no anchor/u)
    anchor.value = true
    await settle()
    assert.equal(view.part('content').dataset.placement, 'anchored')
    assert.equal(warnings.length, 1)
    view.dispose()
  } finally { console.warn = warn }
})
