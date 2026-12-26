import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createMenu, tryCreateMenu } from '../.verification-dist/menu.js'
import { createMenuModel } from '@sectile/core/menu'
import { createMenuButton as connectMenuButton, tryCreateMenuButton as tryConnectMenuButton } from '../.verification-dist/menu-button.js'
import { createContextMenu as connectContextMenu } from '../.verification-dist/context-menu.js'
import { readPositionSourceRegistryDiagnostics } from '../.verification-dist/overlay/position/engine.js'
import { createMenubar } from '../.verification-dist/menubar.js'
import { createNavigationMenu } from '../.verification-dist/navigation-menu.js'
import { createPopover } from '../.verification-dist/popover.js'

// Most cases drive one element that is both surface and menu; the split is tested on its own.
const createMenuButton = options => connectMenuButton({ list: options.root, ...options })
const tryCreateMenuButton = options => tryConnectMenuButton({ list: options.root, ...options })
const createContextMenu = options => connectContextMenu({ list: options.root, ...options })

test('keys and names belong to the list, and the surface around it is what shows', () => {
  for (const create of [connectMenuButton, connectContextMenu]) {
    const window = new Window(), make = tag => window.document.createElement(tag)
    const trigger = make('button'), surface = make('div'), header = make('button'), list = make('div'), first = make('button'), invoked = []
    list.append(first)
    surface.append(header, list)
    window.document.body.append(trigger, surface)
    const menu = create({ root: surface, list, trigger, position: false, label: 'Actions', items: [{ id: 'first', parentID: null }], onInvoke: id => invoked.push(id) })
    const key = (target, value) => {
      const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      return event
    }
    try {
      menu.setItemAttributes(first, 'first')
      assert.deepEqual([list.getAttribute('role'), list.getAttribute('aria-label'), surface.getAttribute('role')], ['menu', 'Actions', null])
      assert.equal(surface.hidden, true)
      assert.equal(menu.handleEvent('open-popup'), true)
      assert.deepEqual([surface.hidden, list.hidden], [false, false])
      header.focus()
      for (const value of ['Enter', ' ']) assert.equal(key(header, value).defaultPrevented, false, 'a control beside the list keeps its keys')
      assert.deepEqual(invoked, [])
      key(header, 'Escape')
      assert.equal(menu.getSnapshot().state.open, false)
    } finally { menu.disconnect(); window.close() }
  }
})

test('inline menus claim Escape only when a submenu is open', async () => {
  for (const create of [createMenu, createMenubar, createNavigationMenu]) {
    const { window, root, file, child, submenu } = menuDOM(600, 400)
    const menu = create({ root, items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }], defaultHighlightedValue: 'file' })
    const escape = element => element.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    try {
      menu.setItemAttributes(file, 'file'); menu.setItemAttributes(child, 'open'); menu.setSubmenuAttributes(submenu, 'file')
      const closed = menu.getSnapshot()
      assert.equal(escape(file), true)
      assert.equal(menu.getSnapshot(), closed)
      menu.handleEvent('open-submenu')
      await settlePosition(window)
      assert.equal(escape(child), false)
      assert.deepEqual(menu.getSnapshot().state.openPath, [])
      assert.equal(escape(file), true)
    } finally { menu.destroy(); window.close() }
  }
})

test('submenu release restores a preexisting SSR control relationship', () => {
  const root = new FakeElement(), anchor = new FakeElement(), panel = new FakeElement()
  anchor.setAttribute('aria-controls', 'server-panel'); panel.id = 'server-panel'; panel.setAttribute('id', 'server-panel')
  const menu = createMenubar({ root, items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }] })
  try {
    menu.setItemAttributes(anchor, 'file'); menu.setSubmenuAttributes(panel, 'file')
    assert.equal(menu.getSubmenuID('file'), 'server-panel')
    menu.releaseSubmenu(panel, 'file'); assert.equal(anchor.getAttribute('aria-controls'), 'server-panel')
    assert.equal(menu.getSubmenuID('file'), undefined)
    assert.equal(panel.id, 'server-panel')
    menu.setSubmenuAttributes(panel, 'file'); anchor.setAttribute('aria-controls', 'external-panel'); menu.refresh()
    assert.equal(anchor.getAttribute('aria-controls'), 'server-panel')
    menu.releaseSubmenu(panel, 'file'); assert.equal(anchor.getAttribute('aria-controls'), 'external-panel')
  } finally { menu.disconnect() }
})

test('menubar horizontal keys cross root branches atomically and Tab preserves native traversal', async () => {
  for (const direction of ['ltr', 'rtl']) {
    const before = readPositionSourceRegistryDiagnostics(), { window, root, file, child, submenu } = menuDOM(600, 400)
    const make = tag => window.document.createElement(tag), edit = make('button'), undo = make('button'), recent = make('button'), deep = make('button'), editPanel = make('div'), nested = make('div')
    root.replaceChildren(file, edit, submenu, editPanel); submenu.replaceChildren(child, recent, nested); nested.append(deep); editPanel.append(undo)
    const menu = createMenubar({ root, direction, items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }, { id: 'recent', parentID: 'file' },
      { id: 'deep', parentID: 'recent' }, { id: 'edit', parentID: null }, { id: 'undo', parentID: 'edit' }], defaultHighlightedValue: 'file' })
    const key = (element, name, init = {}) => { const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }); element.dispatchEvent(event); return event }
    const forward = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft', back = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
    for (const [element, id] of [[file, 'file'], [child, 'open'], [recent, 'recent'], [deep, 'deep'], [edit, 'edit'], [undo, 'undo']]) menu.setItemAttributes(element, id)
    menu.setSubmenuAttributes(submenu, 'file'); menu.setSubmenuAttributes(nested, 'recent'); menu.setSubmenuAttributes(editPanel, 'edit')
    try {
      file.focus(); key(file, 'Enter'); await settlePosition(window); assert.equal(window.document.activeElement === child, true)
      key(child, forward); await settlePosition(window); assert.equal(window.document.activeElement === edit, true)
      assert.deepEqual(menu.getSnapshot().state.openPath, ['edit']); assert.equal(submenu.hidden, true); assert.equal(editPanel.hidden, false)
      key(edit, 'ArrowDown'); await settlePosition(window); key(undo, back); await settlePosition(window)
      assert.equal(window.document.activeElement === file, true); assert.deepEqual(menu.getSnapshot().state.openPath, ['file'])
      key(file, ' '); await settlePosition(window); key(child, 'ArrowDown'); await settlePosition(window); key(recent, forward); await settlePosition(window)
      assert.equal(window.document.activeElement === deep, true); key(deep, back); await settlePosition(window)
      assert.equal(window.document.activeElement === recent, true); assert.deepEqual(menu.getSnapshot().state.openPath, ['file'])
      assert.equal(key(recent, 'Tab', { shiftKey: true }).defaultPrevented, false); assert.deepEqual(menu.getSnapshot().state.openPath, [])
      assert.equal(window.document.activeElement === file, true); assert.equal(submenu.hidden, true)
    } finally { menu.disconnect() }
    await settlePosition(window); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
  }
})

test('menu button trigger arrows admit Core opening and endpoint focus and release their listener', () => {
  const { window, root, trigger, file, child } = menuDOM(600, 400)
  const menu = createMenuButton({ root, trigger, position: false, items: [{ id: 'first', parentID: null }, { id: 'last', parentID: null }] })
  menu.setItemAttributes(file, 'first'); menu.setItemAttributes(child, 'last')
  const key = (name, init = {}) => { const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }); trigger.dispatchEvent(event); return event }
  try {
    assert.equal(key('ArrowDown', { ctrlKey: true }).defaultPrevented, false); assert.equal(menu.getSnapshot().state.open, false)
    assert.equal(key('ArrowDown').defaultPrevented, true); assert.equal(menu.getSnapshot().state.cursor.current, 'first')
    menu.handleEvent('close-popup'); assert.equal(key('ArrowUp').defaultPrevented, true); assert.equal(menu.getSnapshot().state.cursor.current, 'last')
    const after = window.document.createElement('button'); window.document.body.append(after)
    const tab = new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); child.focus(); child.dispatchEvent(tab)
    assert.equal(tab.defaultPrevented, true); assert.equal(menu.getSnapshot().state.open, false)
    assert.equal(window.document.activeElement, after, 'Tab moves on in the order of the page from the trigger')
    after.remove()
  } finally { menu.disconnect() }
  assert.equal(key('ArrowDown').defaultPrevented, false)
  const refused = createMenuButton({ root, trigger, position: false, open: false, items: [{ id: 'first', parentID: null }] })
  try { key('ArrowDown'); assert.equal(refused.getSnapshot().state.open, false); assert.equal(refused.getSnapshot().state.cursor.current, null) }
  finally { refused.disconnect() }
})

test('menu keyboard input admits its actual focused registered item before interpreting the first key', async () => {
  for (const create of [createMenu, createMenuButton]) {
    const { window, root, trigger, file, child, submenu } = menuDOM(600, 400)
    const menu = create({ root, trigger, position: false, defaultOpen: true,
      items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }, { id: 'edit', parentID: null }],
    })
    menu.setItemAttributes(file, 'file'); menu.setItemAttributes(child, 'open'); menu.setSubmenuAttributes(submenu, 'file')
    try {
      assert.equal(menu.getSnapshot().state.cursor.current, null)
      file.focus(); file.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
      assert.deepEqual(menu.getSnapshot().state.openPath, ['file'])
      assert.equal(menu.getSnapshot().state.cursor.current, 'open')
      await settlePosition(window)
      assert.equal(window.document.activeElement === child, true, 'the admitted branch focuses its child')
    } finally { menu.destroy(); window.close() }
  }
})

test('navigation leaf anchors keep native activation keys and cancel disabled navigation', () => {
  const { window, root } = menuDOM(600, 400), link = window.document.createElement('a'), blocked = window.document.createElement('a'), invoked = []
  link.href = '#docs'; blocked.href = '#blocked'; blocked.setAttribute('role', 'link'); root.replaceChildren(link, blocked)
  const menu = createNavigationMenu({ root, items: [{ id: 'docs', parentID: null }, { id: 'blocked', parentID: null }],
    defaultHighlightedValue: 'docs', disabledItems: ['blocked'], onInvoke: id => invoked.push(id) })
  menu.setItemAttributes(link, 'docs'); menu.setItemAttributes(blocked, 'blocked')
  assert.equal(blocked.getAttribute('role'), 'link')
  const key = (element, name) => { const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }); element.dispatchEvent(event); return event }
  try {
    link.focus(); assert.equal(key(link, 'Enter').defaultPrevented, false); assert.equal(key(link, ' ').defaultPrevented, false); assert.deepEqual(invoked, [])
    // Simulated DOM does not synthesize the browser's Enter click.
    const click = new window.MouseEvent('click', { bubbles: true, cancelable: true }); link.dispatchEvent(click)
    assert.equal(click.defaultPrevented, false); assert.deepEqual(invoked, ['docs'])
    blocked.focus(); assert.equal(key(blocked, 'Enter').defaultPrevented, true)
    const rejected = new window.MouseEvent('click', { bubbles: true, cancelable: true }); blocked.dispatchEvent(rejected)
    assert.equal(rejected.defaultPrevented, true); assert.deepEqual(invoked, ['docs'])
  } finally { menu.disconnect() }
})

