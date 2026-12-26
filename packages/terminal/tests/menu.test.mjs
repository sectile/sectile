import assert from 'node:assert/strict'
import test from 'node:test'
import { createMenuModel } from '@sectile/core/menu'
import { createMenu } from '../.verification-dist/menu.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createMenubar } from '../.verification-dist/menubar.js'
import { createNavigationMenu } from '../.verification-dist/navigation-menu.js'

const items = [
  { id: 'file', parentID: null }, { id: 'new', parentID: 'file' }, { id: 'open', parentID: 'file' },
  { id: 'edit', parentID: null }, { id: 'copy', parentID: 'edit' }, { id: 'help', parentID: null },
]
const press = (menu, ...keys) => keys.map((key) => menu.handleKeyboardInput(typeof key === 'string' ? { key } : key))
const read = (menu) => {
  const { open, cursor, openPath } = menu.getSnapshot().state
  return [open, cursor.current, openPath.join('/')]
}

test('terminal menu button opens, goes into a submenu and runs an item', () => {
  const said = []
  const menu = createMenuButton({ items, onInvoke: (id) => said.push(id), onOpenChange: (open) => said.push(open), onUpdate: () => said.push('update') })
  assert.equal(menu.handleEvent('open-popup'), true)
  assert.deepEqual(press(menu, 'right', 'enter'), [true, true])
  assert.deepEqual(read(menu), [false, null, ''])
  assert.deepEqual(said, [true, 'update', 'update', false, 'new', 'update'])
  // Enter on an item with a submenu opens it, whoever reads the key.
  menu.handleEvent('open-popup'); press(menu, 'enter')
  assert.deepEqual(read(menu), [true, 'new', 'file'])
  assert.deepEqual(press(menu, 'escape', 'escape', 'escape'), [true, true, false])
  assert.deepEqual(read(menu), [false, null, ''])
})

test('terminal menu typeahead folds case the same way on every host locale', () => {
  const menu = createMenuButton({ items: [{ id: 'alpha', parentID: null }, { id: 'Iris', parentID: null }], typeahead: { textValue: (id) => id } })
  // This engine ignores the process locale for no-argument case mapping, so a Turkish host is modeled
  // by routing those calls to `tr`, where `I` lowercases to a dotless `ı`.
  const original = String.prototype.toLocaleLowerCase
  String.prototype.toLocaleLowerCase = function (locales) { return original.call(this, locales ?? 'tr') }
  try {
    menu.handleEvent('open-popup')
    menu.handleKeyboardInput({ key: 'i' })
    assert.equal(menu.getSnapshot().state.cursor.current, 'Iris')
  } finally {
    String.prototype.toLocaleLowerCase = original
  }
})

test('terminal menu button owns disabled, edge, typeahead, and controlled open state', () => {
  let now = 0
  const menu = createMenuButton({
    items: [{ id: 'alpha', parentID: null }, { id: 'beta', parentID: null }, { id: 'build', parentID: null }],
    disabledItems: ['beta'], open: false, typeahead: { textValue: (id) => id, now: () => now },
    onOpenChange: (open) => { queueMicrotask(() => menu.syncControlledValue(open)) },
  })
  menu.handleEvent('open-popup'); menu.syncControlledValue(true)
  press(menu, 'end')
  assert.equal(menu.getSnapshot().state.cursor.current, 'build')
  press(menu, 'a')
  assert.equal(menu.getSnapshot().state.cursor.current, 'alpha')
  now = 1001
  press(menu, 'b')
  assert.equal(menu.getSnapshot().state.cursor.current, 'beta')
  menu.handleEvent('invoke')
  assert.equal(menu.getSnapshot().state.open, true)
  assert.deepEqual(press(menu, 'z'), [false], 'no name begins with it')
})

