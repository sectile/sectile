import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createSelect } from '../.verification-dist/select.js'
import { createCombobox } from '../.verification-dist/combobox.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createPopover } from '../.verification-dist/popover.js'
import { createTreeSelect } from '../.verification-dist/tree-select.js'
import { connectDateField } from '../.verification-dist/temporal/date-field.js'
import { connectDatePicker, createDatePicker, createDatePickerController } from '../.verification-dist/temporal/date-picker.js'
import { connectDateRangeField } from '../.verification-dist/temporal/date-range-field.js'
import { connectDateRangePicker, createDateRangePicker, createDateRangePickerController } from '../.verification-dist/temporal/date-range-picker.js'
import { connectDateTimePicker, createDateTimePicker, createDateTimePickerController } from '../.verification-dist/temporal/date-time-picker.js'
import {
  connectDateTimeRangePicker, createDateTimeRangePicker, createDateTimeRangePickerController,
} from '../.verification-dist/temporal/date-time-range-picker.js'
import { createTimePickerPopup } from '../.verification-dist/temporal/time-picker.js'

const settle = async () => { for (let turn = 0; turn < 4; turn++) await new Promise((resolve) => setTimeout(resolve, 0)) }

/** The surface sits outside the root, as in a portal, and holds a button beside the options. */
function fixture() {
  const window = new Window({ url: 'https://sectile.dev/' })
  const frames = []
  window.requestAnimationFrame = (callback) => frames.push(callback)
  window.cancelAnimationFrame = (handle) => { frames[handle - 1] = () => {} }
  window.ResizeObserver = window.IntersectionObserver = class { observe() {} disconnect() {} }
  const { document } = window
  Object.defineProperties(document.documentElement, {
    clientWidth: { configurable: true, value: 400 }, clientHeight: { configurable: true, value: 400 },
  })
  document.body.innerHTML = '<div id="root"><button id="trigger">open</button><input id="input"></div><button id="outside">next</button><section id="surface"><div id="list"><div id="a"></div><div id="b"></div></div><button id="beside">help</button></section>'
  const get = (id) => document.getElementById(id)
  const place = (element, x, y, width = 40, height = 20) => {
    element.getBoundingClientRect = () => ({ x, y, width, height, top: y, left: x, right: x + width, bottom: y + height })
    element.getClientRects = () => [element.getBoundingClientRect()]
    Object.defineProperties(element, { offsetWidth: { configurable: true, value: width }, offsetHeight: { configurable: true, value: height } })
  }
  for (const id of ['trigger', 'input', 'outside', 'surface', 'a', 'b', 'beside']) place(get(id), 100, 100)
  const flush = () => { for (const callback of frames.splice(0)) callback(0) }
  const key = (target, value) => {
    const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }
  const click = (target, detail = 1) => target.dispatchEvent(new window.MouseEvent('click', { detail, bubbles: true, cancelable: true }))
  return { window, document, place, flush, key, click, root: get('root'), trigger: get('trigger'), input: get('input'), outside: get('outside'), surface: get('surface'), list: get('list'), a: get('a'), b: get('b'), beside: get('beside') }
}

const families = {
  select: (view, options) => {
    const connection = createSelect({ root: view.root, trigger: view.trigger, popup: view.surface, list: view.list, items: ['a', 'b'], ...options })
    connection.setItemAttributes(view.a, 'a'); connection.setItemAttributes(view.b, 'b')
    return connection
  },
  cascade: (view, options) => {
    const connection = createCascadeSelect({ root: view.root, trigger: view.trigger, popup: view.surface, nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }], ...options })
    connection.setColumnAttributes(view.list)
    connection.setItemAttributes(view.a, 'a'); connection.setItemAttributes(view.b, 'b')
    return connection
  },
}
const valueOf = (connection) => { const { state } = connection.getSnapshot(); return state.choice === undefined ? state.value : state.choice.selection.selected[0] ?? null }
const isOpen = (connection) => connection.getSnapshot().state.open

/** Runs one scenario for each family with its own page. */
async function each(options, scenario) {
  for (const [name, create] of Object.entries(families)) {
    const view = fixture(), log = []
    const connection = create(view, typeof options === 'function' ? options(log) : options)
    try { await scenario({ name, connection, log, ...view }) }
    finally { connection.disconnect(); view.window.close() }
  }
}