test('menuitem links activate through their click on Enter and Space and cancel disabled navigation', () => {
  const { window, root } = menuDOM(600, 400), link = window.document.createElement('a'), blocked = window.document.createElement('a'), invoked = [], clicks = []
  link.href = '#docs'; blocked.href = '#blocked'; root.replaceChildren(link, blocked)
  link.addEventListener('click', event => clicks.push(event.defaultPrevented))
  const menu = createMenu({ root, items: [{ id: 'docs', parentID: null }, { id: 'blocked', parentID: null }],
    defaultHighlightedValue: 'docs', disabledItems: ['blocked'], onInvoke: id => invoked.push(id) })
  menu.setItemAttributes(link, 'docs'); menu.setItemAttributes(blocked, 'blocked')
  const key = (element, name, init = {}) => { const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }); element.dispatchEvent(event); return event }
  try {
    link.focus()
    assert.equal(key(link, 'Enter').defaultPrevented, true)
    assert.equal(key(link, ' ').defaultPrevented, true)
    assert.equal(key(link, 'Enter', { repeat: true }).defaultPrevented, true)
    assert.deepEqual(clicks, [false, false]); assert.deepEqual(invoked, ['docs', 'docs'])
    // A modified key leaves the browser's own link handling alone.
    assert.equal(key(link, 'Enter', { ctrlKey: true }).defaultPrevented, false)
    blocked.focus(); assert.equal(key(blocked, 'Enter').defaultPrevented, true)
    const rejected = new window.MouseEvent('click', { bubbles: true, cancelable: true }); blocked.dispatchEvent(rejected)
    assert.equal(rejected.defaultPrevented, true); assert.deepEqual(invoked, ['docs', 'docs'])
  } finally { menu.disconnect() }
})

test('inline bars translate submenu arrows and return Core-admitted focus to the visible owner', async () => {
  for (const create of [createMenubar, createNavigationMenu]) {
    const before = readPositionSourceRegistryDiagnostics(), { window, root, file, child, submenu } = menuDOM(600, 400)
    const last = window.document.createElement('button'), edit = window.document.createElement('button'), invoked = []
    root.append(edit, submenu); submenu.append(child, last)
    const menu = create({ root, items: [{ id: 'file', parentID: null }, { id: 'edit', parentID: null },
      { id: 'open', parentID: 'file' }, { id: 'last', parentID: 'file' }], defaultHighlightedValue: 'file', disabledItems: ['open'], onInvoke: id => invoked.push(id) })
    const key = (element, name) => element.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
    menu.setItemAttributes(file, 'file'); menu.setItemAttributes(edit, 'edit'); menu.setItemAttributes(child, 'open'); menu.setItemAttributes(last, 'last'); menu.setSubmenuAttributes(submenu, 'file')
    try {
      file.focus(); key(file, 'ArrowDown'); await settlePosition(window); assert.equal(window.document.activeElement === child, true)
      key(child, 'Enter'); assert.deepEqual(invoked, [])
      key(child, 'ArrowDown'); await settlePosition(window); assert.equal(window.document.activeElement === last, true)
      assert.equal(menu.handleEvent('close-submenu'),true);assert.deepEqual(menu.getSnapshot().state.openPath,[])
      await settlePosition(window);assert.equal(window.document.activeElement,file)
      key(file,'ArrowDown');await settlePosition(window);key(child,'ArrowDown');await settlePosition(window)
      key(last, 'Enter'); assert.deepEqual(invoked, ['last']); assert.equal(menu.getSnapshot().state.cursor.current, 'file')
      assert.equal(window.document.activeElement === file, true); assert.deepEqual(menu.getSnapshot().state.openPath, [])
      edit.focus(); key(edit, 'ArrowLeft'); assert.equal(menu.getSnapshot().state.cursor.current, 'file'); assert.equal(window.document.activeElement === file, true)
    } finally { menu.disconnect() }
    await settlePosition(window); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
  }
})

test('menu factories borrow a prepared Core model for branch projection and invocation', () => {
  const model = createMenuModel([{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }])
  for (const create of [createMenu, createMenuButton, createMenubar, createNavigationMenu]) {
    const root = new FakeElement(), branch = new FakeElement(), leaf = new FakeElement(); let invoked
    const connection = create({ root, model, defaultHighlightedValue: 'file', onInvoke: id => { invoked = id },
      ...(create === createMenuButton ? { trigger: new FakeElement(), defaultOpen: true, position: false } : {}) })
    try {
      connection.setItemAttributes(branch, 'file'); connection.setItemAttributes(leaf, 'open')
      assert.equal(branch.getAttribute('aria-haspopup'), create === createNavigationMenu ? null : 'menu'); connection.handleEvent('open-submenu')
      assert.equal(branch.getAttribute('aria-expanded'), 'true'); connection.handleEvent('invoke'); assert.equal(invoked, 'open')
    } finally { connection.disconnect() }
    assert.ok([...root.listeners.values()].every(listeners => listeners.size === 0))
  }
})
test('menu rejects competing definitions before acquiring host resources', () => {
  const root = new FakeElement(), items = [{ id: 'file', parentID: null }], model = createMenuModel(items)
  const result = tryCreateMenu({ root, items, model })
  assert.equal(result.ok, false); assert.equal(result.error.code, 'dom.menu-definition-ambiguous')
  assert.equal(root.listeners.size, 0); assert.equal(root.attributes.size, 0)
})

test('DOM menu button owns trigger, nested popup path, and invocation', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const file = new FakeElement()
  const open = new FakeElement()
  let invoked = null
  const menu = createMenuButton({
    root,
    trigger,
    items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }],
    onInvoke: (id) => { invoked = id },
  })

  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(open, 'open')
  menu.handleEvent('open-popup')
  menu.handleEvent('open-submenu')
  menu.handleEvent('invoke')

  assert.equal(invoked, 'open')
  assert.equal(trigger.attributes.get('aria-expanded'), 'false')
})

test('retained menu moves preserve only current focus and release cancelled or retired captures', () => {
  for (const create of [createMenuButton, createContextMenu]) {
    const before = readPositionSourceRegistryDiagnostics(), { window, root, trigger, file } = menuDOM(600, 400)
    const first = window.document.createElement('section'), second = window.document.createElement('section'), outside = window.document.createElement('button')
    window.document.body.append(first, second, outside); first.append(root)
    const menu = create({ root, trigger, position: false, defaultOpen: true, defaultHighlightedValue: 'file', items: [{ id: 'file', parentID: null }] })
    menu.setItemAttributes(file, 'file')
    const move = () => { const target = root.parentNode === first ? second : first; root.remove(); target.append(root); file.blur() }
    try {
      const snapshot = menu.getSnapshot()
      for (let cycle = 0; cycle < 3; cycle++) {
        file.focus(); menu.prepareMove(); move(); menu.completeMove()
        assert.equal(window.document.activeElement === file, true); assert.equal(menu.getSnapshot() === snapshot, true)
      }
      file.focus(); menu.prepareMove(); move(); outside.focus(); menu.completeMove()
      assert.equal(window.document.activeElement === outside, true, 'newer external focus wins')
      file.focus(); menu.prepareMove(); move(); menu.completeMove(false); menu.completeMove()
      assert.equal(window.document.activeElement === file, false, 'cancellation does not replay focus')
      file.focus(); menu.prepareMove(); move(); menu.handleEvent('close-popup'); menu.handleEvent('open-popup'); file.blur(); menu.completeMove()
      assert.equal(window.document.activeElement === file, false, 'new opening rejects a stale capture')
      file.focus(); menu.prepareMove(); move(); menu.suspend(); menu.completeMove()
      assert.equal(window.document.activeElement === file, false); menu.resume()
      file.focus(); menu.prepareMove(); move(); menu.disconnect(); menu.completeMove()
      assert.equal(window.document.activeElement === file, false)
      assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
    } finally { menu.destroy(); window.close() }
  }
})

test('a deferred pointer opening focuses its trigger only while the captured focus still owns the interaction', () => {
  const { window, root, trigger, file } = menuDOM(500, 300)
  const outside = window.document.createElement('button')
  window.document.body.append(outside)
  const menu = createMenuButton({ root, trigger, open: false, position: false,
    items: [{ id: 'file', parentID: null }],
  })
  menu.setItemAttributes(file, 'file')
  const click = () => trigger.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
  try {
    click()
    assert.notEqual(window.document.activeElement, trigger)
    menu.syncControlledValue(true)
    assert.equal(window.document.activeElement, trigger)
    menu.syncControlledValue(false)

    trigger.blur()
    click()
    outside.focus()
    menu.syncControlledValue(true)
    assert.equal(window.document.activeElement, outside)
    menu.syncControlledValue(false)

    click()
    menu.syncControlledValue(false)
    menu.syncControlledValue(true)
    assert.equal(window.document.activeElement, outside)
  } finally { menu.destroy(); window.close() }
})

test('controlled popup focus returns only after an accepted close without replacing newer focus', () => {
  for (const create of [createMenuButton, createContextMenu]) {
    const { window, root, trigger, file } = menuDOM(500, 300)
    const requests = [], outside = window.document.createElement('button')
    window.document.body.append(outside)
    const menu = create({ root, trigger, open: true, position: false,
      items: [{ id: 'file', parentID: null }], defaultHighlightedValue: 'file',
      onOpenChange: value => requests.push(value),
    })
    menu.setItemAttributes(file, 'file')
    try {
      file.focus(); menu.handleEvent('close-popup')
      assert.equal(menu.getSnapshot().state.open, true)
      assert.equal(window.document.activeElement, file, 'a proposal does not move focus')
      menu.syncControlledValue(false)
      assert.equal(window.document.activeElement, trigger, 'accepted close returns focus')
      menu.syncControlledValue(true); file.focus(); menu.handleEvent('close-popup')
      outside.focus(); menu.syncControlledValue(false)
      assert.equal(window.document.activeElement, outside, 'late acknowledgement respects newer focus')
      menu.syncControlledValue(true); file.focus()
      const tab = new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      file.dispatchEvent(tab); outside.focus(); menu.syncControlledValue(false)
      assert.equal(tab.defaultPrevented, false)
      assert.equal(window.document.activeElement, outside, 'focus that left stays where it went')
      menu.syncControlledValue(true); file.focus(); menu.handleEvent('close-popup')
      menu.suspend(); menu.syncControlledValue(false); outside.focus(); menu.resume()
      assert.equal(window.document.activeElement, outside, 'suspension discards a pending return')
      // Focus moved outside is a close request of its own, next to the Tab and the three asked here.
      assert.deepEqual(requests, [false, false, false, false, false])
    } finally { menu.destroy(); outside.remove(); root.remove(); trigger.remove(); window.close() }
  }
})

test('menu reconstruction validates initial submenu navigation through Core', () => {
  const options = { root: new FakeElement(), trigger: new FakeElement(), defaultOpen: true,
    items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }],
    defaultOpenPath: ['file'], defaultHighlightedValue: 'open', position: false,
  }
  const menu = createMenuButton(options)
  assert.deepEqual(menu.state.openPath, ['file']); assert.equal(menu.state.cursor.current, 'open'); menu.destroy()
  const invalid = tryCreateMenuButton({ ...options, defaultOpenPath: ['open'] })
  assert.equal(invalid.ok, false); assert.equal(invalid.error.code, 'invalid-menu-open-path')
})

