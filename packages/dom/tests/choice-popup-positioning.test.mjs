import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createCascadeList } from '../.verification-dist/cascade-list.js'
import { focusPopupItem } from '../.verification-dist/overlay/focus.js'
import { createCombobox } from '../.verification-dist/combobox.js'
import { createMenuButton as connectMenuButton } from '../.verification-dist/menu-button.js'

const createMenuButton = options => connectMenuButton({ list: options.root, ...options })
const createSelect = options => connectSelect({ list: options.popup, ...options })
import { createPopover } from '../.verification-dist/popover.js'
import { createTooltip } from '../.verification-dist/tooltip.js'
import { createSelect as connectSelect } from '../.verification-dist/select.js'
import { createDatePicker } from '../.verification-dist/temporal/date-picker.js'
import { createMonthPicker } from '../.verification-dist/temporal/month-picker.js'
import { createYearPicker } from '../.verification-dist/temporal/year-picker.js'
import { createDateRangePicker } from '../.verification-dist/temporal/date-range-picker.js'
import { createMonthRangePicker } from '../.verification-dist/temporal/month-range-picker.js'
import { createYearRangePicker } from '../.verification-dist/temporal/year-range-picker.js'
import { createDateTimePicker } from '../.verification-dist/temporal/date-time-picker.js'
import { createDateTimeRangePicker } from '../.verification-dist/temporal/date-time-range-picker.js'
import { readPositionSourceRegistryDiagnostics } from '../.verification-dist/overlay/position/engine.js'

const cascadeNodes = [
  { id: 'asia', parentID: null },
  { id: 'seoul', parentID: 'asia' },
]

test('inline Combobox owns neither popup layer nor floating resources and preserves popup position opt-out', () => {
  const fixture = createPopupFixture('input'), before = readPositionSourceRegistryDiagnostics()
  try {
    const inline = createCombobox({ input: fixture.target, popup: fixture.popup, items: [{ id: 'a', label: 'Alpha' }], presentation: 'inline', defaultOpen: true })
    try {
      assert.equal(inline.getLayerOrder(), null); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
      assert.equal(fixture.popup.style.position, ''); inline.render(); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
    } finally { inline.disconnect() }
    const popup = createCombobox({ input: fixture.target, popup: fixture.popup, items: [{ id: 'a', label: 'Alpha' }], position: false, defaultOpen: true })
    try { assert.notEqual(popup.getLayerOrder(), null); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before) }
    finally { popup.disconnect() }
    assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
  } finally { fixture.close() }
})

test('native choice popups release actual position sources when their popup ancestor suspends', async () => {
  for (const create of [createSelect, createCascadeSelect, createCombobox, createMenuButton, createDatePicker, createMonthPicker, createYearPicker, createDateRangePicker, createMonthRangePicker, createYearRangePicker, createDateTimePicker, createDateTimeRangePicker]) {
    const temporal = create !== createSelect && create !== createCascadeSelect && create !== createCombobox && create !== createMenuButton
    const before = readPositionSourceRegistryDiagnostics(), fixture = createPopupFixture(create === createCombobox ? 'input' : 'button')
    const parentSurface = document.createElement('section'); parentSurface.append(fixture.root); document.body.append(parentSurface)
    fixture.popup.style.left = '3px'
    const parent = createPopover({ root: parentSurface, defaultOpen: true, position: false, autoFocus: false })
    const requests = []
    let refreshOnDispose = false
    const select = create({ root: create === createMenuButton || temporal ? fixture.popup : fixture.root, trigger: fixture.target, popup: fixture.popup,
      ...(create === createSelect ? { items: ['seoul'] } : create === createCombobox ? { input: fixture.target, items: [{ id: 'seoul', label: 'Seoul' }] } : create === createMenuButton ? { items: [{ id: 'seoul', parentID: null }] } : temporal ? { grid: fixture.popup, referenceDate: { year: 2026, month: 1, day: 1 } } : { nodes: cascadeNodes }),
      open: true, ...(temporal ? {} : { defaultValue: 'seoul' }), align: 'start', sideOffset: 8,
      onOpenChange: change => requests.push(typeof change === 'boolean' ? change : change.value),
      onUpdate: () => { if (refreshOnDispose) { if (create === createCombobox) select.render(); else select.refresh() } } })
    try {
      await settlePosition(); const snapshot = select.getSnapshot(); assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before)
      for (let turn = 0; turn < 3; turn++) {
        parent.suspend(); assert.equal(select.getSnapshot(), snapshot); assert.equal(select.getActive(), false)
        assert.deepEqual(readPositionSourceRegistryDiagnostics(), before); assert.equal(fixture.popup.style.left, '3px')
        if (create === createCombobox) select.render(); else select.refresh()
        await settlePosition(); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
        parent.resume(); select.resume(); await settlePosition(); assert.equal(fixture.popup.style.top, '108px')
        assert.equal(select.getLayerOrder(), 1); assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before)
      }
      assert.deepEqual(requests, [])
      document.dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: 'Escape' }))
      assert.deepEqual(requests, [false]); assert.equal(select.getLayerOrder(), 1)
      parent.handleEvent('close'); assert.deepEqual(requests, [false, false])
      assert.equal(select.getActive(), false); assert.equal(fixture.popup.hidden, true)
      assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
      parent.handleEvent('open'); select.resume(); await settlePosition(); assert.equal(select.getLayerOrder(), 1)
      fixture.popup.setAttribute('hidden', 'until-found')
      refreshOnDispose = true
      select.disconnect(); select.resume()
      if (create === createCombobox) select.render(); else select.refresh()
      assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
      assert.equal(fixture.popup.getAttribute('hidden'), 'until-found', 'terminal cleanup preserves later consumer visibility')
    } finally { select.destroy(); parent.destroy(); fixture.close() }
  }
})