test('a select list carries the listbox role and name, and its surface stays plain', () => {
  const view = fixture()
  const select = families.select(view, { position: false, label: 'City', readOnly: true })
  try {
    assert.deepEqual(['role', 'aria-label', 'aria-readonly'].map((name) => view.list.getAttribute(name)), ['listbox', 'City', 'true'])
    assert.deepEqual(['role', 'aria-label', 'aria-readonly'].map((name) => view.surface.getAttribute(name)), [null, null, null])
  } finally { select.disconnect(); view.window.close() }
})

test('a popup outside the root takes keys from its options, and a control beside them keeps its own', async () => {
  await each({ position: false }, async ({ name, connection, trigger, a, b, beside, key, document }) => {
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(isOpen(connection), true, name)
    assert.equal(document.activeElement, a, name)
    assert.equal(key(a, 'ArrowDown').defaultPrevented, true, name); await settle()
    assert.equal(document.activeElement, b, name)
    for (const value of ['Enter', ' ', 'ArrowUp']) assert.equal(key(beside, value).defaultPrevented, false, `${name}: ${value}`)
    assert.equal(valueOf(connection), null, name)
    key(b, 'Enter')
    assert.deepEqual([valueOf(connection), isOpen(connection)], ['b', false], name)
    assert.equal(document.activeElement, trigger, name)
  })
})

test('Escape closes from anywhere in the popup and returns focus', async () => {
  await each((log) => ({ position: false, onOpenChange: (open, details) => { log.push([open, details.inputMethod, details.reason]) } }), async ({ name, connection, log, trigger, beside, key, document }) => {
    connection.handleEvent('open'); log.length = 0
    beside.focus()
    assert.equal(key(beside, 'Escape').defaultPrevented, true, name)
    assert.deepEqual(log, [[false, 'keyboard', 'escape']], name)
    assert.equal(document.activeElement, trigger, name)
  })
})

test('every input names its cause in one request before the change', async () => {
  await each((log) => ({
    position: false,
    onOpenChangeRequest: ({ open, reason, inputMethod, event, trigger, cancelable }) => { log.push([open ? 'open' : 'close', reason, inputMethod, event?.type, trigger?.id, cancelable]) },
  }), async ({ name, connection, log, trigger, a, outside, document, window, key, click }) => {
    const take = () => log.splice(0)
    click(trigger)
    assert.deepEqual(take(), [['open', undefined, 'pointer', 'click', 'trigger', true]], name)
    click(trigger, 0)
    assert.deepEqual(take(), [['close', 'trigger', 'keyboard', 'click', 'trigger', true]], name)
    key(trigger, 'ArrowDown'); await settle()
    assert.deepEqual(take(), [['open', undefined, 'keyboard', 'keydown', 'trigger', true]], name)
    key(a, 'ArrowDown')
    assert.deepEqual(take(), [], `${name}: moving inside asks nothing`)
    click(a)
    assert.deepEqual(take(), [['close', 'select', 'pointer', 'click', undefined, true]], name)
    connection.handleEvent('open'); take()
    outside.focus()
    a.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: outside }))
    assert.deepEqual(take(), [['close', 'focus-leave', 'programmatic', 'focusout', undefined, true]], name)
    assert.equal(document.activeElement, outside, `${name}: focus stays where it went`)
    connection.handleEvent('open'); connection.handleEvent('close')
    assert.deepEqual(take().map(([, reason, , , , cancelable]) => [reason, cancelable]), [[undefined, true], ['programmatic', false]], name)
  })
})

test('a refused opening changes nothing, and a refused selection keeps the value and the open popup', async () => {
  let refuse = true
  await each((log) => ({
    position: false,
    onOpenChangeRequest: (details) => { if (refuse) details.cancel() },
    onValueChange: (value) => { log.push(['value', value]) },
    onOpenChange: (open) => { log.push(['open', open]) },
  }), async ({ name, connection, log, trigger, a, b, key, click, document }) => {
    refuse = true
    key(trigger, 'ArrowDown'); click(trigger)
    assert.equal(isOpen(connection), false, name)
    assert.deepEqual(log, [], name)
    refuse = false
    key(trigger, 'ArrowDown'); await settle(); log.length = 0
    refuse = true
    click(b)
    assert.deepEqual([valueOf(connection), isOpen(connection)], ['b', true], name)
    assert.deepEqual(log, [['value', 'b']], `${name}: no open change was reported`)
    assert.notEqual(document.activeElement, trigger, `${name}: focus stays in the popup`)
    assert.equal(connection.getLayerOrder() === null, false, name)
    refuse = false
    click(a)
    assert.deepEqual([valueOf(connection), isOpen(connection)], ['a', false], name)
  })
})