test('menu families suspend actual root and submenu work while retaining registration and drain callback failures', async () => {
  for (const create of [createMenu, createMenuButton, createContextMenu, createMenubar, createNavigationMenu]) {
    const before = readPositionSourceRegistryDiagnostics(), { window, root, trigger, file, child, submenu } = menuDOM(500, 300)
    let failUpdate = false
    const failure = new Error('Menu projection failed'), requests = []
    const menu = create({ root, trigger, open: true,
      items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }],
      defaultOpenPath: ['file'], defaultHighlightedValue: 'open',
      onOpenChange: value => requests.push(value), onUpdate: () => { if (failUpdate) throw failure },
    })
    menu.setItemAttributes(file, 'file'); menu.setItemAttributes(child, 'open'); menu.setSubmenuAttributes(submenu, 'file')
    try {
      await settlePosition(window); assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before)
      trigger.focus(); root.inert = true; menu.handleEvent({ type: 'focus', id: 'open' })
      const snapshot = menu.getSnapshot()
      for (let cycle = 0; cycle < 3; cycle++) {
        menu.suspend(); menu.suspend(); root.inert = false
        assert.equal(menu.getSnapshot(), snapshot); assert.equal(menu.getActive(), false)
        assert.equal(root.hidden, true); assert.equal(submenu.hidden, true)
        assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
        root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        menu.refresh(); menu.refresh('file'); await settlePosition(window)
        assert.equal(menu.getSnapshot(), snapshot); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
        menu.resume(); menu.resume(); await settlePosition(window)
        assert.equal(menu.getActive(), true); assert.equal(root.hidden, false); assert.equal(submenu.hidden, false)
        assert.equal(document.activeElement, trigger, 'suspended pending focus is not replayed')
        assert.equal(file.getAttribute('aria-controls'), submenu.id); assert.equal(child.tabIndex, 0)
        assert.notDeepEqual(readPositionSourceRegistryDiagnostics(), before)
      }
      assert.deepEqual(requests, [])
      failUpdate = true; assert.throws(() => menu.suspend(), error => error === failure)
      assert.equal(menu.getActive(), false); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
      assert.throws(() => menu.resume(), error => error === failure)
      assert.equal(menu.getActive(), false); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
      failUpdate = false; menu.resume(); await settlePosition(window)
      failUpdate = true; assert.throws(() => menu.disconnect(), error => error === failure)
      menu.resume(); menu.refresh(); menu.setSubmenuAttributes(submenu, 'file'); menu.setItemAttributes(child, 'open')
      assert.equal(menu.getActive(), false); assert.deepEqual(readPositionSourceRegistryDiagnostics(), before)
      assert.equal(file.getAttribute('aria-controls'), null); assert.equal(submenu.id, ''); assert.equal(child.getAttribute('tabindex'), null, 'an item gets its own tabindex back')
      assert.deepEqual(requests, [])
    } finally { failUpdate = false; menu.destroy(); window.close() }
  }
})

test('DOM menu item registration performs constant projection work per flat item', () => {
  for (const size of [64, 512, 2_048]) {
    const root = new FakeElement()
    const items = Array.from({ length: size }, (_, index) => ({ id: `item-${index}`, parentID: null }))
    const elements = items.map(() => new CountingElement())
    const menu = createMenu({ root, items })

    for (let index = 0; index < size; index += 1) menu.setItemAttributes(elements[index], items[index].id)

    const projectionWrites = elements.reduce((total, element) => total + element.projectionWrites, 0)
    assert.equal(projectionWrites, size, `size ${size}: the role, and nothing that is absent already`)
    menu.disconnect()
  }
})

test('DOM menu families register submenu surfaces with linear projection and no registry scans', () => {
  for (const create of [createMenu, createMenuButton, createMenubar, createNavigationMenu]) {
    for (const size of [16, 128, 1_024]) {
      const items = Array.from({ length: size }, (_, id) => [{ id }, { id: `child-${id}`, parentID: id }]).flat()
      const root = new CountingElement()
      const menu = create({ root, trigger: new FakeElement(), items, defaultOpen: true, position: false })
      const hosts = items.map(() => new CountingElement())
      const surfaces = Array.from({ length: size }, () => new CountingElement())
      hosts.forEach((element, index) => menu.setItemAttributes(element, items[index].id))
      hosts.forEach((element) => { element.projectionWrites = 0 })
      root.projectionWrites = 0
      const before = menu.getSnapshot()
      const iterate = Map.prototype[Symbol.iterator]
      let entriesVisited = 0
      Map.prototype[Symbol.iterator] = function* () {
        for (const entry of iterate.call(this)) { entriesVisited += 1; yield entry }
      }
      try {
        surfaces.forEach((element, id) => menu.setSubmenuAttributes(element, id))
        assert.equal(entriesVisited, 0, 'registration probes ownership indexes, not existing registries')
        assert.equal(root.projectionWrites, 0, 'submenu registration does not republish root state')
        assert.equal(menu.getSnapshot(), before)
        assert.ok(hosts.reduce((sum, element) => sum + element.projectionWrites, 0) <= size * 5)
        assert.ok(surfaces.reduce((sum, element) => sum + element.projectionWrites, 0) <= size * 4)
        for (let id = 0; id < size; id += 1) {
          assert.equal(hosts[id * 2 + 1].projectionWrites, 0, 'unrelated leaf projection is untouched')
          assert.equal(hosts[id * 2].getAttribute('aria-controls'), surfaces[id].id)
          assert.equal(surfaces[id].hidden, true)
          assert.equal(surfaces[id].dataset.level, '1')
        }
        hosts.forEach((element) => { element.projectionWrites = 0 })
        surfaces.forEach((element) => { element.projectionWrites = 0 })
        surfaces.forEach((element, id) => menu.setSubmenuAttributes(element, id))
        assert.equal(hosts.reduce((sum, element) => sum + element.projectionWrites, 0), 0)
        assert.equal(surfaces.reduce((sum, element) => sum + element.projectionWrites, 0), 0)
        assert.equal(entriesVisited, 0)
      } finally {
        Map.prototype[Symbol.iterator] = iterate
        menu.destroy()
      }
      surfaces.forEach((element) => { assert.equal(element.id, ''); assert.equal(element.hidden, false) })
      assert.ok([...root.listeners.values()].every((listeners) => listeners.size === 0))
    }
  }
})

test('submenu ownership transfers restore old attributes and leave one live branch', () => {
  for (const create of [createMenu, createMenuButton, createMenubar, createNavigationMenu]) {
    const root = new FakeElement()
    const a = new FakeElement(), b = new FakeElement(), shared = new FakeElement(), replacement = new FakeElement()
    shared.hidden = true; shared.setAttribute('hidden', 'until-found')
    const menu = create({ root, trigger: new FakeElement(), defaultOpen: true, position: false,
      items: [{ id: 0 }, { id: 'leaf-a', parentID: 0 }, { id: '0' }, { id: 'leaf-b', parentID: '0' }],
    })
    try {
      menu.setItemAttributes(a, 0); menu.setItemAttributes(b, '0')
      for (let cycle = 0; cycle < 32; cycle += 1) {
        menu.setSubmenuAttributes(shared, 0)
        const firstID = shared.id
        assert.equal(a.getAttribute('aria-controls'), firstID)
        menu.setSubmenuAttributes(shared, '0')
        assert.equal(a.getAttribute('aria-controls'), null)
        assert.notEqual(shared.id, firstID)
        assert.equal(b.getAttribute('aria-controls'), shared.id)
        menu.setSubmenuAttributes(replacement, '0')
        assert.equal(shared.id, '')
        assert.equal(shared.getAttribute('hidden'), 'until-found')
        menu.releaseSubmenu(shared, '0')
        assert.equal(b.getAttribute('aria-controls'), replacement.id, 'a replaced submenu takes nothing with it')
        menu.releaseSubmenu(replacement, '0')
        menu.releaseSubmenu(replacement, '0')
        assert.equal(replacement.id, '')
        assert.equal(b.getAttribute('aria-controls'), null)
      }
      menu.send({ type: 'focus', id: 0 }); menu.send('open-submenu')
      menu.setSubmenuAttributes(shared, 0)
      assert.equal(shared.hidden, false, 'late registration uses the already-open canonical branch')
      assert.equal(a.getAttribute('aria-expanded'), 'true')
      menu.setSubmenuAttributes(replacement, '0')
      assert.equal(replacement.hidden, true, 'sibling surface does not inherit another branch state')
      shared.id = 'consumer-id'; shared.setAttribute('id', 'consumer-id')
      a.setAttribute('aria-controls', 'consumer-control')
      menu.releaseSubmenu(shared, 0)
      assert.equal(shared.id, 'consumer-id')
      assert.equal(a.getAttribute('aria-controls'), 'consumer-control')
    } finally { menu.destroy() }
  }
})

test('DOM menu item replacement preserves one host owner and unregisters the previous host', () => {
  const root = new FakeElement()
  const shared = new FakeElement()
  const replacement = new FakeElement()
  const menu = createMenu({
    root,
    items: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }],
    disabledItems: ['b'],
  })

  menu.setItemAttributes(shared, 'a')
  menu.setItemAttributes(shared, 'b')
  root.emit('click', { target: shared })
  assert.equal(menu.getSnapshot().state.cursor.current, 'b')

  menu.handleEvent('first')
  menu.setItemAttributes(replacement, 'b')
  root.emit('click', { target: shared })
  assert.equal(menu.getSnapshot().state.cursor.current, 'a')
  root.emit('click', { target: replacement })
  assert.equal(menu.getSnapshot().state.cursor.current, 'b')

  menu.handleEvent('first')
  menu.releaseItem(shared, 'b')
  root.emit('click', { target: replacement })
  assert.equal(menu.getSnapshot().state.cursor.current, 'b', 'a replaced element takes nothing with it')
  menu.releaseItem(replacement, 'b')
  menu.handleEvent('first')
  root.emit('click', { target: replacement })
  assert.equal(menu.getSnapshot().state.cursor.current, 'a')
  menu.disconnect()
})

test('DOM menu transitions project only changed cursor hosts at 1k, 10k, and 100k items', () => {
  for (const size of [1_000, 10_000, 100_000]) {
    const root = new FakeElement()
    const items = Array.from({ length: size }, (_, id) => ({ id }))
    const tabWrites = []
    const elements = items.map(({ id }) => {
      const element = new CountingElement()
      let tabIndex = -1
      Object.defineProperty(element, 'tabIndex', {
        get: () => tabIndex,
        set: (value) => { tabIndex = value; tabWrites.push([id, value]) },
      })
      return element
    })
    const invoked = []
    const menu = createMenu({ root, items, defaultHighlightedValue: 0, onInvoke: (id) => invoked.push(id) })
    try {
      elements.forEach((element, id) => menu.setItemAttributes(element, id))
      elements.forEach((element) => { element.projectionWrites = 0 })
      tabWrites.length = 0
      menu.send('next')
      assert.deepEqual(tabWrites, [[0, -1], [1, 0]])
      tabWrites.length = 0
      menu.send('previous')
      assert.deepEqual(tabWrites, [[1, -1], [0, 0]])
      tabWrites.length = 0
      menu.send('first')
      assert.deepEqual(tabWrites, [])
      root.emit('click', { target: elements.at(-1), composedPath: () => [elements.at(-1), root] })
      assert.deepEqual(invoked, [size - 1])
      assert.deepEqual([...tabWrites], [[0, -1], [size - 1, 0]], 'an inline menu that stays open keeps its place')
      menu.refresh(null)
      assert.equal(elements.reduce((sum, element) => sum + element.projectionWrites, 0), 0)
      assert.equal(menu.state.cursor.current, size - 1, 'an inline leaf remains the visible focus owner after invocation')
    } finally { menu.destroy() }
  }
})