test('choice popups report an outside interaction and an ancestor close as their open-change causes', () => {
  const creators = [createSelect, createCascadeSelect, createCombobox, createMenuButton, createDatePicker, createMonthPicker, createYearPicker,
    createDateRangePicker, createMonthRangePicker, createYearRangePicker, createDateTimePicker, createDateTimeRangePicker]
  const expected = {
    outside: { inputMethod: 'pointer', reason: 'interact-outside' },
    ancestor: { inputMethod: 'programmatic', reason: 'ancestor-closed' },
  }
  for (const create of creators) for (const scenario of ['outside', 'ancestor']) {
    const temporal = create !== createSelect && create !== createCascadeSelect && create !== createCombobox && create !== createMenuButton
    const fixture = createPopupFixture(create === createCombobox ? 'input' : 'button')
    const parentSurface = document.createElement('section'); parentSurface.append(fixture.root); document.body.append(parentSurface)
    const parent = createPopover({ root: parentSurface, defaultOpen: true, position: false, autoFocus: false })
    const changes = []
    const popup = create({ root: create === createMenuButton || temporal ? fixture.popup : fixture.root, trigger: fixture.target, popup: fixture.popup,
      ...(create === createSelect ? { items: ['seoul'] } : create === createCombobox ? { input: fixture.target, items: [{ id: 'seoul', label: 'Seoul' }] }
        : create === createMenuButton ? { items: [{ id: 'seoul', parentID: null }] }
          : temporal ? { grid: fixture.popup, referenceDate: { year: 2026, month: 1, day: 1 } } : { nodes: cascadeNodes }),
      defaultOpen: true, position: false,
      onOpenChange: (change, details) => changes.push(typeof change === 'boolean' ? [change, details] : [change.value, change.inputMethod, change.reason]) })
    try {
      if (scenario === 'outside') document.body.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true, cancelable: true }))
      else parent.handleEvent('close')
      const { inputMethod, reason } = expected[scenario]
      assert.deepEqual(changes, create === createCombobox ? [[false, inputMethod, reason]] : [[false, { inputMethod, reason }]], `${create.name}: ${scenario}`)
    } finally { popup.disconnect(); parent.disconnect(); fixture.close() }
  }
})