test('a handler that releases the control during a request ends the change', async () => {
  for (const [name, create] of Object.entries(families)) {
    const view = fixture(), changes = []
    let connection
    connection = create(view, { position: false, onOpenChangeRequest: () => { connection.disconnect() }, onOpenChange: (open) => { changes.push(open) } })
    try {
      view.click(view.trigger)
      assert.deepEqual(changes, [], name)
    } finally { connection.disconnect(); view.window.close() }
  }
})

test('the option of the first opening is focused once the popup is placed', async () => {
  await each({}, async ({ name, trigger, a, surface, key, flush, document }) => {
    trigger.focus()
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(surface.style.visibility, 'hidden', `${name}: not placed yet`)
    assert.equal(document.activeElement, trigger, name)
    flush(); await settle(); flush()
    assert.notEqual(surface.style.visibility, 'hidden', name)
    assert.equal(document.activeElement, a, name)
  })
})

test('an owner that accepts the opening after the key still gets the option focused, and one that refuses it keeps the focus', async () => {
  for (const accepts of [true, false]) {
    let owned
    await each(() => ({ open: false, onOpenChange: (open) => { if (accepts) queueMicrotask(() => { owned.syncControlledValues({ open }) }) } }), async ({ name, connection, trigger, a, key, flush, document }) => {
      owned = connection
      trigger.focus()
      key(trigger, 'ArrowDown'); await settle(); flush(); await settle()
      assert.equal(isOpen(connection), accepts, name)
      assert.equal(document.activeElement.id, accepts ? a.id : trigger.id, name)
    })
  }
})

test('a popup that its owner opens takes the person in, at the highlight, the value or the first item', async () => {
  for (const [options, reached] of [[{}, 'a'], [{ value: 'b' }, 'b'], [{ highlightedValue: 'b' }, 'b'], [{ highlightedValue: null }, 'a']]) {
    const told = []
    await each(() => ({ position: false, open: false, onHighlightedValueChange: (id) => { told.push(id) }, ...options }), async ({ name, connection, outside, document }) => {
      outside.focus()
      assert.equal(connection.syncControlledValues({ ...options, open: true }).ok, true)
      await settle()
      if (options.highlightedValue === null) {
        assert.deepEqual([document.activeElement.id, told.splice(0)], [outside.id, [reached]], `${name}: the owner of the highlight is asked first`)
        connection.syncControlledValues({ open: true, highlightedValue: reached }); await settle()
        return
      }
      assert.equal(document.activeElement.id, reached, `${name} ${JSON.stringify(options)}`)
    })
  }
})

test('a popup lines up with the start of its control, also after its position options are replaced', async () => {
  await each({ defaultOpen: true }, async ({ name, connection, trigger, surface, place, flush }) => {
    place(trigger, 100, 100, 200, 20); place(surface, 0, 0, 40, 20)
    connection.refresh(); flush()
    assert.equal(surface.dataset.align, 'start', name)
    connection.syncPosition({ side: 'top' }); flush()
    assert.deepEqual([surface.dataset.side, surface.dataset.align], ['top', 'start'], name)
    connection.syncPosition({ align: 'end' }); flush()
    assert.equal(surface.dataset.align, 'end', name)
  })
})

test('a popup hides with its control, and a key on the control brings both back', async () => {
  await each({ defaultOpen: true }, async ({ name, connection, trigger, surface, place, flush, key, document }) => {
    connection.refresh(); flush()
    place(trigger, 100, -200)
    connection.refresh(); flush()
    assert.equal(surface.hasAttribute('data-anchor-concealed'), true, name)
    assert.equal(isOpen(connection), true, name)
    let scrolled = 0
    trigger.scrollIntoView = () => { scrolled += 1; place(trigger, 100, 100) }
    trigger.focus()
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(scrolled, 1, name)
    for (let turn = 0; turn < 3; turn++) { connection.refresh(); flush(); await settle() }
    assert.equal(surface.hasAttribute('data-anchor-concealed'), false, name)
    assert.equal(document.activeElement.id, 'b', `${name}: a list that starts open stands on its first item`)
  })
})

test('a removed control asks to close, and a popup told to keep stays as it is', async () => {
  await each((log) => ({ defaultOpen: true, onOpenChangeRequest: ({ reason }) => { log.push(reason) } }), async ({ name, connection, log, trigger, flush }) => {
    connection.refresh(); flush()
    trigger.remove()
    connection.refresh(); flush()
    assert.deepEqual([log, isOpen(connection)], [['anchor-hidden'], false], name)
  })
  await each({ defaultOpen: true, whenAnchorHidden: 'keep' }, async ({ name, connection, trigger, surface, place, flush }) => {
    connection.refresh(); flush()
    place(trigger, 100, -200)
    connection.refresh(); flush()
    assert.deepEqual([surface.hasAttribute('data-anchor-concealed'), isOpen(connection)], [false, true], name)
  })
})