test('DOM menu path deltas match full reconciliation without visiting unrelated submenus', () => {
  const items = [{ id: 'a' }, { id: 'nested', parentID: 'a' }, { id: 'leaf', parentID: 'nested' },
    { id: 'sibling', parentID: 'a' }, { id: 'b' }, { id: 'b-leaf', parentID: 'b' }]
  for (let index = 0; index < 64; index += 1) items.push({ id: `other-${index}` }, { id: `child-${index}`, parentID: `other-${index}` })
  const create = () => {
    const root = new FakeElement()
    const trigger = new FakeElement()
    const elements = new Map(items.map(({ id }) => [id, new CountingElement()]))
    const surfaces = new Map()
    const touched = new Set()
    const menu = createMenuButton({ root, trigger, items, position: false })
    for (const [id, element] of elements) menu.setItemAttributes(element, id)
    for (const id of ['a', 'nested', 'b', ...Array.from({ length: 64 }, (_, index) => `other-${index}`)]) {
      const surface = new FakeElement()
      let hidden = false
      Object.defineProperty(surface, 'hidden', {
        get: () => { touched.add(id); return hidden },
        set: (value) => { touched.add(id); hidden = value },
      })
      surfaces.set(id, surface)
      menu.setSubmenuAttributes(surface, id)
    }
    return { menu, root, trigger, elements, surfaces, touched }
  }
  const actual = create()
  const reference = create()
  try {
    for (const event of ['open-popup', 'open-submenu', 'open-submenu', 'close-submenu',
      { type: 'focus', id: 'b' }, 'open-submenu', 'close-popup', 'open-popup']) {
      actual.touched.clear()
      actual.menu.send(event)
      assert.ok([...actual.touched].every((id) => !id.startsWith('other-')), 'unrelated position/visibility owners are untouched')
      reference.menu.send(event)
      reference.menu.refresh()
      assert.deepEqual(actual.menu.getSnapshot(), reference.menu.getSnapshot())
      assert.equal(actual.root.hidden, reference.root.hidden)
      assert.deepEqual(actual.trigger.attributes, reference.trigger.attributes)
      for (const [id, element] of actual.elements) {
        const expected = reference.elements.get(id)
        assert.equal(element.tabIndex, expected.tabIndex, id)
        for (const attribute of ['role', 'aria-expanded', 'aria-disabled', 'aria-haspopup']) {
          assert.equal(element.getAttribute(attribute), expected.getAttribute(attribute), `${id}: ${attribute}`)
        }
        if (actual.surfaces.has(id)) {
          assert.equal(element.getAttribute('aria-controls'), actual.surfaces.get(id).id)
          assert.equal(actual.surfaces.get(id).hidden, reference.surfaces.get(id).hidden, id)
        }
      }
    }
  } finally { actual.menu.destroy(); reference.menu.destroy() }
})

test('DOM menu controlled publication and explicit host refresh preserve ownership and callback order', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const first = new FakeElement()
  const second = new FakeElement()
  const trace = []
  let disabled = false
  const menu = createMenuButton({ root, trigger, open: false, position: false,
    items: [{ id: 'first' }, { id: 'second' }], policies: { disabled: (id) => disabled && id === 'second' },
    onOpenChange: (open) => { trace.push(`change:${open}`); menu.syncControlledValue(open) },
    onUpdate: () => trace.push(`update:${menu.state.cursor.current}`),
    onInvoke: (id) => { trace.push(`invoke:${id}`); assert.equal(root.hidden, true); assert.equal(second.tabIndex, -1) },
  })
  menu.setItemAttributes(first, 'first'); menu.setItemAttributes(second, 'second')
  try {
    menu.send('open-popup')
    assert.equal(first.tabIndex, 0)
    menu.send('next')
    assert.equal(first.tabIndex, -1); assert.equal(second.tabIndex, 0)
    trace.length = 0
    menu.send('invoke')
    assert.deepEqual(trace, ['change:false', 'invoke:second', 'update:null'], 'the choice is told in full, and the new state once')
    disabled = true
    second.setAttribute('role', 'presentation')
    menu.refresh()
    assert.equal(second.getAttribute('role'), 'menuitem')
    assert.equal(second.getAttribute('aria-disabled'), 'true')
  } finally { menu.destroy() }
})

test('DOM menu click routing follows path depth at 1k, 10k, and 100k registrations', () => {
  const { window } = menuDOM(500, 300)
  for (const size of [1_000, 10_000, 100_000]) {
    const root = new FakeElement()
    const items = Array.from({ length: size }, (_, id) => ({ id, parentID: null }))
    const elements = items.map(() => new FakeElement())
    const descendant = window.document.createElement('span')
    const unmatched = window.document.createElement('span')
    let containsCalls = 0
    let invoked
    const menu = createMenu({ root, items, onInvoke: (id) => { invoked = id } })
    const contains = function (target) {
      containsCalls += 1
      return this === elements.at(-1) && target === descendant
    }
    for (let index = 0; index < size; index += 1) {
      elements[index].contains = contains
      menu.setItemAttributes(elements[index], index)
    }
    const click = [...root.listeners.get('click')][0]
    try {
      for (const matched of [false, true]) {
        const target = matched ? descendant : unmatched
        // A registered host beyond the root is never eligible for this listener.
        const path = matched ? [target, elements.at(-1), root] : [target, root, elements[0]]
        let steps = 0
        let reads = 0
        path[Symbol.iterator] = function* () {
          for (let index = 0; index < this.length; index += 1) { steps += 1; yield this[index] }
        }
        const before = menu.getSnapshot()
        root.emit('click', { target, composedPath() { reads += 1; return path } })
        assert.equal(reads, 1, `size ${size}: one composed path read`)
        assert.equal(steps, 2, `size ${size}: routing stops at the item or root`)
        assert.equal(containsCalls, 0, `size ${size}: no registered-item scan`)
        if (matched) assert.equal(invoked, size - 1)
        else assert.equal(menu.getSnapshot(), before, 'unmatched routing dispatches no transition')
      }
      menu.destroy()
      const before = menu.getSnapshot()
      click({ target: elements[0], composedPath: () => [elements[0], root] })
      assert.equal(menu.getSnapshot(), before, 'stale handlers cannot use cleared registrations')
      assert.equal(root.listeners.get('click').size, 0)
    } finally { menu.destroy() }
  }
})

test('DOM menu click routing uses exact live ownership through replacement and unregister', () => {
  const root = new FakeElement()
  const shared = new FakeElement()
  const replacement = new FakeElement()
  const text = { parentNode: shared }
  shared.parentNode = root
  replacement.parentNode = root
  const invoked = []
  const menu = createMenu({ root, items: [{ id: 0 }, { id: '0' }], onInvoke: (id) => invoked.push(id) })
  const click = (target, composedPath) => {
    menu.handleEvent('open-popup')
    root.emit('click', { target, ...(composedPath === undefined ? {} : { composedPath }) })
  }
  try {
    menu.setItemAttributes(shared, 0)
    click(text)
    assert.deepEqual(invoked, [0])
    menu.setItemAttributes(shared, '0')
    click(text, () => [])
    assert.deepEqual(invoked, [0, '0'])
    menu.setItemAttributes(replacement, '0')
    click(text)
    assert.deepEqual(invoked, [0, '0'], 'a replaced host no longer owns its old ID')
    click(replacement)
    assert.deepEqual(invoked, [0, '0', '0'])
    menu.releaseItem(replacement, '0')
    click(replacement)
    click(null)
    assert.deepEqual(invoked, [0, '0', '0'])
  } finally { menu.destroy() }
})

test('DOM menu descendant routing preserves submenu and disabled-item commands', () => {
  const { window, root, trigger, file, child, submenu } = menuDOM(500, 300)
  // Nested registered hosts must resolve to the closest host, not insertion order.
  const disabled = window.document.createElement('button')
  const disabledText = window.document.createTextNode('Disabled')
  disabled.append(disabledText)
  root.append(disabled)
  const label = window.document.createElement('span')
  file.prepend(label)
  const leafLabel = window.document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  child.append(leafLabel)
  const invoked = []
  const menu = createMenuButton({
    root, trigger, position: false,
    items: [{ id: 'file' }, { id: 'open', parentID: 'file' }, { id: 'disabled' }],
    disabledItems: ['disabled'], onInvoke: (id) => invoked.push(id),
  })
  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(child, 'open')
  menu.setItemAttributes(disabled, 'disabled')
  menu.setSubmenuAttributes(submenu, 'file')
  const click = (target) => target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, composed: true }))
  try {
    menu.send('open-popup')
    click(disabledText)
    assert.equal(menu.state.cursor.current, 'disabled')
    assert.deepEqual(invoked, [])
    click(label)
    assert.deepEqual(menu.state.openPath, ['file'])
    assert.equal(menu.state.cursor.current, 'open')
    click(leafLabel)
    assert.deepEqual(invoked, ['open'])
    assert.equal(menu.state.open, false)
  } finally { menu.destroy() }
})

test('DOM menu button owns disabled, edge, typeahead, and controlled open state', () => {
  let now = 0
  let external = false
  let menu
  const root = new FakeElement()
  const trigger = new FakeElement()
  const disabled = new FakeElement()
  menu = createMenuButton({
    root,
    trigger,
    items: [{ id: 'alpha', parentID: null }, { id: 'beta', parentID: null }, { id: 'build', parentID: null }],
    disabledItems: ['beta'],
    open: external,
    typeahead: { textValue: (id) => id, now: () => now },
    onOpenChange: (open) => { external = open; queueMicrotask(() => menu.syncControlledValue(external)) },
  })

  menu.setItemAttributes(disabled, 'beta')
  assert.equal(disabled.attributes.get('aria-disabled'), 'true')
  menu.handleEvent('open-popup')
  menu.syncControlledValue(true)
  menu.handleEvent('last')
  assert.equal(menu.getSnapshot().state.cursor.current, 'build')
  root.emit('keydown', { key: 'a', altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} })
  assert.equal(menu.getSnapshot().state.cursor.current, 'alpha')
  now = 1001
  root.emit('keydown', { key: 'b', altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} })
  assert.equal(menu.getSnapshot().state.cursor.current, 'beta')
  menu.handleEvent('invoke')
  assert.equal(menu.getSnapshot().state.open, true)
})

test('Space activates an item next to typeahead and continues only a name that is being typed', () => {
  const { window, root } = menuDOM(600, 400), invoked = []
  const ids = ['save as', 'save', 'scale', 'link'], elements = ids.map((id) => window.document.createElement(id === 'link' ? 'a' : 'div'))
  elements[3].href = '#link'; root.replaceChildren(...elements)
  let now = 0
  const menu = createMenu({ root, items: ids.map((id) => ({ id, parentID: null })), defaultHighlightedValue: 'link',
    typeahead: { textValue: (id) => id, now: () => now }, onInvoke: (id) => invoked.push(id) })
  ids.forEach((id, index) => menu.setItemAttributes(elements[index], id))
  const current = () => menu.getSnapshot().state.cursor.current
  const press = (...keys) => {
    for (const key of keys) {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      elements[ids.indexOf(current())].dispatchEvent(event)
      assert.equal(event.defaultPrevented, true, key)
    }
  }
  try {
    press(' ')
    assert.deepEqual(invoked, ['link'], 'a link is followed through its click')
    now = 1000; press('s')
    assert.equal(current(), 'save as')
    press('a', 'v', 'e')
    assert.equal(current(), 'save as', 'a longer name keeps the item it already matches')
    press(' ')
    assert.equal(current(), 'save as'); assert.deepEqual(invoked, ['link'], 'Space belongs to the name')
    now = 2001; press(' ')
    assert.deepEqual(invoked, ['link', 'save as'])
    now = 4000; press('s', 's', 's')
    assert.equal(current(), 'save as', 'the same letter goes round its matches')
    press('ArrowDown', ' ')
    assert.deepEqual(invoked, ['link', 'save as', 'save'], 'an arrow ends the search')
    now = 6000; press('l', ' ')
    assert.equal(current(), 'link'); assert.equal(invoked.length, 3, 'a link takes no Space of a name either')
    press(' ')
    assert.equal(invoked.length, 4, 'a Space that led to no name ended the search')
  } finally { menu.disconnect(); window.close() }
})

