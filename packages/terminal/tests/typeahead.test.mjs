/* One rule for a typed name in every control that has a row of names. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createListbox } from '../.verification-dist/listbox.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createMenubar } from '../.verification-dist/menubar.js'
import { createSelect, tryCreateSelect } from '../.verification-dist/select.js'
import { createTreeView } from '../.verification-dist/tree-view.js'

const NAMES = ['Oslo', 'École', 'Łódź', 'Straße', '강남역', 'New Haven', 'New York', 'Save as', 'Saved', 'Zoom']
const ROWS = NAMES.map((id) => ({ id, parentID: null }))
const LETTERS = { ' ': 'space', '\r': 'enter', '\x1b': 'escape' }

/** How each control is made, and what a person has chosen in it. */
const CONTROLS = {
  listbox: (typeahead) => { const control = createListbox({ items: NAMES, selectionMode: 'multiple', typeahead }); return { control, chosen: () => control.getSnapshot().state.selection.selected } },
  'tree view': (typeahead) => { const control = createTreeView({ nodes: ROWS, selectionMode: 'multiple', typeahead }); return { control, chosen: () => control.getSnapshot().state.selection.selected } },
  select: (typeahead) => { const values = [], control = createSelect({ items: NAMES, open: true, typeahead, onValueChange: (id) => values.push(id) }); return { control, chosen: () => values } },
  ...Object.fromEntries(Object.entries({ 'menu button': createMenuButton, menubar: createMenubar }).map(([name, create]) => [name, (typeahead) => {
    const invoked = [], control = create({ items: ROWS, open: true, typeahead, onInvoke: (id) => invoked.push(id) })
    return { control, chosen: () => invoked }
  }])),
}

for (const [name, create] of Object.entries(CONTROLS)) {
  const typed = (run) => () => {
    const clock = { now: 0 }, { control, chosen } = create({ textValue: (id) => id, now: () => clock.now })
    const current = () => { const { cursor, choice } = control.getSnapshot().state; return (cursor ?? choice.cursor).current }
    const press = (text, input = {}) => control.handleKeyboardInput({ key: LETTERS[text] ?? text, text, ...input })
    const from = (id) => { clock.now += 2000; control.handleEvent({ type: 'focus', id }) }
    try { run({ control, clock, press, from, current, chosen }) } finally { control.destroy() }
  }

  test(`${name} finds a name by what people type for it`, typed(({ press, from, current, chosen }) => {
    for (const [text, id] of [['ecole', 'École'], ['lodz', 'Łódź'], ['strasse', 'Straße'], ['ㄱㄴㅇ', '강남역'], ['new', 'New Haven'],
      ['new y', 'New York'], ['save as', 'Save as'], ['saved', 'Saved']]) {
      from('Oslo')
      for (const letter of text) assert.equal(press(letter), true, `${letter} of ${text}`)
      assert.equal(current(), id, text)
    }
    from('Oslo'); press('강남'); assert.equal(current(), '강남역', 'an input method sends whole syllables')
    assert.deepEqual([...chosen()], [], 'a Space inside a name chooses nothing')
  }))

  test(`${name} goes round one letter and starts anew after a pause or a named key`, typed(({ clock, press, from, current, chosen }) => {
    from('Oslo')
    assert.deepEqual(['s', 's', 's', 's'].map((letter) => (press(letter), current())), ['Straße', 'Save as', 'Saved', 'Straße'])
    clock.now += 1000; press('a'); assert.equal(current(), 'Straße', 'the text waits a second')
    clock.now += 1001; press('n'); assert.equal(current(), 'New Haven')
    press('', { key: 'home' }); press('z'); assert.equal(current(), 'Zoom')
    press('', { key: 'home' }); press(' '); assert.deepEqual([...chosen()], ['Oslo'], 'Space acts when no name is being typed')
  }))

  test(`${name} takes the Space of a text that leads nowhere once, and no control character`, typed(({ press, from, current, chosen }) => {
    from('Saved'); press('o'); press('x'); press('s')
    assert.equal(current(), 'Oslo', 'the letters after a mistake are no new name')
    press(' '); assert.deepEqual([...chosen()], [])
    press(' '); assert.deepEqual([...chosen()], ['Oslo'])
    from('Oslo'); press('n'); press('\r'); press('e')
    assert.equal(current(), name === 'tree view' ? 'New Haven' : 'École', 'Enter ends the name, and means nothing to a tree')
    from('Oslo'); assert.equal(press('n', { altKey: true }), false); assert.equal(press('n', { ctrlKey: true }), false); assert.equal(current(), 'Oslo')
  }))
}

test('terminal typeahead refuses wrong options and leaves the letters of a closed menu', () => {
  assert.equal(tryCreateSelect({ items: NAMES, typeahead: { textValue: 'name' } }).error.code, 'invalid-typeahead-text-value')
  const menu = createMenuButton({ items: ROWS, typeahead: { textValue: (id) => id } })
  assert.equal(menu.handleKeyboardInput({ key: 'n', text: 'n' }), false)
  menu.handleEvent('open-popup')
  assert.equal(menu.handleKeyboardInput({ key: 'n', text: 'n' }), true)
  assert.equal(menu.getSnapshot().state.cursor.current, 'New Haven')
  menu.destroy()
})