test('choice popups tell a selection, Escape, a pointer and a caller apart and share one record per cause', () => {
  const fixture = createPopupFixture('button')
  const changes = []
  const item = document.createElement('button'); fixture.popup.append(item)
  const select = createSelect({ root: fixture.root, trigger: fixture.target, popup: fixture.popup, items: ['seoul'], position: false,
    onOpenChange: (open, details) => changes.push([open, details]) })
  select.setItemAttributes(item, 'seoul')
  const press = (target, key) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  try {
    fixture.target.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true }))
    item.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true }))
    fixture.target.dispatchEvent(new window.MouseEvent('click', { detail: 0, bubbles: true, cancelable: true }))
    press(fixture.popup, 'Escape')
    select.handleEvent('open'); select.handleEvent({ type: 'select', id: 'seoul' })
    select.handleEvent('open'); select.handleEvent('close')
    assert.deepEqual(changes, [
      [true, { inputMethod: 'pointer' }], [false, { inputMethod: 'pointer', reason: 'select' }],
      [true, { inputMethod: 'keyboard' }], [false, { inputMethod: 'keyboard', reason: 'escape' }],
      [true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'programmatic', reason: 'select' }],
      [true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'programmatic', reason: 'programmatic' }],
    ])
    assert.equal(changes[4][1], changes[6][1], 'one frozen record per cause')
    assert.ok(Object.isFrozen(changes[7][1]))
  } finally { select.disconnect() }

  const menuChanges = []
  const menu = createMenuButton({ root: fixture.popup, trigger: fixture.target, items: [{ id: 'seoul', parentID: null }], position: false,
    onOpenChange: (open, details) => menuChanges.push([open, details]) })
  try {
    menu.handleEvent('open-popup'); press(fixture.popup, 'Escape')
    menu.handleEvent('open-popup'); menu.handleEvent('first'); menu.handleEvent('invoke')
    assert.deepEqual(menuChanges, [
      [true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'keyboard', reason: 'escape' }],
      [true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'programmatic', reason: 'select' }],
    ])
  } finally { menu.disconnect() }

  const cascadeChanges = []
  const cascade = createCascadeSelect({ root: fixture.root, trigger: fixture.target, popup: fixture.popup, nodes: cascadeNodes, position: false,
    onOpenChange: (open, details) => cascadeChanges.push([open, details]) })
  try {
    cascade.handleEvent('open'); cascade.handleEvent({ type: 'select', id: 'seoul' })
    assert.deepEqual(cascadeChanges, [[true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'programmatic', reason: 'select' }]])
  } finally { cascade.disconnect() }

  const pickerChanges = []
  const picker = createDatePicker({ root: fixture.popup, trigger: fixture.target, grid: fixture.popup, referenceDate: { year: 2026, month: 1, day: 1 },
    position: false, onOpenChange: (open, details) => pickerChanges.push([open, details]) })
  try {
    picker.handleEvent('open'); picker.handleEvent('select-highlighted')
    picker.handleEvent('open'); picker.handleEvent({ type: 'select', value: { year: 2026, month: 1, day: 2 } })
    assert.deepEqual(pickerChanges, [
      [true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'programmatic', reason: 'select' }],
      [true, { inputMethod: 'programmatic' }], [false, { inputMethod: 'programmatic', reason: 'select' }],
    ])
  } finally { picker.disconnect(); fixture.close() }
})