test('checkable items show their state in every menu, and only Space keeps the menu open', () => {
  for (const create of [createMenu, createMenubar, createMenuButton, createContextMenu, createNavigationMenu]) {
    const { window, root, trigger } = menuDOM(600, 400), invoked = [], changes = []
    const popup = create === createMenuButton || create === createContextMenu, navigation = create === createNavigationMenu
    const ids = ['grid', 'small', 'plain', 'more', 'inner', 'off'], items = ids.map((id) => ({ id, parentID: id === 'inner' ? 'more' : null }))
    const elements = Object.fromEntries(ids.map((id) => [id, window.document.createElement('div')])), submenu = window.document.createElement('div')
    root.replaceChildren(...ids.filter((id) => id !== 'inner').map((id) => elements[id]), submenu); submenu.append(elements.inner)
    let refuse = false
    const menu = create({ root, items, disabledItems: ['off'], defaultHighlightedValue: 'grid', typeahead: { textValue: (id) => id }, onInvoke: (id) => invoked.push(id),
      ...(popup ? { trigger, defaultOpen: true, position: false, onOpenChange: (open) => changes.push(open), onOpenChangeRequest: (details) => { if (refuse) details.cancel() } } : {}) })
    const read = (id) => [elements[id].getAttribute('role'), elements[id].getAttribute('aria-checked')]
    const press = (id, key, init) => {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      elements[id].dispatchEvent(event)
      return event.defaultPrevented
    }
    try {
      menu.setItemAttributes(elements.grid, 'grid', { checked: true })
      menu.setItemAttributes(elements.small, 'small', { radio: true })
      menu.setItemAttributes(elements.plain, 'plain')
      menu.setItemAttributes(elements.more, 'more', { checked: true })
      menu.setItemAttributes(elements.inner, 'inner', { checked: false })
      menu.setItemAttributes(elements.off, 'off', { checked: true })
      menu.setSubmenuAttributes(submenu, 'more')
      const state = ids.map(read)
      if (navigation) { assert.deepEqual(state, ids.map(() => [null, null])); continue }
      assert.deepEqual(state, [['menuitemcheckbox', 'true'], ['menuitemradio', 'false'], ['menuitem', null], ['menuitem', null], ['menuitemcheckbox', 'false'], ['menuitemcheckbox', 'true']])

      assert.equal(press('grid', ' '), true); assert.equal(press('grid', ' ', { repeat: true }), true)
      assert.deepEqual(invoked, ['grid'], 'a held key invokes once')
      assert.deepEqual([menu.getSnapshot().state.open, menu.getSnapshot().state.cursor.current], [true, 'grid'])
      menu.setItemAttributes(elements.grid, 'grid', { checked: false }); menu.setItemAttributes(elements.small, 'small', { checked: true, radio: true })
      assert.deepEqual([read('grid'), read('small')], [['menuitemcheckbox', 'false'], ['menuitemradio', 'true']])
      menu.setItemAttributes(elements.small, 'small', { checked: 'mixed', radio: true })
      assert.deepEqual(read('small'), ['menuitemradio', 'false'], 'one of a set is on or off')
      menu.setItemAttributes(elements.small, 'small', { checked: 'mixed' })
      assert.deepEqual(read('small'), ['menuitemcheckbox', 'mixed'])
      menu.setItemAttributes(elements.small, 'small', { checked: true })
      assert.deepEqual(read('small'), ['menuitemcheckbox', 'true'])

      menu.handleEvent({ type: 'focus', id: 'more' }); menu.handleEvent('open-submenu')
      press('inner', ' ')
      assert.deepEqual(invoked, ['grid', 'inner']); assert.deepEqual(menu.getSnapshot().state.openPath, ['more'], 'the submenu stays open')
      assert.deepEqual(read('inner'), ['menuitemcheckbox', 'false'], 'an open submenu projects the state again')
      press('off', ' ')
      assert.equal(invoked.length, 2, 'a disabled item is not invoked')

      menu.setItemAttributes(elements.grid, 'grid')
      assert.deepEqual(read('grid'), ['menuitem', null])
      refuse = true; press('small', 'Enter')
      assert.deepEqual(invoked, ['grid', 'inner', 'small'], 'a refused close still invokes')
      assert.equal(menu.getSnapshot().state.open, true)
      refuse = false; press('small', 'Enter')
      assert.equal(invoked.length, 4); assert.equal(menu.getSnapshot().state.open, !popup); assert.deepEqual(changes, popup ? [false] : [])
    } finally { menu.disconnect(); window.close() }
  }
})

test('DOM menu typeahead folds case the same way on every host locale', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const menu = createMenuButton({
    root,
    trigger,
    items: [{ id: 'alpha', parentID: null }, { id: 'Iris', parentID: null }],
    typeahead: { textValue: (id) => id },
  })
  // This engine ignores the process locale for no-argument case mapping, so a Turkish host is modeled
  // by routing those calls to `tr`, where `I` lowercases to a dotless `ı`.
  const original = String.prototype.toLocaleLowerCase
  String.prototype.toLocaleLowerCase = function (locales) { return original.call(this, locales ?? 'tr') }
  try {
    menu.handleEvent('open-popup')
    root.emit('keydown', { key: 'i', altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} })
    assert.equal(menu.getSnapshot().state.cursor.current, 'Iris')
  } finally {
    String.prototype.toLocaleLowerCase = original
    menu.destroy()
  }
})

test('DOM menu owns hidden submenu surfaces and collision-safe placement', async () => {
  const { window, root, trigger, file, child, submenu } = menuDOM(500, 300, {
    file: { left: 400, right: 480, top: 120, bottom: 160, width: 80, height: 40 },
    submenu: { left: 0, right: 140, top: 0, bottom: 120, width: 140, height: 120 },
  })
  const menu = createMenuButton({
    root,
    trigger,
    items: [{ id: 'file', parentID: null }, { id: 'new', parentID: 'file' }],
  })

  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(child, 'new')
  menu.setSubmenuAttributes(submenu, 'file')
  assert.equal(submenu.hidden, true)
  assert.equal(submenu.getAttribute('role'), 'menu')
  assert.equal(file.getAttribute('aria-controls'), submenu.id)

  menu.handleEvent('open-popup')
  menu.handleEvent('open-submenu')
  await settlePosition(window)
  assert.equal(submenu.hidden, false)
  assert.equal(submenu.dataset.side, 'left')
  assert.equal(submenu.dataset.align, 'start')
  assert.equal(submenu.style.left, '252px')
  assert.equal(submenu.style.top, '120px')

  window.innerWidth = 800
  window.dispatchEvent(new window.Event('resize'))
  await settlePosition(window)
  assert.equal(submenu.dataset.side, 'right')
  assert.equal(submenu.dataset.align, 'start')
  assert.equal(submenu.style.left, '488px')
})

test('DOM menu button positions its popup without occupying trigger layout', async () => {
  // Without an align option the menu starts at the trigger's left edge in either direction.
  for (const direction of ['ltr', 'rtl']) {
    const { window, root, trigger } = menuDOM(500, 300, {
      root: { left: 0, right: 180, top: 0, bottom: 120, width: 180, height: 120 },
      trigger: { left: 100, right: 180, top: 60, bottom: 100, width: 80, height: 40 },
    })
    const menu = createMenuButton({
      root,
      trigger,
      direction,
      items: [{ id: 'new', parentID: null }],
    })

    assert.equal(root.hidden, true)
    menu.handleEvent('open-popup')
    await settlePosition(window)

    assert.equal(root.hidden, false)
    assert.equal(root.dataset.side, 'bottom')
    assert.equal(root.dataset.align, 'start', direction)
    assert.equal(root.style.position, 'absolute')
    assert.equal(root.style.left, '100px', direction)
    assert.equal(root.style.top, '108px')
  }
})

test('every menu marks its submenus as anchored and gives them no layer order', () => {
  for (const create of [createMenu, createMenubar, createNavigationMenu, createMenuButton, createContextMenu]) {
    const { root, trigger, file, child, submenu } = menuDOM(500, 300, {})
    const popup = create === createMenuButton || create === createContextMenu
    const menu = create({
      root, items: [{ id: 'file', parentID: null }, { id: 'new', parentID: 'file' }], defaultHighlightedValue: null,
      ...(popup ? { trigger, defaultOpen: true, position: false } : {}),
    })
    menu.setItemAttributes(file, 'file')
    menu.setItemAttributes(child, 'new')
    menu.setSubmenuAttributes(submenu, 'file')
    menu.handleEvent({ type: 'focus', id: 'file' })
    menu.handleEvent('open-submenu')
    assert.deepEqual(menu.getSnapshot().state.openPath, ['file'], create.name)
    assert.equal(submenu.dataset.placement, 'anchored', create.name)
    assert.equal(submenu.style.getPropertyValue('--sectile-layer-order'), '', create.name)
    menu.disconnect()
    assert.equal(submenu.dataset.placement, undefined, create.name)
  }
})

test('DOM menubar opens its top-level submenu below the horizontal item', async () => {
  const { window, root, file, child, submenu } = menuDOM(500, 300, {
    file: { left: 100, right: 180, top: 60, bottom: 100, width: 80, height: 40 },
    submenu: { left: 0, right: 140, top: 0, bottom: 120, width: 140, height: 120 },
  })
  const menubar = createMenubar({
    root,
    items: [{ id: 'file', parentID: null }, { id: 'new', parentID: 'file' }],
    defaultHighlightedValue: 'file',
  })

  menubar.setItemAttributes(file, 'file')
  menubar.setItemAttributes(child, 'new')
  menubar.setSubmenuAttributes(submenu, 'file')
  assert.equal(file.dataset.level, '0')
  assert.equal(child.dataset.level, '1')
  assert.equal(submenu.dataset.level, '1')
  menubar.handleEvent('open-submenu')
  await settlePosition(window)

  assert.equal(submenu.hidden, false)
  assert.equal(submenu.dataset.side, 'bottom')
  assert.equal(submenu.dataset.align, 'start')
  assert.equal(submenu.style.left, '100px')
  assert.equal(submenu.style.top, '108px')
})

test('DOM menus reverse horizontal navigation and submenu placement in RTL', async () => {
  const { window, root, file, child, submenu } = menuDOM(800, 300, {
    file: { left: 400, right: 480, top: 60, bottom: 100, width: 80, height: 40 },
    submenu: { left: 0, right: 140, top: 0, bottom: 120, width: 140, height: 120 },
  })
  const menu = createMenubar({
    root,
    direction: 'rtl',
    items: [{ id: 'file', parentID: null }, { id: 'edit', parentID: null }, { id: 'new', parentID: 'file' }],
    defaultHighlightedValue: 'edit',
  })
  file.style.direction = 'rtl'

  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(child, 'new')
  menu.setSubmenuAttributes(submenu, 'file')
  root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.equal(menu.getSnapshot().state.cursor.current, 'file')
  menu.handleEvent('open-submenu')
  await settlePosition(window)
  assert.equal(submenu.dataset.align, 'end')
  assert.equal(submenu.style.left, '340px')
  assert.equal(root.getAttribute('dir'), 'rtl')
})

test('DOM navigation menu preserves native navigation roles and toggles panels', () => {
  const root = new FakeElement()
  const products = new FakeElement()
  const overview = new FakeElement()
  const panel = new FakeElement()
  const navigation = createNavigationMenu({
    root,
    items: [{ id: 'products', parentID: null }, { id: 'overview', parentID: 'products' }],
    defaultHighlightedValue: 'products',
    label: 'Primary',
  })

  navigation.setItemAttributes(products, 'products')
  navigation.setItemAttributes(overview, 'overview')
  navigation.setSubmenuAttributes(panel, 'products')
  assert.equal(root.attributes.get('role'), 'navigation')
  assert.equal(products.attributes.has('role'), false)
  assert.equal(panel.hidden, true)

  navigation.handleEvent('open-submenu')
  assert.equal(panel.hidden, false)
  assert.equal(panel.attributes.has('role'), false)
  navigation.handleEvent('escape')
  assert.equal(panel.hidden, true)
})