/** Families whose control is a text input that keeps the focus. The tree select puts its role on the surface. */
const editable = {
  combobox: (view, options) => {
    const connection = createCombobox({ input: view.input, popup: view.surface, items: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }],
      ...options, ...(options.onOpenChange && { onOpenChange: ({ value, ...details }) => options.onOpenChange(value, details) }), ...(options.onValueChange && { onValueChange: ({ value }) => options.onValueChange(value) }) })
    connection.setItemAttributes(view.a, { id: 'a' }); connection.setItemAttributes(view.b, { id: 'b' })
    return connection
  },
  tree: (view, options) => {
    const connection = createTreeSelect({ input: view.input, popup: view.surface, nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }],
      ...options, ...(options.onValueChange && { onValueChange: ([value]) => options.onValueChange(value) }) })
    connection.setItemAttributes(view.a, { id: 'a' }); connection.setItemAttributes(view.b, { id: 'b' })
    return connection
  },
}
const editableOpen = (connection) => { const { state } = connection.getSnapshot(); return state.popupOpen ?? state.open }
const editableValue = (connection) => { const { state } = connection.getSnapshot(); return state.value ?? state.selection?.selected[0] ?? null }
const type = (view, text) => {
  view.input.value = text; view.input.setSelectionRange(text.length, text.length)
  view.input.dispatchEvent(new view.window.InputEvent('input', { inputType: 'insertText', bubbles: true }))
}
async function eachEditable(options, scenario) {
  for (const [name, create] of Object.entries(editable)) {
    const view = fixture(), log = []
    const connection = create(view, typeof options === 'function' ? options(log) : options)
    try { await scenario({ name, connection, log, ...view, view }) }
    finally { connection.disconnect(); view.window.close() }
  }
}

test('an editable choice names the cause of every open change', async () => {
  await eachEditable((log) => ({
    position: false,
    onOpenChangeRequest: ({ open, reason, inputMethod, event, trigger, cancelable }) => { log.push([open ? 'open' : 'close', reason, inputMethod, event?.type, trigger?.id, cancelable]) },
  }), async ({ name, connection, log, view, input, a, outside, document, window, key, click }) => {
    const take = () => log.splice(0)
    input.focus()
    type(view, 'q'); type(view, 'qu')
    assert.deepEqual(take(), [['open', undefined, 'keyboard', 'input', 'input', true]], `${name}: typing on asks nothing`)
    assert.equal(key(input, 'Escape').defaultPrevented, true, name)
    assert.deepEqual(take(), [['close', 'escape', 'keyboard', 'keydown', undefined, true]], name)
    type(view, ''); take()
    key(input, 'Escape'); take()
    key(input, 'ArrowDown')
    assert.deepEqual(take(), [['open', undefined, 'keyboard', 'keydown', 'input', true]], name)
    click(a)
    assert.deepEqual(take(), [['close', 'select', 'pointer', 'click', undefined, true]], name)
    key(input, 'ArrowDown'); take()
    outside.focus()
    input.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: outside }))
    assert.deepEqual(take(), [['close', 'focus-leave', 'programmatic', 'focusout', undefined, true]], name)
    assert.equal(document.activeElement, outside, `${name}: focus stays where it went`)
    key(input, 'ArrowDown'); take()
    connection.handleEvent('close', { reason: 'close-button', inputMethod: 'pointer' })
    assert.deepEqual(take(), [['close', 'close-button', 'pointer', undefined, undefined, true]], name)
  })
})

test('a refused opening keeps the typed text, and a refused choice keeps the value and the open popup', async () => {
  let refuse = true
  await eachEditable((log) => ({
    position: false,
    onOpenChangeRequest: (details) => { if (refuse) details.cancel() },
    onValueChange: (value) => { log.push(['value', value]) }, onOpenChange: (open) => { log.push(['open', open]) },
  }), async ({ name, connection, log, view, input, b, key, click }) => {
    refuse = true
    key(input, 'ArrowDown')
    assert.deepEqual([editableOpen(connection), log], [false, []], name)
    type(view, 'x'); await settle()
    assert.deepEqual([input.value, editableOpen(connection), connection.getLayerOrder()], ['x', false, null], name)
    type(view, ''); await settle()
    refuse = false
    key(input, 'ArrowDown'); log.length = 0
    refuse = true
    click(b)
    assert.deepEqual([editableValue(connection), editableOpen(connection), log], ['b', true, [['value', 'b']]], name)
    assert.equal(key(input, 'Escape').defaultPrevented, true, `${name}: a refused close still consumes Escape`)
    assert.equal(editableOpen(connection), true, name)
  })
})