test('a controlled choice popup returns focus on close exactly as an uncontrolled one does', async () => {
  const day = (value) => ({ year: 2026, month: 1, day: value })
  const builders = {
    select: (fixture, open) => {
      const item = document.createElement('div'); fixture.popup.append(item)
      const connection = createSelect({ root: fixture.root, trigger: fixture.target, popup: fixture.popup, items: ['seoul'], position: false, ...open })
      connection.setItemAttributes(item, 'seoul'); return { connection, picks: [item] }
    },
    cascade: (fixture, open) => {
      const item = document.createElement('button'); fixture.popup.append(item)
      const connection = createCascadeSelect({ root: fixture.root, trigger: fixture.target, popup: fixture.popup, nodes: [{ id: 'seoul', parentID: null }], position: false, ...open })
      connection.setItemAttributes(item, 'seoul'); return { connection, picks: [item] }
    },
    date: (fixture, open) => {
      const cell = document.createElement('button'); fixture.popup.append(cell)
      const connection = createDatePicker({ root: fixture.popup, trigger: fixture.target, grid: fixture.popup, referenceDate: day(1), position: false, ...open })
      connection.setCellAttributes(cell, day(2)); return { connection, picks: [cell] }
    },
    range: (fixture, open) => {
      const start = document.createElement('button'), end = document.createElement('button'); fixture.popup.append(start, end)
      const connection = createDateRangePicker({ root: fixture.popup, trigger: fixture.target, grid: fixture.popup, referenceDate: day(1), position: false, ...open })
      connection.setCellAttributes(start, day(2)); connection.setCellAttributes(end, day(3)); return { connection, picks: [start, end] }
    },
    'date-time': (fixture, open) => {
      const cell = document.createElement('button'); fixture.popup.append(cell)
      return { connection: createDateTimePicker({ root: fixture.popup, trigger: fixture.target, grid: fixture.popup, position: false, ...open }), picks: [cell] }
    },
    'date-time-range': (fixture, open) => {
      const cell = document.createElement('button'); fixture.popup.append(cell)
      return { connection: createDateTimeRangePicker({ root: fixture.popup, trigger: fixture.target, grid: fixture.popup, position: false, ...open }), picks: [cell] }
    },
  }
  // A completed range or a chosen date-time day keeps its picker open, so those exercise only the dismiss paths.
  const staysOpenOnSelect = new Set(['range', 'date-time', 'date-time-range'])
  const settle = async () => { for (let turn = 0; turn < 3; turn++) await new Promise(resolve => setTimeout(resolve, 0)) }
  // The owner accepts a proposal one task later, as a Vue watcher does, and may refuse one first.
  const run = async (kind, scenario, controlled) => {
    const fixture = createPopupFixture('button')
    let connection, accept = scenario !== 'refused'
    const open = controlled
      ? { open: true, onOpenChange: next => queueMicrotask(() => { if (accept) connection.syncControlledValues({ open: next }) }) }
      : { defaultOpen: true }
    const built = builders[kind](fixture, open); connection = built.connection
    try {
      await settle(); built.picks[0].focus()
      const outside = () => document.body.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true, cancelable: true }))
      if (scenario === 'escape') document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      else if (scenario === 'outside') outside()
      else {
        for (const pick of built.picks) { pick.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true })); await settle() }
        if (scenario === 'refused') { await settle(); built.picks[0].focus(); accept = true; outside() }
      }
      await settle()
      const state = connection.getSnapshot().state
      const active = document.activeElement
      return { open: state.calendar?.open ?? state.open, focus: active === fixture.target ? 'trigger' : fixture.popup.contains(active) ? 'popup' : 'outside' }
    } finally { connection.disconnect(); fixture.close() }
  }
  const scenarios = kind => staysOpenOnSelect.has(kind) ? ['escape', 'outside'] : ['select', 'escape', 'outside']
  for (const kind of Object.keys(builders)) for (const scenario of scenarios(kind)) {
    const uncontrolled = await run(kind, scenario, false)
    // An outside press leaves focus to the browser's own pointer default, which this window does not run.
    if (scenario !== 'outside') assert.deepEqual(uncontrolled, { open: false, focus: 'trigger' }, `${kind} ${scenario} uncontrolled`)
    assert.deepEqual(await run(kind, scenario, true), uncontrolled, `${kind} ${scenario} controlled`)
  }
  for (const kind of Object.keys(builders)) if (!staysOpenOnSelect.has(kind)) {
    assert.deepEqual(await run(kind, 'refused', true), await run(kind, 'outside', false), `${kind} refused selection then outside`)
  }
})