test('pointer clicks retain the branch cursor at every depth across DOM menu profiles', () => {
  const profiles = [
    ['Menu', createMenu, false],
    ['Menubar', createMenubar, false],
    ['NavigationMenu', createNavigationMenu, false],
    ['MenuButton', createMenuButton, true],
    ['ContextMenu', createContextMenu, true],
  ]
  const items = [{ id: 'file', parentID: null }, { id: 'export', parentID: 'file' }, { id: 'pdf', parentID: 'export' }]
  for (const [name, create, popup] of profiles) {
    const root = new FakeElement()
    const file = new FakeElement()
    const exportItem = new FakeElement()
    const pdf = new FakeElement()
    const menu = create({ root, items, ...(popup ? { trigger: new FakeElement(), defaultOpen: true, position: false } : {}) })
    const click = (target, detail = 1) => root.emit('click', { detail, composedPath: () => [target, root] })
    try {
      menu.setItemAttributes(file, 'file')
      menu.setItemAttributes(exportItem, 'export')
      menu.setItemAttributes(pdf, 'pdf')

      click(file)
      assert.deepEqual(menu.state.openPath, ['file'], name)
      assert.equal(menu.state.cursor.current, 'file', name)

      click(exportItem)
      assert.deepEqual(menu.state.openPath, ['file', 'export'], name)
      assert.equal(menu.state.cursor.current, 'export', name)

      click(exportItem)
      assert.deepEqual(menu.state.openPath, ['file'], name)
      click(exportItem, 0)
      assert.deepEqual(menu.state.openPath, ['file', 'export'], name)
      assert.equal(menu.state.cursor.current, 'pdf', name)
    } finally { menu.destroy() }
  }
})

test('standalone menu roots preserve consumer-authored hidden state', () => {
  const root = new FakeElement()
  root.setAttribute('hidden', 'until-found')
  root.hidden = true
  const menu = createMenu({ root, items: [{ id: 'file', parentID: null }] })

  assert.equal(root.getAttribute('hidden'), 'until-found')
  assert.equal(root.hidden, true)
  menu.suspend(); menu.resume()
  assert.equal(root.getAttribute('hidden'), 'until-found')
  menu.disconnect()
  assert.equal(root.getAttribute('hidden'), 'until-found')
})

test('menu button restores its exact hidden baseline without overwriting a later consumer change', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  root.setAttribute('hidden', 'until-found')
  root.hidden = true
  const menu = createMenuButton({ root, trigger, items: [{ id: 'file', parentID: null }] })

  assert.equal(root.getAttribute('hidden'), '')
  menu.handleEvent('open-popup')
  assert.equal(root.getAttribute('hidden'), null)
  menu.disconnect()
  assert.equal(root.getAttribute('hidden'), 'until-found')

  const consumerRoot = new FakeElement()
  const consumerMenu = createMenuButton({ root: consumerRoot, trigger: new FakeElement(), items: [{ id: 'file', parentID: null }] })
  assert.equal(consumerRoot.getAttribute('hidden'), '')
  consumerRoot.setAttribute('hidden', 'until-found')
  consumerRoot.hidden = true
  consumerMenu.disconnect()
  assert.equal(consumerRoot.getAttribute('hidden'), 'until-found')
})

test('menu visibility management can be delegated to the renderer', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const file = new FakeElement()
  const child = new FakeElement()
  const submenu = new FakeElement()
  root.setAttribute('hidden', 'until-found'); root.hidden = true
  submenu.setAttribute('hidden', 'until-found'); submenu.hidden = true
  const menu = createMenuButton({
    root, trigger, manageVisibility: false,
    items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }],
  })

  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(child, 'open')
  menu.setSubmenuAttributes(submenu, 'file')
  menu.handleEvent('open-popup')
  menu.handleEvent('open-submenu')
  assert.equal(root.getAttribute('hidden'), 'until-found')
  assert.equal(submenu.getAttribute('hidden'), 'until-found')
  menu.handleEvent('close-popup')
  menu.refresh()
  assert.equal(root.getAttribute('hidden'), 'until-found')
  assert.equal(submenu.getAttribute('hidden'), 'until-found')
  menu.disconnect()
})

test('renderer-owned menu visibility defers focus until the surface is visible', async () => {
  const { window, root, trigger, file, child, submenu } = menuDOM(500, 300)
  root.hidden = true
  submenu.hidden = true
  const menu = createMenuButton({
    root, trigger, manageVisibility: false, position: false,
    items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }],
  })
  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(child, 'open')
  menu.setSubmenuAttributes(submenu, 'file')
  trigger.focus()

  menu.handleEvent('open-popup')
  assert.equal(document.activeElement, trigger)
  root.hidden = false
  menu.refresh()
  assert.equal(document.activeElement, file)

  menu.handleEvent('open-submenu')
  assert.equal(document.activeElement, file)
  submenu.hidden = false
  menu.refresh()
  assert.equal(document.activeElement, file)
  await settlePosition(window)
  assert.equal(document.activeElement, child)
  menu.disconnect()
})

test('controlled menu focus waits for owner acceptance and survives renderer refreshes', () => {
  const { root, trigger, file } = menuDOM(500, 300)
  const menu = createMenuButton({
    root, trigger, open: false, manageVisibility: false, position: false,
    items: [{ id: 'file', parentID: null }],
  })
  menu.setItemAttributes(file, 'file')
  trigger.focus()
  assert.equal(menu.send('open-popup'), true)
  menu.refresh()
  assert.equal(menu.state.open, false)
  assert.equal(menu.state.cursor.current, null)
  assert.equal(document.activeElement, trigger)

  // The renderer keeps the surface hidden until it is ready; the menu owns only `inert`.
  root.hidden = true
  assert.equal(menu.syncControlledValue(true).ok, true)
  assert.equal(menu.state.cursor.current, 'file')
  assert.equal(document.activeElement, trigger)
  root.hidden = false
  menu.refresh()
  assert.equal(document.activeElement, file)
  assert.equal(file.tabIndex, 0)
  menu.destroy()
})

test('a menu hands over the focus it could not deliver, by the end that was asked for', () => {
  const { root, trigger, file, child } = menuDOM(500, 300)
  const items = ['one', 'two'], elements = [file, child]
  const connect = (open) => {
    const menu = createMenuButton({
      root, trigger, manageVisibility: false, position: false, defaultOpen: open,
      items: items.map(id => ({ id, parentID: null })),
    })
    items.forEach((id, index) => menu.setItemAttributes(elements[index], id))
    return menu
  }
  root.append(child); root.hidden = true
  for (const [event, request, focused] of [['open-popup', 'first', file], ['last', 'last', child]]) {
    trigger.focus()
    let menu = connect(false)
    menu.handleEvent('open-popup')
    if (event !== 'open-popup') menu.handleEvent(event)
    assert.equal(document.activeElement, trigger)
    assert.equal(menu.takeFocusRequest(), request)
    assert.equal(menu.takeFocusRequest(), undefined, 'a request is handed over once')
    menu.disconnect()
    root.hidden = false
    menu.refresh()
    assert.equal(document.activeElement, trigger, 'the old menu leaves the focus to its successor')
    menu = connect(true)
    if (request === 'last') menu.handleEvent('last'); else menu.focusCurrent()
    assert.equal(document.activeElement, focused)
    assert.equal(menu.takeFocusRequest(), undefined, 'a delivered request is not handed over')
    root.hidden = true
    menu.disconnect()
  }
  const closed = connect(false)
  trigger.focus()
  closed.focusCurrent()
  assert.equal(document.activeElement, trigger, 'a closed menu takes no focus')
  closed.disconnect()
})

test('a controlled menu opened with ArrowUp starts at its last item once the owner accepts', () => {
  const { window, root, trigger, file, child } = menuDOM(500, 300)
  root.append(child)
  const press = key => trigger.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  for (const [key, expected] of [['ArrowUp', child], ['ArrowDown', file]]) {
    const menu = createMenuButton({
      root, trigger, open: false, position: false, items: [{ id: 'one', parentID: null }, { id: 'two', parentID: null }],
    })
    menu.setItemAttributes(file, 'one'); menu.setItemAttributes(child, 'two')
    trigger.focus()
    press(key)
    assert.equal(menu.state.open, false)
    menu.syncControlledValue(true)
    assert.equal(document.activeElement, expected, key)
    menu.destroy()
  }
})

test('controlled menu rejection clears the pending host focus request', () => {
  const { root, trigger, file } = menuDOM(500, 300)
  const menu = createMenuButton({
    root, trigger, open: false, position: false,
    items: [{ id: 'file', parentID: null }],
  })
  menu.setItemAttributes(file, 'file')
  trigger.focus()
  menu.send('open-popup')
  menu.syncControlledValue(false)
  menu.syncControlledValue(true)
  menu.refresh()
  assert.equal(menu.state.cursor.current, null)
  assert.equal(document.activeElement, trigger)
  menu.destroy()
})

test('positioned menu disposal cancels a pending focus handoff', async () => {
  const { window, root, trigger, file } = menuDOM(500, 300)
  const menu = createMenuButton({ root, trigger, items: [{ id: 'file', parentID: null }] })
  menu.setItemAttributes(file, 'file')
  trigger.focus()
  menu.send('open-popup')
  assert.equal(document.activeElement, trigger)
  menu.destroy()
  await settlePosition(window)
  assert.equal(document.activeElement, trigger)
})

test('menu unregister restores submenu visibility and generated ID ownership', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const file = new FakeElement()
  const child = new FakeElement()
  const submenu = new FakeElement()
  submenu.setAttribute('hidden', 'until-found')
  submenu.hidden = true
  const menu = createMenuButton({
    root, trigger,
    items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }],
  })

  menu.setItemAttributes(file, 'file')
  menu.setItemAttributes(child, 'open')
  menu.setSubmenuAttributes(submenu, 'file')
  const generated = submenu.id
  assert.notEqual(generated, '')
  assert.equal(file.getAttribute('aria-controls'), generated)
  assert.equal(submenu.getAttribute('hidden'), '')

  menu.releaseSubmenu(submenu, 'file')
  assert.equal(file.getAttribute('aria-controls'), null)
  assert.equal(submenu.getAttribute('hidden'), 'until-found')
  assert.equal(submenu.id, '')
  menu.releaseItem(file, 'file')
  menu.disconnect()
})

class FakeView {
  listeners = new Map()
  constructor(innerWidth, innerHeight) { this.innerWidth = innerWidth; this.innerHeight = innerHeight }
  addEventListener(type, listener) { const set = this.listeners.get(type) ?? new Set(); set.add(listener); this.listeners.set(type, set) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type) { for (const listener of this.listeners.get(type) ?? []) listener() }
}

test('navigation menu root arrows move between roots and carry an open panel', () => {
  const { window, root } = menuDOM(600, 400)
  const menu = createNavigationMenu({ root, items: [
    { id: 'products', parentID: null }, { id: 'overview', parentID: 'products' },
    { id: 'docs', parentID: null }, { id: 'guides', parentID: 'docs' },
  ], defaultHighlightedValue: 'docs' })
  const key = (name) => root.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  try {
    menu.handleEvent({ type: 'open-submenu', focus: false })
    key('ArrowUp')
    assert.equal(menu.getSnapshot().state.cursor.current, 'products')
    assert.deepEqual(menu.getSnapshot().state.openPath, ['products'])
    key('ArrowRight')
    assert.equal(menu.getSnapshot().state.cursor.current, 'docs')
    assert.deepEqual(menu.getSnapshot().state.openPath, ['docs'])
  } finally { menu.disconnect() }
})

/** Real elements for a tree of items, whose keys and clicks bubble as in a page. */
function pageMenu(create, items, options = {}) {
  const { window } = menuDOM(600, 400), page = window.document.body
  const make = (tag = 'div') => window.document.createElement(tag)
  const root = make(), trigger = make('button'), outside = make('button')
  trigger.id = 'trigger'; outside.id = 'outside'
  page.replaceChildren(trigger, root, outside)
  const popup = create === createMenuButton || create === createContextMenu
  const menu = create({ root, items, ...(popup ? { trigger, position: false } : {}), ...options })
  const elements = {}, submenus = {}
  const add = (id, parentID = null, element = make('button')) => {
    const surface = parentID === null ? root : submenus[parentID] ??= make()
    if (parentID !== null && !surface.isConnected) { root.append(surface); menu.setSubmenuAttributes(surface, parentID) }
    element.id = id
    surface.append(element)
    elements[id] = element
    menu.setItemAttributes(element, id)
  }
  for (const { id, parentID } of items) add(id, parentID ?? null)
  const key = (target, name, init = {}) => {
    const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  const click = (target, detail = 1) => target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail }))
  // A submenu takes the focus once it has its place.
  const focused = async () => { await settlePosition(window); return window.document.activeElement.id }
  return { window, menu, root, trigger, outside, elements, submenus, add, key, click, focused, close: () => { menu.disconnect(); window.close() } }
}