test('Escape belongs to the input method while it composes', async () => {
  await eachEditable({ position: false, defaultOpen: true }, async ({ name, connection, input, window, key }) => {
    input.dispatchEvent(new window.Event('compositionstart'))
    assert.equal(key(input, 'Escape').defaultPrevented, false, name)
    assert.equal(editableOpen(connection), true, name)
  })
})

test('controls beside the options keep their keys', async () => {
  await eachEditable({ position: false, defaultOpen: true }, async ({ name, connection, beside, input, key, document }) => {
    const { revision } = connection.getSnapshot()
    for (const value of ['ArrowDown', 'Enter', ' ', 'Home']) assert.equal(key(beside, value).defaultPrevented, false, `${name}: ${value}`)
    assert.equal(connection.getSnapshot().revision, revision, name)
    beside.focus(); key(beside, 'Escape')
    assert.equal(editableOpen(connection), false, name)
    assert.equal(document.activeElement, input, `${name}: focus inside the popup returns to the input`)
  })
})

test('closing leaves focus outside the popup alone', async () => {
  await eachEditable({ position: false, defaultOpen: true }, async ({ name, connection, document }) => {
    document.activeElement?.blur?.()
    connection.handleEvent('close')
    assert.equal(document.activeElement, document.body, name)
  })
})

test('the popup comes and goes without touching the text, the composition or the open state', async () => {
  await eachEditable({ position: false, popup: undefined }, async ({ name, connection, view, window, input, surface, a, key, click }) => {
    assert.equal(input.hasAttribute('aria-controls'), false, name)
    key(input, 'ArrowDown')
    assert.deepEqual([editableOpen(connection), connection.getLayerOrder()], [true, null], name)
    input.dispatchEvent(new window.Event('compositionstart'))
    input.value = 'ㅎ'; input.setSelectionRange(1, 1)
    input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertCompositionText', bubbles: true }))
    surface.id = 'late'
    connection.syncPopup(surface, { position: false })
    assert.deepEqual([connection.getLayerOrder() === null, surface.hidden, input.getAttribute('aria-controls'), input.value], [false, false, 'late', 'ㅎ'], name)
    connection.syncPopup(undefined)
    assert.deepEqual([editableOpen(connection), connection.getLayerOrder(), input.hasAttribute('aria-controls'), input.value], [true, null, false, 'ㅎ'], name)
    click(a)
    assert.equal(editableValue(connection), null, `${name}: a released popup no longer chooses`)
    input.value = '하'; input.setSelectionRange(1, 1)
    input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertCompositionText', bubbles: true }))
    input.dispatchEvent(new window.CompositionEvent('compositionend', { data: '하' })); await settle()
    assert.equal(input.value, '하', name)
    const { state } = connection.getSnapshot()
    assert.equal(state.request?.query ?? state.text.snapshot.text, '하', name)
    key(input, 'Escape')
    assert.equal(editableOpen(connection), false, `${name}: Escape also works without a popup`)
    void view
  })
})

test('a popup given to a suspended control waits for it to resume', async () => {
  await eachEditable({ position: false, popup: undefined, defaultOpen: true }, async ({ name, connection, surface }) => {
    connection.suspend(); connection.syncPopup(surface, { position: false })
    assert.deepEqual([connection.getActive(), connection.getLayerOrder(), surface.hidden], [false, null, true], name)
    connection.resume()
    assert.deepEqual([connection.getActive(), connection.getLayerOrder() === null, surface.hidden], [true, false, false], name)
  })
})

test('an editable choice hides with its input, and an arrow key brings both back', async () => {
  await eachEditable({ defaultOpen: true }, async ({ name, connection, input, surface, place, flush, key }) => {
    connection.render(); flush()
    assert.equal(surface.dataset.align, 'start', name)
    place(input, 100, -200)
    connection.render(); flush()
    assert.deepEqual([surface.hasAttribute('data-anchor-concealed'), editableOpen(connection)], [true, true], name)
    input.scrollIntoView = () => { place(input, 100, 100) }
    input.focus(); key(input, 'ArrowDown'); flush()
    assert.equal(surface.hasAttribute('data-anchor-concealed'), false, name)
  })
})