test('terminal menu button whose owner keeps it open stays where the person is', () => {
  const said = []
  const menu = createMenuButton({
    items, open: true, defaultHighlightedValue: 'open', defaultOpenPath: ['file'],
    onOpenChange: (open) => { said.push(open); menu.syncControlledValue(true) }, onInvoke: (id) => said.push(id),
  })
  press(menu, 'enter')
  assert.deepEqual([read(menu), said], [[true, 'open', 'file'], [false, 'open']])
})

test('a terminal menu that is a part of the page never closes and keeps the place of a person', () => {
  for (const create of [createMenu, createMenubar, createNavigationMenu]) {
    const ran = [], menu = create({ items, defaultHighlightedValue: 'open', defaultOpenPath: ['file'], onInvoke: (id) => ran.push(id) })
    press(menu, 'enter')
    assert.deepEqual([read(menu), ran], [[true, 'file', ''], ['open']])
    press(menu, 'escape')
    assert.deepEqual(read(menu), [true, 'file', ''])
    assert.equal(menu.handleEvent('close-popup'), true)
    assert.deepEqual(read(menu), [true, 'file', ''])
  }
})

test('terminal menus take other items in place', () => {
  const without = (...ids) => createMenuModel(items.filter(({ id }) => !ids.includes(id)))
  for (const create of [createMenu, createMenubar, createNavigationMenu, createMenuButton]) {
    let updates = 0
    const menu = create({ items, defaultOpen: true, defaultHighlightedValue: 'open', defaultOpenPath: ['file'], onUpdate: () => { updates += 1 } })
    assert.equal(menu.configure({ model: without('new') }).ok, true)
    assert.deepEqual([read(menu), updates], [[true, 'open', 'file'], 1])
    assert.equal(menu.configure({ model: without('open') }).ok, true)
    assert.deepEqual(read(menu), [true, 'new', 'file'])
    assert.equal(menu.configure({ model: without('open'), disabledItems: ['open'] }).ok, false)
    menu.destroy()
    assert.equal(menu.configure({ model: without() }).error.code, 'connection-destroyed')
  }
  const owned = createMenuButton({ items, open: false })
  assert.equal(owned.configure({ model: without() }).error.code, 'controlled-shape-mismatch')
  assert.equal(owned.configure({ model: without('file', 'new', 'open') }, true).ok, true)
  assert.deepEqual(read(owned), [true, null, ''])
})

test('terminal menubar follows its vertical tree projection', () => {
  const menubar = createMenubar({ items, defaultHighlightedValue: 'file' })
  for (const [key, ...expected] of [
    ['down', true, 'edit', ''], ['up', true, 'file', ''], ['right', true, 'new', 'file'], ['down', true, 'open', 'file'], ['left', true, 'file', ''],
  ]) {
    press(menubar, key)
    assert.deepEqual(read(menubar), expected, key)
  }
})

test('terminal navigation menu keeps horizontal roots and uses vertical nested panels', () => {
  const navigation = createNavigationMenu({ items, defaultHighlightedValue: 'file' })
  for (const [key, ...expected] of [
    ['right', true, 'edit', ''], ['left', true, 'file', ''], ['down', true, 'new', 'file'], ['down', true, 'open', 'file'], ['left', true, 'file', ''],
    // Up goes along the row as Left does. Only Down enters the panel of an item.
    ['up', true, 'help', ''],
  ]) {
    press(navigation, key)
    assert.deepEqual(read(navigation), expected, key)
  }
})

test('terminal navigation menu moves between roots through Core root movement', () => {
  const navigation = createNavigationMenu({ items, defaultHighlightedValue: 'file' })
  // An open panel follows the root cursor, as a pointer-opened panel does.
  navigation.handleEvent({ type: 'open-submenu', focus: false })
  assert.deepEqual(read(navigation), [true, 'file', 'file'])
  press(navigation, 'right')
  assert.deepEqual(read(navigation), [true, 'edit', 'edit'])
  press(navigation, 'left')
  assert.deepEqual(read(navigation), [true, 'file', 'file'])
})