const FILES = [{ id: 'file' }, { id: 'open', parentID: 'file' }, { id: 'save', parentID: 'file' }, { id: 'edit' }, { id: 'help' }]
const INLINE = [createMenu, createMenubar, createNavigationMenu]

test('a menu takes other items in place, and a person whose item is gone goes to the one beside it', async () => {
  for (const create of [...INLINE, createMenuButton]) {
    const updates = [], { menu, root, trigger, elements, submenus, add, focused, close } = pageMenu(create, FILES, {
      ...(create === createMenuButton ? { defaultOpen: true } : {}), onUpdate: () => updates.push(menu.getSnapshot().revision),
    })
    try {
      menu.handleEvent('first'); menu.handleEvent('open-submenu')
      assert.equal(await focused(), 'open', create.name)
      updates.length = 0
      assert.equal(menu.configure({ items: FILES.filter(({ id }) => id !== 'open'), label: 'Files', direction: 'rtl' }).ok, true)
      assert.deepEqual([menu.getSnapshot().state.cursor.current, menu.getSnapshot().state.openPath], ['save', ['file']], create.name)
      assert.equal(await focused(), 'save', create.name)
      assert.equal(updates.length, 1, 'one change is told once')
      assert.deepEqual([root.getAttribute('dir'), root.getAttribute('aria-label')], ['rtl', 'Files'])
      menu.releaseItem(elements.open, 'open')

      // The submenu goes, and with it the way in and what its item says about it.
      assert.equal(menu.configure({ items: [{ id: 'edit' }, { id: 'file' }, { id: 'new' }] }).ok, true)
      assert.deepEqual([menu.getSnapshot().state.cursor.current, menu.getSnapshot().state.openPath], ['file', []], create.name)
      assert.equal(await focused(), 'file', create.name)
      for (const name of ['aria-haspopup', 'aria-expanded', 'aria-controls']) assert.equal(elements.file.getAttribute(name), null, `${create.name}: ${name}`)
      assert.equal(menu.getSubmenuID('file'), undefined)
      assert.equal(submenus.file.getAttribute('data-placement'), null)
      assert.equal(root.getAttribute('aria-label'), null)
      menu.handleEvent('next')
      assert.equal(await focused(), 'file', 'an item waits for its element')
      add('new')
      assert.equal(await focused(), 'new', create.name)

      menu.configure({ items: FILES, disabled: true })
      assert.equal(root.getAttribute('aria-disabled'), 'true')
      if (create === createMenuButton) assert.equal(trigger.getAttribute('aria-disabled'), 'true')
      menu.configure({ items: FILES })
      assert.equal(root.getAttribute('aria-disabled'), null)
      if (create === createMenuButton) assert.equal(trigger.getAttribute('aria-disabled'), null)
      const { revision } = menu.getSnapshot()
      assert.equal(menu.configure({ items: [{ id: 'twice' }, { id: 'twice' }] }).ok, false)
      assert.equal(menu.configure({ items: FILES, model: createMenuModel(FILES) }).error.code, 'dom.menu-definition-ambiguous')
      assert.equal(menu.getSnapshot().revision, revision, 'refused items change nothing')
    } finally { close() }
  }
})

test('other items do not take the focus from another control, also when the application removed the focused one first', async () => {
  const { menu, elements, outside, focused, close } = pageMenu(createMenu, [{ id: 'one' }, { id: 'two' }, { id: 'three' }])
  try {
    menu.handleEvent('first')
    outside.focus()
    menu.configure({ items: [{ id: 'two' }, { id: 'three' }] })
    assert.equal(menu.getSnapshot().state.cursor.current, 'two')
    assert.equal(await focused(), 'outside')
    menu.focusCurrent()
    elements.two.remove()
    menu.configure({ items: [{ id: 'three' }] })
    assert.equal(await focused(), 'three', 'the person was in the menu')
  } finally { close() }
})

test('the focus goes along when another element shows the same item', async () => {
  const { window, menu, root, elements, outside, focused, close } = pageMenu(createMenu, [{ id: 'one' }, { id: 'two' }])
  const other = id => Object.assign(window.document.createElement('button'), { id })
  try {
    menu.handleEvent('last')
    const kept = other('kept'); root.append(kept)
    menu.setItemAttributes(kept, 'two')
    assert.equal(await focused(), 'kept', 'the old element is still there')
    const next = other('next')
    kept.remove(); menu.releaseItem(kept, 'two'); root.append(next)
    menu.setItemAttributes(next, 'two')
    assert.equal(await focused(), 'next', 'the old element went first')
    menu.setItemAttributes(elements.one, 'one')
    outside.focus()
    next.remove(); root.append(elements.two)
    menu.setItemAttributes(elements.two, 'two')
    assert.equal(await focused(), 'outside', 'a person who left is not taken back')
  } finally { close() }
})

test('the owner of a menu button passes its open state along with other items', async () => {
  const { menu, trigger, root, focused, close } = pageMenu(createMenuButton, [{ id: 'one' }, { id: 'two' }], { open: false })
  try {
    trigger.focus()
    assert.equal(menu.configure({ items: [{ id: 'one' }, { id: 'two' }] }).ok, false, 'an owned value cannot be left out')
    menu.handleEvent({ type: 'open-popup', focus: 'last' })
    assert.equal(menu.configure({ items: [{ id: 'one' }, { id: 'two' }] }, true).ok, true)
    assert.equal(root.hidden, false)
    assert.equal(await focused(), 'two', 'the answer starts where the person asked')
    assert.equal(menu.configure({ items: [{ id: 'two' }] }, false).ok, true)
    assert.equal(root.hidden, true)
    assert.equal(await focused(), 'trigger')
  } finally { close() }
})

test('a menu in the page never closes: leaving it leads back to its root item', async () => {
  for (const create of INLINE) {
    const { menu, elements, submenus, root, key, focused, close } = pageMenu(create, FILES, { onUpdate: () => { assert.equal(menu.getSnapshot().state.open, true) } })
    try {
      menu.handleEvent({ type: 'focus', id: 'file' }); menu.handleEvent('open-submenu')
      assert.equal(await focused(), 'open')
      assert.equal(key(elements.open, 'Tab'), false, 'Tab goes on in the page')
      assert.deepEqual(menu.getSnapshot().state.openPath, [])
      assert.equal(submenus.file.hidden, true)
      assert.equal(document.activeElement.id, 'file', `${create.name}: the page goes on from the root item at once`)
      const before = menu.getSnapshot().state
      assert.equal(menu.handleEvent('close-popup'), true)
      assert.equal(menu.getSnapshot().state, before)
      assert.equal(root.hidden, false)
    } finally { close() }
  }
})

test('a control inside a menu keeps its keys, and a letter that finds nothing stays with the page', () => {
  const { window, menu, root, elements, key, close } = pageMenu(createMenu, [{ id: 'one' }, { id: 'two' }], {
    typeahead: { textValue: id => id },
  })
  try {
    const field = window.document.createElement('input'), beside = window.document.createElement('button')
    elements.two.append(field); root.append(beside)
    menu.handleEvent('first')
    for (const name of ['ArrowDown', 'Home', 'Enter', ' ', 't']) {
      assert.equal(key(field, name), false, `field: ${name}`)
      assert.equal(key(beside, name), false, `beside: ${name}`)
    }
    assert.equal(menu.getSnapshot().state.cursor.current, 'one')
    assert.equal(key(elements.one, 'x'), false)
    assert.equal(key(elements.one, 'F2'), false)
    elements.two.focus()
    assert.equal(key(elements.two, 'F2'), false)
    assert.equal(menu.getSnapshot().state.cursor.current, 'one', 'a key without a meaning leads nowhere')
    assert.equal(key(elements.two, 'Home'), true)
    assert.equal(menu.getSnapshot().state.cursor.current, 'one')
  } finally { close() }
})

test('a submenu that stands elsewhere in the page hears its keys and clicks once', () => {
  for (const create of INLINE) {
    const invoked = [], { window, menu, root, elements, submenus, key, click, close } = pageMenu(create, FILES, { onInvoke: id => invoked.push(id) })
    try {
      menu.handleEvent({ type: 'focus', id: 'file' }); menu.handleEvent('open-submenu')
      window.document.body.append(submenus.file)
      menu.focusCurrent()
      assert.equal(key(elements.open, 'ArrowDown'), true, create.name)
      assert.equal(menu.getSnapshot().state.cursor.current, 'save')
      click(elements.save)
      assert.deepEqual(invoked, ['save'])
      menu.handleEvent({ type: 'focus', id: 'file' }); menu.handleEvent('open-submenu')
      root.append(submenus.file)
      assert.equal(key(elements.open, 'ArrowDown'), true)
      assert.equal(menu.getSnapshot().state.cursor.current, 'save', 'one key is one step')
      window.document.body.append(submenus.file)
      menu.suspend()
      assert.equal(key(elements.save, 'ArrowDown'), false)
      menu.resume()
      assert.equal(key(elements.save, 'ArrowDown'), true)
      menu.releaseSubmenu(submenus.file, 'file')
      assert.equal(key(elements.open, 'ArrowDown'), false, 'a released submenu says nothing')
    } finally { close() }
  }
})

test('a held key does not choose what it led to', async () => {
  const invoked = [], { menu, elements, key, focused, close } = pageMenu(createMenu, FILES, { onInvoke: id => invoked.push(id) })
  try {
    menu.handleEvent('first')
    key(elements.file, 'Enter')
    assert.equal(await focused(), 'open')
    assert.equal(key(elements.open, 'Enter', { repeat: true }), true)
    assert.deepEqual(invoked, [])
    key(elements.open, 'Enter')
    assert.deepEqual(invoked, ['open'])
  } finally { close() }
})

test('a click on an item that is not shown any more runs nothing', () => {
  const invoked = [], { menu, elements, click, close } = pageMenu(createMenuButton, FILES, { defaultOpen: true, onInvoke: id => invoked.push(id) })
  try {
    menu.handleEvent({ type: 'focus', id: 'help' })
    click(elements.save)
    assert.deepEqual(invoked, [])
    assert.equal(menu.getSnapshot().state.open, true)
    assert.equal(menu.getSnapshot().state.cursor.current, 'help')
  } finally { close() }
})

test('a disabled menu can still be left', () => {
  const { menu, root, elements, key, close } = pageMenu(createMenuButton, FILES, { defaultOpen: true })
  try {
    menu.handleEvent('first')
    menu.configure({ items: FILES, disabled: true })
    assert.equal(key(elements.file, 'ArrowDown'), false)
    assert.equal(menu.handleEvent('invoke'), false)
    assert.equal(key(elements.file, 'Escape'), true)
    assert.deepEqual([menu.getSnapshot().state.open, root.hidden], [false, true])
  } finally { close() }
})

test('a menu gives its root and its trigger back as they were', () => {
  const { window } = menuDOM(600, 400), root = window.document.createElement('div'), trigger = window.document.createElement('button')
  window.document.body.replaceChildren(trigger, root)
  root.setAttribute('dir', 'rtl'); root.setAttribute('aria-label', 'Mine'); trigger.setAttribute('aria-expanded', 'false')
  const names = ['role', 'dir', 'aria-label', 'aria-disabled', 'tabindex', 'hidden', 'aria-haspopup', 'aria-expanded']
  const read = () => [root, trigger].map(element => names.map(name => element.getAttribute(name)))
  const before = read()
  const menu = createMenuButton({ root, trigger, position: false, items: FILES, label: 'Theirs', defaultOpen: true })
  assert.deepEqual([root.getAttribute('role'), root.getAttribute('aria-label'), trigger.getAttribute('aria-expanded')], ['menu', 'Mine', 'true'])
  menu.disconnect()
  assert.deepEqual(read(), before)
  // A renderer may show the button of an open menu before the menu comes. Nothing is open once it is gone.
  trigger.setAttribute('aria-expanded', 'true')
  createMenuButton({ root, trigger, position: false, items: FILES, open: true }).disconnect()
  assert.deepEqual(read(), before)
  window.close()
})