test('a portal move keeps the focused option, and a released control leaves no trace', async () => {
  await each({ position: false }, async ({ name, connection, trigger, surface, list, a, key, document }) => {
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(document.activeElement, a, name)
    connection.prepareMove()
    const target = document.createElement('div'); document.body.append(target)
    surface.remove(); target.append(surface); a.blur()
    connection.completeMove()
    assert.equal(document.activeElement, a, name)
    connection.disconnect()
    assert.deepEqual([connection.getActive(), connection.getLayerOrder(), surface.hasAttribute('data-placement')], [false, null, false], name)
    key(trigger, 'ArrowDown'); key(list, 'ArrowDown')
    assert.equal(document.activeElement, a, `${name}: keys no longer move`)
  })
})

/** Date pickers: a button opens a calendar grid, and the input beside it keeps its own text. */
const day = (value) => ({ year: 2026, month: 1, day: value })
const calendar = (view) => ({ root: view.surface, trigger: view.trigger, grid: view.list, referenceDate: day(1) })
const pickers = Object.fromEntries(Object.entries({
  date: [createDatePicker, 'input'], 'date-range': [createDateRangePicker, 'startInput'],
  'date-time': [createDateTimePicker, 'dateInput'], 'date-time-range': [createDateTimeRangePicker, 'startDateInput'],
}).map(([name, [create, input]]) => [name, (view, options) => {
  const connection = create({ ...calendar(view), [input]: view.input, ...options })
  connection.setCellAttributes(view.a, day(1)); connection.setCellAttributes(view.b, day(2))
  view.a.tabIndex = 0
  return connection
}]))
const pickerOpen = (connection) => { const { state } = connection.getSnapshot(); return state.calendar?.open ?? state.open }
async function eachPicker(options, scenario) {
  const { Element } = globalThis
  for (const [name, create] of Object.entries(pickers)) {
    const view = fixture(), log = []
    globalThis.Element = view.window.Element
    const connection = create(view, typeof options === 'function' ? options(log, view) : options)
    try { await scenario({ name, connection, log, ...view, view }) }
    finally { connection.disconnect(); view.window.close(); globalThis.Element = Element }
  }
}

test('a popup its renderer has just shown is placed before it takes focus', async () => {
  const shown = async ({ name, trigger, a, surface, flush, document }, open) => {
    surface.hidden = true; trigger.focus()
    open(); surface.hidden = false; await settle()
    assert.equal(surface.style.visibility, 'hidden', `${name}: concealed until placed`)
    assert.equal(document.activeElement, trigger, `${name}: focus waits`)
    flush(); await settle()
    assert.equal(document.activeElement, a, name)
  }
  await each({ manageVisibility: false }, (view) => shown(view, () => { view.key(view.trigger, 'ArrowDown') }))
  await eachPicker({ manageVisibility: false }, (view) => shown(view, () => { view.click(view.trigger, 0) }))
})

test('a dialog popup whose anchor changes as it opens takes focus when it has its place, and only then', async () => {
  for (const [name, create] of [['popover', createPopover], ['time picker', createTimePickerPopup]]) {
    const view = fixture(), { surface, trigger, input, list, outside, document } = view
    const focused = () => document.activeElement.id
    if (name !== 'popover') { list.setAttribute('role', 'listbox'); list.tabIndex = 0 }
    surface.hidden = true; trigger.focus()
    const popup = create({ root: surface, trigger, open: false, autoFocus: true, manageVisibility: false })
    try {
      popup.syncControlledValue(true)
      surface.hidden = false; popup.syncPosition({ anchor: input }); popup.refresh()
      assert.deepEqual([surface.style.visibility, focused()], ['hidden', 'trigger'], `${name}: concealed until placed`)
      view.flush(); await settle()
      assert.equal(focused(), name === 'popover' ? 'beside' : 'list', name)
      outside.focus()
      popup.syncPosition({ anchor: trigger }); view.flush(); await settle()
      assert.equal(focused(), 'outside', `${name}: a later placement moves no focus`)
    } finally { popup.disconnect(); view.window.close() }
  }
})

test('a choice hands over the focus it could not deliver to the connection that replaces it', async () => {
  for (const [name, create] of Object.entries(families)) {
    const view = fixture(), { surface, trigger, document } = view
    surface.hidden = true; trigger.focus()
    const previous = create(view, { manageVisibility: false, position: false })
    view.key(trigger, 'ArrowDown')
    assert.equal(previous.takeFocusRequest(), true, name)
    assert.equal(previous.takeFocusRequest(), false, `${name}: once`)
    previous.disconnect()
    const next = create(view, { manageVisibility: false, position: false, defaultOpen: true })
    next.focusCurrent(); await settle()
    assert.equal(document.activeElement.id, 'trigger', `${name}: waits for its surface`)
    surface.hidden = false; next.refresh(); await settle()
    assert.equal(document.activeElement.id, 'a', name)
    assert.equal(next.takeFocusRequest(), false, `${name}: delivered`)
    next.handleEvent('close'); trigger.focus(); next.focusCurrent(); await settle()
    assert.equal(document.activeElement.id, 'trigger', `${name}: closed`)
    next.disconnect(); view.window.close()
  }
})