test('popup focus moves never scroll the page and reveal the item only inside the popup', async () => {
  const fixture = createPopupFixture('button')
  try {
    // A focused item below a scrollport's fold moves into view by the nearest edge, and only that port scrolls.
    const port = document.createElement('div'), item = document.createElement('button')
    port.style.overflowY = 'auto'; port.append(item); fixture.popup.append(port)
    let scrollTop = 0
    Object.defineProperties(port, {
      scrollHeight: { configurable: true, value: 400 }, clientHeight: { configurable: true, value: 100 }, clientTop: { configurable: true, value: 0 },
      scrollTop: { configurable: true, get: () => scrollTop, set: (value) => { scrollTop = value } },
    })
    setRect(port, { x: 0, y: 0, width: 100, height: 100 })
    item.getBoundingClientRect = () => { const top = 250 - scrollTop; return { top, bottom: top + 30, left: 0, right: 100, width: 100, height: 30, x: 0, y: top } }
    const options = []; const focus = item.focus; item.focus = (value) => { options.push(value); focus.call(item, value) }
    focusPopupItem(item, fixture.popup)
    assert.deepEqual(options, [{ preventScroll: true }]); assert.equal(document.activeElement, item); assert.equal(scrollTop, 180)
    focusPopupItem(item, fixture.popup); assert.equal(scrollTop, 180, 'a visible item keeps the port still')
    scrollTop = 300; focusPopupItem(item, fixture.popup); assert.equal(scrollTop, 250, 'an item above the fold aligns to the top')
  } finally { fixture.close() }

  // Popup entry focus asks for no page scroll; an inline cascade list keeps the browser default.
  const spy = (element) => { const calls = []; const focus = element.focus; element.focus = (value) => { calls.push(value); focus.call(element, value) }; return calls }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  const press = (target, key) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  const popupCases = {
    select: (fixture, item) => { const connection = createSelect({ root: fixture.root, trigger: fixture.target, popup: fixture.popup, items: ['seoul'], position: false }); connection.setItemAttributes(item, 'seoul'); return connection },
    cascade: (fixture, item) => { const connection = createCascadeSelect({ root: fixture.root, trigger: fixture.target, popup: fixture.popup, nodes: [{ id: 'seoul', parentID: null }], position: false }); connection.setItemAttributes(item, 'seoul'); return connection },
    date: (fixture, item) => { const connection = createDatePicker({ root: fixture.popup, trigger: fixture.target, grid: fixture.popup, referenceDate: { year: 2026, month: 1, day: 2 }, position: false }); connection.setCellAttributes(item, { year: 2026, month: 1, day: 2 }); return connection },
  }
  for (const [kind, create] of Object.entries(popupCases)) {
    const fixture = createPopupFixture('button')
    const item = document.createElement('button'); fixture.popup.append(item)
    const connection = create(fixture, item)
    try {
      const calls = spy(item)
      fixture.target.focus()
      if (kind === 'date') fixture.target.dispatchEvent(new window.MouseEvent('click', { detail: 0, bubbles: true, cancelable: true }))
      else press(fixture.target, 'ArrowDown')
      await settle()
      assert.equal(document.activeElement, item, `${kind} focuses its entry`)
      assert.deepEqual(calls, [{ preventScroll: true }], `${kind} entry focus`)
    } finally { connection.disconnect(); fixture.close() }
  }
  const fixture2 = createPopupFixture('div')
  const list = createCascadeList({ root: fixture2.popup, nodes: [{ id: 'seoul', parentID: null }, { id: 'busan', parentID: null }], defaultHighlightedValue: 'seoul' })
  try {
    const seoul = document.createElement('button'), busan = document.createElement('button'); fixture2.popup.append(seoul, busan)
    list.setItemAttributes(seoul, 'seoul'); list.setItemAttributes(busan, 'busan')
    seoul.focus(); const calls = spy(busan)
    press(seoul, 'ArrowDown'); await settle()
    assert.equal(document.activeElement, busan); assert.deepEqual(calls, [undefined], 'inline cascade list focus')
  } finally { list.disconnect(); fixture2.close() }
})

test('suspended positioned popups release source observers and resume from current configuration', async () => {
  for (const create of [createPopover, createTooltip]) {
    const before = readPositionSourceRegistryDiagnostics(), fixture = createPopupFixture('button')
    fixture.popup.style.left = '3px'
    const popup = create({ root: fixture.popup, trigger: fixture.target, defaultOpen: true, autoFocus: false, sideOffset: 8 })
    try {
      await settlePosition(); assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before)
      for (let turn = 0; turn < 3; turn++) {
        popup.suspend(); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
        assert.equal(fixture.popup.style.left, '3px'); assert.equal(popup.getSnapshot().state.open, true)
        popup.syncPosition({ side: 'bottom', align: 'start', sideOffset: 12 }); popup.refresh()
        await settlePosition(); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
        popup.resume(); await settlePosition(); assert.equal(fixture.popup.style.top, '112px')
        assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before)
      }
      popup.suspend(); popup.disconnect(); popup.resume()
      assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
    } finally { popup.destroy(); fixture.close() }
  }
})