/** A menu in the page with File, Edit and Help beside each other, a submenu for the first two, and a control after it. */
function fileMenu(create) {
  const { window, root } = menuDOM(600, 400), make = (id, tag = 'button') => Object.assign(window.document.createElement(tag), { id })
  const items = Object.fromEntries(['file', 'open', 'recent', 'edit', 'undo', 'help'].map((id) => [id, make(id)]))
  const panels = { file: make('file-panel', 'div'), edit: make('edit-panel', 'div') }, search = make('search', 'input'), after = make('after')
  root.replaceChildren(items.file, items.edit, items.help, panels.file)
  panels.file.append(items.open, items.recent, search)
  panels.edit.append(items.undo)
  // One submenu stands elsewhere in the page, as in a portal.
  window.document.body.append(after, panels.edit)
  const menu = create({ root, defaultHighlightedValue: 'file',
    items: [{ id: 'file', parentID: null }, { id: 'edit', parentID: null }, { id: 'help', parentID: null },
      { id: 'open', parentID: 'file' }, { id: 'recent', parentID: 'file' }, { id: 'undo', parentID: 'edit' }] })
  for (const [id, element] of Object.entries(items)) menu.setItemAttributes(element, id)
  for (const [id, element] of Object.entries(panels)) menu.setSubmenuAttributes(element, id)
  const point = (type, target, init = {}) => target.dispatchEvent(new window.PointerEvent(type, { bubbles: true, composed: true, pointerType: 'mouse', ...init }))
  return {
    window, root, menu, items, panels, search, after, point,
    show: () => { menu.handleEvent({ type: 'focus', id: 'file' }); menu.handleEvent({ type: 'open-submenu', focus: false }) },
    at: () => { const { cursor, openPath } = menu.getSnapshot().state; return [cursor.current, ...openPath] },
    focused: () => window.document.activeElement?.id ?? '',
  }
}

test('a press or the focus beside a menu in the page closes its submenus and stays where it went', async () => {
  for (const create of [createMenu, createMenubar, createNavigationMenu]) {
    const { window, root, menu, items, panels, after, point, show, at, focused } = fileMenu(create)
    try {
      show()
      for (const inside of [items.open, items.edit, panels.file]) point('pointerdown', inside)
      assert.deepEqual(at(), ['file', 'file'], `${create.name}: a press in the menu closes nothing`)
      menu.handleEvent('open-submenu'); await settlePosition(window)
      point('pointerdown', window.document.body)
      assert.deepEqual(at(), ['file'], create.name)
      assert.equal(focused(), 'open', `${create.name}: the menu moves no focus`)

      show(); menu.handleEvent('open-submenu')
      after.focus()
      assert.deepEqual([at(), focused()], [['file'], 'after'], create.name)

      // The free space beside the items belongs to the page, and so does what the application puts there.
      show(); point('pointerdown', root)
      assert.deepEqual(at(), ['file'], create.name)

      show(); menu.suspend(); menu.resume()
      assert.deepEqual(at(), ['file', 'file'], create.name)
      menu.suspend(); point('pointerdown', after); menu.resume()
      assert.deepEqual(at(), ['file', 'file'], `${create.name}: a suspended menu hears nothing`)
      point('pointerdown', after, { pointerType: 'touch' })
      assert.deepEqual(at(), ['file'], create.name)

      show(); menu.configure({ disabled: true, items: [{ id: 'file' }, { id: 'open', parentID: 'file' }] })
      point('pointerdown', after)
      assert.deepEqual(at(), ['file'], `${create.name}: a disabled menu can be left`)
    } finally { menu.disconnect(); window.close() }
  }
})

test('a submenu elsewhere in the page belongs to its menu', () => {
  const { window, menu, items, panels, after, point, at } = fileMenu(createMenubar)
  try {
    menu.handleEvent({ type: 'focus', id: 'edit' }); menu.handleEvent('open-submenu')
    items.undo.focus(); point('pointerdown', panels.edit)
    assert.deepEqual(at(), ['undo', 'edit'])
    items.edit.focus()
    assert.deepEqual(at(), ['undo', 'edit'], 'the focus is still in the menu')
    items.undo.focus(); after.focus()
    assert.deepEqual(at(), ['edit'])
  } finally { menu.disconnect(); window.close() }
})

test('what happens in an overlay that was opened from a submenu closes only that overlay', () => {
  for (const create of [createMenubar, createNavigationMenu]) {
    const { window, menu, search, after, point, show, at } = fileMenu(create)
    const make = (parent) => { const root = window.document.createElement('div'), field = window.document.createElement('input'); root.append(field); parent.append(root); return { root, field } }
    const under = make(window.document.body), over = make(window.document.body)
    const lower = createPopover({ root: under.root, trigger: after, position: false, defaultOpen: true })
    show()
    const upper = createPopover({ root: over.root, trigger: search, position: false })
    try {
      upper.handleEvent('open')
      point('pointerdown', over.field); over.field.focus()
      assert.deepEqual(at(), ['file', 'file'], `${create.name}: the panel stays under what it opened`)
      point('pointerdown', window.document.body)
      assert.deepEqual([upper.getSnapshot().state.open, at()], [false, ['file', 'file']], `${create.name}: the topmost overlay goes first`)
      point('pointerdown', under.field)
      assert.deepEqual([lower.getSnapshot().state.open, at()], [true, ['file']], `${create.name}: an overlay from before is a part of the page`)
    } finally { upper.disconnect(); lower.disconnect(); menu.disconnect(); window.close() }
  }
})

test('a pointer that passes along a row shows each submenu once one is open', () => {
  for (const create of [createMenubar, createNavigationMenu]) {
    const { window, menu, items, search, after, point, show, at, focused } = fileMenu(create)
    const click = (element) => element.dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true }))
    try {
      items.file.focus(); point('pointerover', items.edit)
      assert.deepEqual(at(), ['file'], `${create.name}: nothing opens before the person asks`)
      click(items.file); point('pointerover', items.edit, { pointerType: 'touch' })
      assert.deepEqual(at(), ['file', 'file'], `${create.name}: a finger does not rest anywhere`)
      point('pointerover', items.edit)
      assert.deepEqual([at(), focused()], [['edit', 'edit'], 'edit'], create.name)
      click(items.edit)
      assert.deepEqual(at(), ['edit', 'edit'], `${create.name}: the click takes what the pointer opened`)
      click(items.edit)
      assert.deepEqual(at(), ['edit'], create.name)

      show(); point('pointerover', items.help)
      assert.deepEqual(at(), ['file', 'file'], `${create.name}: an item without a submenu is only passed`)
      search.focus(); point('pointerover', items.edit)
      assert.deepEqual([at(), focused()], [['file', 'file'], 'search'], `${create.name}: a control in the panel keeps its panel`)
      items.file.focus(); point('pointerover', items.edit); menu.handleEvent('previous-root'); menu.handleEvent('next-root')
      click(items.edit)
      assert.deepEqual(at(), ['edit'], `${create.name}: the pointer did not open it this time`)
      after.focus(); point('pointerover', items.file)
      assert.deepEqual([at(), focused()], [['edit'], 'after'], create.name)
    } finally { menu.disconnect(); window.close() }
  }
  const { window, menu, items, point, show, at } = fileMenu(createMenu)
  show(); point('pointerover', items.edit)
  assert.deepEqual(at(), ['file', 'file'], 'a column opens beside its items, where the way to a submenu may cross another item')
  menu.disconnect(); window.close()
})

test('a menu in the page listens around itself only while a submenu is open, and leaves nothing behind', () => {
  const { window, root, menu, show } = fileMenu(createMenubar), { document } = window, heard = []
  for (const target of [document, root]) {
    const { addEventListener: add, removeEventListener: remove } = target
    target.addEventListener = (type, ...rest) => { heard.push(`+${type}`); add.call(target, type, ...rest) }
    target.removeEventListener = (type, ...rest) => { heard.push(`-${type}`); remove.call(target, type, ...rest) }
  }
  const taken = () => heard.splice(0).filter((name) => name.includes('pointer'))
  show(); assert.deepEqual(taken(), ['+pointerdown', '+pointerover'])
  menu.handleEvent('next-root'); assert.deepEqual(taken(), [])
  menu.handleEvent('close-submenu'); assert.deepEqual(taken(), ['-pointerdown', '-pointerover'])
  show(); taken(); menu.disconnect(); assert.deepEqual(taken(), ['-pointerdown', '-pointerover'])
  window.close()
})

test('a submenu keeps the placement that its renderer wrote', async () => {
  const { window, menu, panels } = fileMenu(createMenubar)
  menu.releaseSubmenu(panels.file, 'file')
  panels.file.setAttribute('data-placement', 'anchored')
  const writes = []
  new window.MutationObserver((records) => writes.push(...records)).observe(panels.file, { attributeFilter: ['data-placement'] })
  menu.setSubmenuAttributes(panels.file, 'file')
  menu.setSubmenuAttributes(panels.file, 'edit')
  menu.disconnect()
  await settlePosition(window)
  assert.deepEqual([panels.file.getAttribute('data-placement'), writes.length], ['anchored', 0])
  assert.equal(panels.edit.hasAttribute('data-placement'), false)
  window.close()
})

function menuDOM(width, height, rects = {}) {
  const window = new Window({ url: 'https://sectile.dev/' })
  window.requestAnimationFrame = (callback) => setTimeout(() => callback(0), 0)
  window.cancelAnimationFrame = (handle) => clearTimeout(handle)
  window.innerWidth = width
  window.innerHeight = height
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
    getComputedStyle: window.getComputedStyle.bind(window),
  })
  const make = (name) => {
    const element = window.document.createElement(name === 'trigger' || name === 'file' || name === 'child' ? 'button' : 'div')
    const rect = rects[name] ?? { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }
    element.getBoundingClientRect = () => ({ ...rect, x: rect.left, y: rect.top, toJSON() {} })
    Object.defineProperties(element, {
      offsetWidth: { configurable: true, value: rect.width },
      offsetHeight: { configurable: true, value: rect.height },
    })
    return element
  }
  const root = make('root'); const trigger = make('trigger'); const file = make('file'); const child = make('child'); const submenu = make('submenu')
  file.append(child, submenu)
  root.append(file)
  window.document.body.append(trigger, root)
  return { window, root, trigger, file, child, submenu }
}

async function settlePosition(window) {
  await new Promise((resolve) => setTimeout(resolve, 10))
}

class FakeElement {
  attributes = new Map()
  dataset = {}
  hidden = false
  id = ''
  listeners = new Map()
  style = {}
  tabIndex = -1
  constructor(rect = undefined, view = null) {
    this.rect = rect ?? { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }
    this.ownerDocument = view === null ? undefined : { defaultView: view }
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  addEventListener(type, listener) { const set = this.listeners.get(type) ?? new Set(); set.add(listener); this.listeners.set(type, set) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type, event = {}) { for (const listener of this.listeners.get(type) ?? []) listener(event) }
  contains(target) { return target === this }
  focus() {}
  getBoundingClientRect() { return this.rect }
}

class CountingElement extends FakeElement {
  projectionWrites = 0
  setAttribute(name, value) { this.projectionWrites += 1; super.setAttribute(name, value) }
  removeAttribute(name) { this.projectionWrites += 1; super.removeAttribute(name) }
}