test('a picker asks before every open change and names its cause', async () => {
  await eachPicker((log) => ({
    position: false,
    onOpenChangeRequest: ({ open, reason, inputMethod, event, trigger, cancelable }) => { log.push([open ? 'open' : 'close', reason, inputMethod, event?.type, trigger?.id, cancelable]) },
  }), async ({ name, connection, log, trigger, a, beside, outside, document, window, key, click }) => {
    const take = () => log.splice(0)
    click(trigger); await settle()
    assert.deepEqual(take(), [['open', undefined, 'pointer', 'click', 'trigger', true]], name)
    assert.equal(document.activeElement, a, name)
    key(a, 'ArrowRight')
    assert.deepEqual(take(), [], `${name}: moving in the grid asks nothing`)
    click(trigger, 0)
    assert.deepEqual(take(), [['close', 'trigger', 'keyboard', 'click', 'trigger', true]], name)
    connection.handleEvent('open'); take()
    beside.focus()
    assert.equal(key(beside, 'Escape').defaultPrevented, true, name)
    assert.deepEqual(take(), [['close', 'escape', 'keyboard', 'keydown', undefined, true]], name)
    assert.equal(document.activeElement, trigger, name)
    connection.handleEvent('open'); take()
    outside.focus()
    a.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: outside }))
    assert.deepEqual(take(), [['close', 'focus-leave', 'programmatic', 'focusout', undefined, true]], name)
    assert.equal(document.activeElement, outside, `${name}: focus stays where it went`)
    connection.handleEvent('open'); connection.handleEvent('close')
    assert.deepEqual(take().map(([, reason, , , , cancelable]) => [reason, cancelable]), [[undefined, true], ['programmatic', false]], name)
  })
})

test('a control that is disabled while its popup is open can still close it, and nothing else', async () => {
  const options = (log) => ({
    position: false, disabled: true, defaultOpen: true,
    onOpenChangeRequest: ({ reason }) => { log.push(reason) }, onValueChange: (value) => { log.push(value) },
  })
  const check = async ({ name, connection, log, trigger, a, beside, key, click }, open) => {
    await settle()
    click(a); key(a, 'Enter')
    assert.deepEqual([log.splice(0), open(connection)], [[], true], `${name}: no item is picked`)
    beside.focus()
    assert.equal(key(beside, 'Escape').defaultPrevented, true, name)
    assert.deepEqual([log.splice(0), open(connection)], [['escape'], false], name)
    click(trigger); connection.handleEvent('open')
    assert.deepEqual([log, open(connection)], [[], false], `${name}: it does not open again`)
  }
  await each(options, (view) => check(view, isOpen))
  await eachEditable(options, (view) => check(view, editableOpen))
  await eachPicker(options, (view) => check(view, pickerOpen))
})

test('a press outside and a closing parent name their cause to every choice, picker and menu', async () => {
  const menu = (view, options) => createMenuButton({ root: view.surface, list: view.list, trigger: view.trigger, items: [{ id: 'a', parentID: null }], ...options })
  const { Element } = globalThis
  for (const [name, create] of Object.entries({ ...families, ...editable, ...pickers, menu })) {
    const view = fixture(), { document, window } = view, log = []
    globalThis.Element = window.Element
    const page = document.createElement('div')
    document.body.prepend(page); page.append(view.root)
    const parent = createPopover({ root: page, position: false, defaultOpen: true })
    const connection = create(view, {
      position: false,
      onOpenChangeRequest: ({ open, reason, inputMethod, cancelable }) => { if (!open) log.push([reason, inputMethod, cancelable]) },
      onOpenChange: (open, details) => { if (!open) log.push(['closed', details.reason]) },
    })
    const open = () => { if (name === 'tree' || name === 'combobox') { view.input.focus(); view.key(view.input, 'ArrowDown') } else connection.handleEvent(name === 'menu' ? 'open-popup' : 'open') }
    try {
      open(); await settle()
      page.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerType: 'mouse' }))
      view.click(page)
      assert.deepEqual(log.splice(0), [['interact-outside', 'pointer', true], ['closed', 'interact-outside']], name)
      open(); await settle()
      parent.handleEvent('close')
      assert.deepEqual(log.splice(0), [['ancestor-closed', 'programmatic', false], ['closed', 'ancestor-closed']], name)
    } finally { connection.disconnect(); parent.disconnect(); window.close(); globalThis.Element = Element }
  }
})

