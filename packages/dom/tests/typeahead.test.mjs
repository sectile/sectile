/* One rule for a typed name in every control that has a row of names, whatever markup and focus it uses. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createCheckboxTree } from '../.verification-dist/checkbox-tree.js'
import { createListbox } from '../.verification-dist/listbox.js'
import { createMenu } from '../.verification-dist/menu.js'
import { createMenubar } from '../.verification-dist/menubar.js'
import { createSelect } from '../.verification-dist/select.js'
import { createTransfer } from '../.verification-dist/transfer.js'
import { createTreeView } from '../.verification-dist/tree-view.js'

const NAMES = ['Oslo', 'École', 'Łódź', 'Straße', '강남역', 'New Haven', 'New York', 'Save as', 'Saved', 'Zoom']
const row = (parentID = null) => NAMES.map((id) => ({ id, parentID }))
const listbox = (state) => state.selection.selected
const list = (control) => ({
  focus: (id) => control.handleEvent({ type: 'focus', id }), current: () => control.getSnapshot().state.cursor.current,
  chosen: () => listbox(control.getSnapshot().state),
})

/** How each control is made in `document`, and what a person has chosen in it. */
const CONTROLS = {
  listbox: (root, typeahead) => { const control = createListbox({ root, items: NAMES, selectionMode: 'multiple', typeahead }); return { control, ...list(control) } },
  'tree view': (root, typeahead) => { const control = createTreeView({ root, nodes: row(), selectionMode: 'multiple', typeahead }); return { control, ...list(control) } },
  'checkbox tree': (root, typeahead) => { const control = createCheckboxTree({ root, nodes: row(), typeahead }); return { control, ...list(control) } },
  select: (root, typeahead, { document }) => {
    const popup = root.appendChild(document.createElement('div')), trigger = document.body.appendChild(document.createElement('button'))
    const values = [], control = createSelect({ root, trigger, popup, list: popup, items: NAMES, open: true, position: false, typeahead, onValueChange: (id) => values.push(id) })
    return { control, target: popup, focus: (id) => control.handleEvent({ type: 'focus', id }), current: () => control.getSnapshot().state.choice.cursor.current, chosen: () => values }
  },
  transfer: (root, typeahead, { document }) => {
    const targetRoot = document.body.appendChild(document.createElement('div'))
    const control = createTransfer({ nodes: [{ id: 'from', parentID: null }, { id: 'to', parentID: null }, ...row('from')], sourceID: 'from', targetID: 'to', sourceRoot: root, targetRoot, typeahead })
    return { control, focus: (id) => control.handleEvent({ type: 'listbox', side: 'source', event: { type: 'focus', id } }),
      current: () => control.getSnapshot().state.source.cursor.current, chosen: () => listbox(control.getSnapshot().state.source) }
  },
  ...Object.fromEntries(Object.entries({ menu: createMenu, menubar: createMenubar }).map(([name, create]) => [name, (root, typeahead) => {
    const invoked = [], control = create({ root, items: row(), typeahead, onInvoke: (id) => invoked.push(id) })
    return { control, focus: (id) => control.handleEvent({ type: 'focus', id }), current: () => control.getSnapshot().state.cursor.current, chosen: () => invoked }
  }])),
}

for (const [name, create] of Object.entries(CONTROLS)) {
  const typed = (run) => () => {
    const window = new Window(), { document } = window, root = document.body.appendChild(document.createElement('div')), clock = { now: 0 }
    const made = create(root, { textValue: (id) => id, now: () => clock.now }, window), target = made.target ?? root
    /** Presses a key and tells whether the control used it. */
    const press = (key, input = {}) => {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...input })
      Object.defineProperty(event, 'getModifierState', { value: (modifier) => modifier === input.modifier })
      target.dispatchEvent(event)
      return event.defaultPrevented
    }
    const from = (id) => { clock.now += 2000; made.focus(id) }
    try { run({ ...made, clock, press, from }) } finally { made.control.destroy(); window.close() }
  }

  test(`${name} finds a name by what people type for it`, typed(({ press, from, current, chosen }) => {
    for (const [text, id] of [['ecole', 'École'], ['École', 'École'], ['lodz', 'Łódź'], ['łódź', 'Łódź'], ['strasse', 'Straße'],
      ['강남', '강남역'], ['ㄱㄴㅇ', '강남역'], ['new', 'New Haven'], ['new y', 'New York'], ['save as', 'Save as'], ['saved', 'Saved']]) {
      from('Oslo')
      for (const key of text) assert.equal(press(key), true, `${key} of ${text}`)
      assert.equal(current(), id, text)
    }
    assert.deepEqual([...chosen()], [], 'a Space inside a name chooses nothing')
  }))

  test(`${name} goes round the names of one letter and starts anew after a pause or a named key`, typed(({ clock, press, from, current, chosen }) => {
    from('Oslo')
    assert.deepEqual(['s', 's', 's', 's'].map((key) => (press(key), current())), ['Straße', 'Save as', 'Saved', 'Straße'])
    from('Oslo')
    press('n'); clock.now += 1000; press('e'); assert.equal(current(), 'New Haven', 'the text waits a second')
    clock.now += 1001; press('s'); assert.equal(current(), 'Save as')
    press('Home'); assert.equal(current(), 'Oslo')
    press('z'); assert.equal(current(), 'Zoom', 'the letter begins a name of its own')
    press('End'); press('Home'); assert.equal(press(' '), true); assert.deepEqual([...chosen()], ['Oslo'], 'Space acts when no name is being typed')
  }))

  test(`${name} keeps a typed text that leads nowhere, and takes a Space of it once`, typed(({ press, from, current, chosen }) => {
    from('Saved')
    press('o'); assert.equal(current(), 'Oslo')
    press('x'); press('s'); assert.equal(current(), 'Oslo', 'the letters after a mistake are no new name')
    assert.equal(press(' '), true, 'the page does not scroll')
    assert.deepEqual([...chosen()], []); assert.equal(current(), 'Oslo')
    assert.equal(press(' '), true); assert.deepEqual([...chosen()], ['Oslo'])
  }))

  test(`${name} leaves shortcuts and composed text alone and takes the third letter of a key`, typed(({ press, from, current }) => {
    from('Oslo')
    for (const input of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { isComposing: true }]) {
      assert.equal(press('n', input), false, JSON.stringify(input)); assert.equal(current(), 'Oslo')
    }
    assert.equal(press('ł', { ctrlKey: true, altKey: true, modifier: 'AltGraph' }), true); assert.equal(current(), 'Łódź')
  }))
}