test('DOM choice popups position from their interactive target and release resources when closed', async () => {
  for (const kind of ['combobox', 'cascade-select', 'menu-button']) {
    const before = readPositionSourceRegistryDiagnostics()
    const fixture = createPopupFixture(kind === 'combobox' ? 'input' : 'button')
    fixture.popup.style.left = '3px'
    fixture.popup.dataset.side = 'before'
    const connection = kind === 'combobox'
      ? createCombobox({
          input: fixture.target,
          popup: fixture.popup,
          items: [{ id: 'seoul', label: 'Seoul' }],
          defaultOpen: true,
          align: 'start',
          sideOffset: 8,
        })
      : kind === 'cascade-select' ? createCascadeSelect({
          root: fixture.root,
          trigger: fixture.target,
          popup: fixture.popup,
          nodes: cascadeNodes,
          defaultOpen: true,
          align: 'start',
          sideOffset: 8,
        })
        : createMenuButton({
          root: fixture.popup,
          trigger: fixture.target,
          items: [{ id: 'seoul', parentID: null }],
          defaultOpen: true,
          align: 'start',
          sideOffset: 8,
        })

    await settlePosition()
    assert.equal(fixture.popup.style.position, 'absolute', kind)
    assert.equal(fixture.popup.style.left, '100px', kind)
    assert.equal(fixture.popup.style.top, '108px', kind)
    assert.equal(fixture.popup.dataset.side, 'bottom', kind)
    assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before, kind)

    connection.handleEvent(kind === 'menu-button' ? 'close-popup' : 'close')
    assert.equal(fixture.popup.hidden, true, kind)
    assert.equal(fixture.popup.style.left, '3px', kind)
    assert.equal(fixture.popup.dataset.side, 'before', kind)
    assert.deepEqual(readPositionSourceRegistryDiagnostics(), before, kind)

    connection.handleEvent(kind === 'menu-button' ? 'open-popup' : 'open')
    await settlePosition()
    connection.disconnect()
    assert.equal(fixture.popup.style.left, '3px', kind)
    assert.equal(fixture.popup.dataset.side, 'before', kind)
    assert.deepEqual(readPositionSourceRegistryDiagnostics(), before, kind)
    fixture.close()
  }
})

test('DOM choice popup manual positioning stays resource-free through connection churn', () => {
  for (const kind of ['combobox', 'cascade-select', 'menu-button']) {
    const before = readPositionSourceRegistryDiagnostics()
    const fixture = createPopupFixture(kind === 'combobox' ? 'input' : 'button')
    for (let index = 0; index < 5; index += 1) {
      const connection = kind === 'combobox'
        ? createCombobox({
            input: fixture.target,
            popup: fixture.popup,
            items: [{ id: 'seoul', label: 'Seoul' }],
            defaultOpen: true,
            position: false,
          })
        : kind === 'cascade-select' ? createCascadeSelect({
            root: fixture.root,
            trigger: fixture.target,
            popup: fixture.popup,
            nodes: cascadeNodes,
            defaultOpen: true,
            position: false,
          })
          : createMenuButton({
            root: fixture.popup,
            trigger: fixture.target,
            items: [{ id: 'seoul', parentID: null }],
            defaultOpen: true,
            position: false,
          })
      assert.equal(fixture.popup.style.position, '', kind)
      assert.deepEqual(readPositionSourceRegistryDiagnostics(), before, kind)
      connection.disconnect()
      assert.deepEqual(readPositionSourceRegistryDiagnostics(), before, kind)
    }
    fixture.close()
  }
})

function createPopupFixture(targetName) {
  const window = new Window({ url: 'https://sectile.dev/' })
  window.requestAnimationFrame = (callback) => setTimeout(() => callback(0), 0)
  window.cancelAnimationFrame = (handle) => clearTimeout(handle)
  window.innerWidth = 500
  window.innerHeight = 300
  Object.defineProperties(window.document.documentElement, {
    clientWidth: { configurable: true, get: () => window.innerWidth },
    clientHeight: { configurable: true, get: () => window.innerHeight },
  })
  Object.assign(globalThis, {
    window,
    document: window.document,
    Node: window.Node,
    Element: window.Element,
    HTMLElement: window.HTMLElement,
    ResizeObserver: window.ResizeObserver,
    IntersectionObserver: window.IntersectionObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
  })
  const root = window.document.createElement('div')
  const target = window.document.createElement(targetName)
  const popup = window.document.createElement('div')
  setRect(target, { x: 100, y: 60, width: 80, height: 40 })
  setRect(popup, { x: 0, y: 0, width: 180, height: 120 })
  root.append(target, popup)
  window.document.body.append(root)
  return { root, target, popup, close: () => window.close() }
}

function setRect(element, rect) {
  const value = {
    left: rect.x,
    right: rect.x + rect.width,
    top: rect.y,
    bottom: rect.y + rect.height,
    width: rect.width,
    height: rect.height,
    x: rect.x,
    y: rect.y,
    toJSON() {},
  }
  element.getBoundingClientRect = () => value
  Object.defineProperties(element, {
    offsetWidth: { configurable: true, value: rect.width },
    offsetHeight: { configurable: true, value: rect.height },
  })
}

async function settlePosition() {
  await new Promise((resolve) => setTimeout(resolve, 10))
}