test('a refused picker change keeps the popup, and a refused selection still keeps its date', async () => {
  let refuse = true
  await eachPicker((log) => ({
    position: false,
    onOpenChangeRequest: (details) => { if (refuse) details.cancel() },
    onOpenChange: (open) => { log.push(open) },
  }), async ({ name, connection, log, trigger, a, b, key, click }) => {
    refuse = true
    click(trigger)
    assert.deepEqual([pickerOpen(connection), log], [false, []], name)
    refuse = false
    click(trigger); await settle(); log.length = 0
    refuse = true
    key(a, 'Escape')
    assert.deepEqual([pickerOpen(connection), log], [true, []], name)
    click(b)
    assert.deepEqual([pickerOpen(connection), log], [true, []], name)
    if (name === 'date') assert.deepEqual(connection.getSnapshot().state.value, day(2), name)
    refuse = false
    key(a, 'Escape')
    assert.deepEqual([pickerOpen(connection), log], [false, [false]], name)
  })
})

test('a picker told not to close on Escape stays open for it, and the grid does not close it either', async () => {
  await eachPicker({ position: false, defaultOpen: true, closeOnEscape: false }, async ({ name, connection, a, key }) => {
    a.focus(); key(a, 'Escape')
    assert.equal(pickerOpen(connection), true, name)
    assert.equal(connection.syncDismissal({ closeOnEscape: true }).ok, true, name)
    key(a, 'Escape')
    assert.equal(pickerOpen(connection), false, name)
  })
})

test('a picker focuses its grid once it is placed, against the start of its field', async () => {
  await eachPicker((_log, { input }) => ({ anchor: input }), async ({ name, connection, trigger, a, surface, input, place, click, flush, document }) => {
    place(trigger, 200, 100, 200, 20); place(input, 100, 100, 200, 20); place(surface, 0, 0, 40, 20)
    trigger.focus(); click(trigger); await settle()
    assert.equal(document.activeElement, trigger, `${name}: not placed yet`)
    flush(); await settle(); flush()
    assert.equal(document.activeElement, a, name)
    assert.deepEqual([surface.dataset.align, surface.style.left], ['start', '100px'], name)
    trigger.focus()
    place(input, 100, -200); connection.refresh(); flush()
    assert.deepEqual([surface.hasAttribute('data-anchor-concealed'), pickerOpen(connection)], [true, true], `${name}: hides with the field`)
  })
})

test('the calendar comes and goes without touching the field text or the open state', () => {
  for (const [create, connect, connectText] of [
    [createDatePickerController, connectDatePicker, ({ date: controller }, input) => connectDateField({ controller, input })],
    [createDateRangePickerController, connectDateRangePicker, ({ range: controller }, startInput) => connectDateRangeField({ controller, startInput })],
    [createDateTimePickerController, connectDateTimePicker, ({ date: controller }, input) => connectDateField({ controller, input })],
    [createDateTimeRangePickerController, connectDateTimeRangePicker, ({ startDate: controller }, input) => connectDateField({ controller, input })],
  ]) {
    const { input, surface: root, trigger, list: grid, window } = fixture(), { value: controller } = create({ referenceDate: day(1), defaultOpen: true })
    const field = connectText(controller.fields, input), first = connect({ controller, root, trigger, grid, position: false })
    input.focus(); input.dispatchEvent(new window.Event('compositionstart'))
    input.value = '20'; input.setSelectionRange(2, 2)
    input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertCompositionText', bubbles: true }))
    first.disconnect()
    assert.deepEqual([pickerOpen(controller), first.getLayerOrder(), input.value, field.isComposing ?? true], [true, null, '20', true], create.name)
    const second = connect({ controller, root, trigger, grid, position: false, closeOnEscape: false })
    try { assert.deepEqual([second.getLayerOrder() === null, root.hidden, input.value], [false, false, '20'], create.name) }
    finally { second.disconnect(); field.disconnect(); window.close() }
  }
})

test('a portal move keeps the focused date', async () => {
  await eachPicker({ position: false }, async ({ name, connection, trigger, surface, a, click, document }) => {
    click(trigger); await settle()
    connection.prepareMove()
    const target = document.createElement('div'); document.body.append(target)
    target.append(surface); a.blur()
    connection.completeMove()
    assert.equal(document.activeElement, a, name)
  })
})
