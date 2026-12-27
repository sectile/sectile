import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createAccordion } from '../.verification-dist/accordion.js'
import { createCascadeList } from '../.verification-dist/cascade-list.js'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createCheckboxGroup } from '../.verification-dist/checkbox-group.js'
import { createListbox } from '../.verification-dist/listbox.js'
import { createRadioGroup } from '../.verification-dist/radio-group.js'
import { createSelect } from '../.verification-dist/select.js'
import { createTabs } from '../.verification-dist/tabs.js'
import { createToggleGroup } from '../.verification-dist/toggle-group.js'
import { createToolbar } from '../.verification-dist/toolbar.js'

const IDS = ['a', 'b', 'c']

/** Each control under one shape: how it is created, how an item is bound, and what it chose. */
const CONTROLS = {
  'radio group': {
    create: options => createRadioGroup(options), item: id => id, single: true,
  },
  'manual tabs': { create: options => createTabs(options), item: id => ({ id }), single: true },
  'toggle group': { create: options => createToggleGroup(options), item: id => ({ id }) },
  'checkbox group': { create: options => createCheckboxGroup(options), item: id => ({ id }) },
  accordion: {
    create: (options) => {
      const connection = createAccordion(options)
      return Object.assign(Object.create(connection), { setItemAttributes: connection.setTriggerAttributes })
    },
    item: id => ({ id }),
    stopsEverywhere: true,
  },
  listbox: { create: options => createListbox(options), item: id => ({ id }), rootHoldsFocus: true },
}
/** The tab stops of the items while `current` is the current one. */
const stops = (control, current) => IDS.map(id => (control.stopsEverywhere || id === current ? 0 : -1))
const ROVING = Object.entries(CONTROLS).filter(([, control]) => !control.rootHoldsFocus)

/** Compares without printing the elements, which would print the whole window. */
const assertFocus = (document, element, message) => {
  const { activeElement } = document
  assert.ok(activeElement === element, `${message ?? 'the focus is elsewhere'}: ${activeElement?.outerHTML.slice(0, 120)}`)
}
const settle = async () => { await Promise.resolve(); await Promise.resolve() }

async function mounted(control, options, run) {
  const window = new Window({ url: 'https://sectile.dev/choice' })
  const previous = { HTMLElement: globalThis.HTMLElement, Node: globalThis.Node }
  Object.assign(globalThis, { HTMLElement: window.HTMLElement, Node: window.Node })
  const { document } = window
  const root = document.createElement('div'), outside = document.createElement('button')
  document.body.append(outside, root)
  const connection = control.create({ root, items: IDS, ...options })
  const items = Object.fromEntries(IDS.map((id) => {
    const element = document.createElement(control.rootHoldsFocus ? 'div' : 'button')
    root.append(element)
    connection.setItemAttributes(element, control.item(id))
    return [id, element]
  }))
  const press = (target, key) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  try { await run({ window, document, root, outside, items, connection, press }) }
  finally {
    connection.destroy()
    Object.assign(globalThis, previous)
    window.close()
  }
}

const shown = element => ['aria-checked', 'aria-selected', 'aria-pressed', 'aria-expanded'].map(name => element.getAttribute(name)).find(state => state !== null)
const value = (control, id) => (control.single ? id : id === null ? [] : [id])
const cursor = connection => connection.getSnapshot().state.cursor.current
const chosen = connection => [...connection.getSnapshot().state.selection.selected]

for (const [name, control] of Object.entries(CONTROLS)) {
  test(`${name}: a control inside an item, or beside the items, keeps its keys`, async () => {
    await mounted(control, { defaultHighlightedValue: 'a' }, async ({ document, root, items, connection, press }) => {
      const field = document.createElement('input'), inner = document.createElement('button'), beside = document.createElement('button')
      items.a.append(field, inner)
      root.append(beside)
      const before = connection.getSnapshot()
      for (const key of ['ArrowDown', 'ArrowRight', 'Home', ' ', 'Enter', 'x']) assert.equal(press(field, key), false, `field ${key}`)
      for (const key of [' ', 'Enter']) assert.equal(press(inner, key), false, `button ${key}`)
      for (const key of ['ArrowDown', 'ArrowRight', ' ']) assert.equal(press(beside, key), false, `beside ${key}`)
      assert.equal(connection.getSnapshot(), before)
    })
  })

  test(`${name}: a key that does nothing here stays with the page, and Space never scrolls it`, async () => {
    await mounted(control, {}, async ({ root, items, press }) => {
      const target = control.rootHoldsFocus ? root : items.a
      target.focus()
      assert.equal(press(target, 'Escape'), false)
      assert.equal(press(target, 'Tab'), false)
      assert.equal(press(target, 'F6'), false)
      assert.equal(press(target, ' '), true)
    })
  })

  test(`${name}: the application draws the new choice also when its value callback fails`, async () => {
    const failure = new Error('value callback failed'), errors = []
    let draw = () => {}
    await mounted(control, { onValueChange: () => { throw failure }, onUpdate: () => { draw() } }, async ({ window, root, items, connection, press }) => {
      draw = () => { for (const id of IDS) connection.setItemAttributes(items[id], control.item(id)) }
      window.addEventListener('error', ({ error }) => { errors.push(error) })
      items.b.focus()
      items.b.click()
      if (chosen(connection).length === 0) press(control.rootHoldsFocus ? root : items.b, 'Enter')
      assert.deepEqual([chosen(connection), shown(items.b), shown(items.a)], [['b'], 'true', 'false'])
      assert.deepEqual(errors, [failure])
    })
  })

  test(`${name}: a value from the owner moves the cursor of a control without the focus, and never the focus`, async () => {
    await mounted(control, { value: value(control, 'a') }, async ({ document, root, outside, items, connection }) => {
      outside.focus()
      assert.equal(connection.update({ value: value(control, 'c') }).ok, true)
      await settle()
      assert.deepEqual(chosen(connection), ['c'])
      assertFocus(document,outside)
      if (control.single) assert.equal(cursor(connection), 'c')

      const target = control.rootHoldsFocus ? root : items.b
      connection.handleEvent({ type: 'focus', id: 'b' })
      await settle()
      assertFocus(document,target)
      connection.update({ value: value(control, 'a') })
      await settle()
      assert.equal(cursor(connection), 'b', 'the person keeps their place')
      assertFocus(document,target)
    })
  })

  test(`${name}: one state is published once, also when the owner answers inside the event`, async () => {
    let updates = 0, connection
    const accept = next => connection.update({ value: next?.value ?? next })
    await mounted(control, { value: value(control, null), defaultHighlightedValue: 'a', onValueChange: accept, onUpdate: () => { updates += 1 } },
      async ({ connection: created, items }) => {
        connection = created
        items.b.click()
        await settle()
        assert.deepEqual(chosen(created), ['b'])
        const { revision } = created.getSnapshot()
        assert.ok(updates <= revision, `${updates} publications of ${revision} states`)
        const before = updates
        items.b.dispatchEvent(new items.b.ownerDocument.defaultView.Event('mousemove'))
        assert.equal(updates, before)
      })
  })

  test(`${name}: a control that is read only can be walked through and reports no value`, async () => {
    const values = []
    await mounted(control, { defaultValue: value(control, 'a'), readOnly: true, onValueChange: next => values.push(next) },
      async ({ items, root, connection, press }) => {
        const target = () => (control.rootHoldsFocus ? root : items[cursor(connection)])
        connection.handleEvent({ type: 'focus', id: 'a' })
        await settle()
        for (const key of ['ArrowDown', 'ArrowRight']) press(target(), key)
        await settle()
        assert.notEqual(cursor(connection), 'a')
        press(target(), ' ')
        press(target(), 'Enter')
        items.c.click()
        assert.deepEqual(values, [])
        assert.deepEqual(chosen(connection), ['a'])
      })
  })

  test(`${name}: an item that cannot be used is passed over and not clicked`, async () => {
    await mounted(control, { disabledItems: ['b'], defaultHighlightedValue: 'a' }, async ({ items, connection }) => {
      assert.equal(items.b.getAttribute('aria-disabled') === 'true' || items.b.disabled === true, true)
      items.b.click()
      assert.deepEqual(chosen(connection), [])
      connection.handleEvent('next')
      assert.equal(cursor(connection), 'c')
    })
  })

  test(`${name}: the focus stays where the application put it, or where a click left it`, async () => {
    let field
    await mounted(control, { onValueChange: () => { field?.focus() } }, async ({ document, root, outside, items, connection, press }) => {
      const target = id => control.rootHoldsFocus ? root : items[id]
      items.a.click()
      await settle()
      assertFocus(document, target('a'), 'a click gives the focus to its item')

      // An editor keeps the focus when the controls beside it prevent the pointer press.
      outside.focus()
      items.b.click()
      await settle()
      assert.equal(cursor(connection), 'b')
      assertFocus(document, outside, 'a click takes no focus from another control')

      field = outside
      target('c').focus()
      items.c.click()
      await settle()
      assertFocus(document, outside, 'a click whose callback moved the focus')
      connection.handleEvent({ type: 'focus', id: 'a' })
      await settle()
      assertFocus(document, target('a'), 'code asks for the focus')
      const before = chosen(connection)
      press(target('a'), ' ')
      await settle()
      assert.notDeepEqual(chosen(connection), before)
      assertFocus(document, outside, 'a key whose callback moved the focus')
    })
  })

  test(`${name}: an item registered in a control inside this one belongs to that control`, async () => {
    await mounted(control, { defaultValue: value(control, null) }, async ({ document, root, items, connection }) => {
      const innerRoot = document.createElement('div'), innerItem = document.createElement(control.rootHoldsFocus ? 'div' : 'button')
      root.append(innerRoot)
      innerRoot.append(innerItem)
      const inner = control.create({ root: innerRoot, items: IDS })
      inner.setItemAttributes(innerItem, control.item('c'))
      try {
        innerItem.click()
        assert.deepEqual(chosen(inner), ['c'])
        assert.deepEqual(chosen(connection), [])
        items.a.click()
        assert.deepEqual(chosen(connection), ['a'])
        assert.deepEqual(chosen(inner), ['c'])
      } finally { inner.destroy() }
    })
  })
}

test('a list with columns or in a popup leaves the items of a list inside it alone', () => {
  const nodes = IDS.map(id => ({ id, parentID: null }))
  const controls = {
    'cascade list': (document, root) => createCascadeList({ root, nodes }),
    'cascade select': (document, root) => createCascadeSelect({ root, trigger: root.appendChild(document.createElement('button')), popup: root, nodes, defaultOpen: true, position: false }),
    select: (document, root) => createSelect({ root, trigger: root.appendChild(document.createElement('button')), popup: root, list: root, items: IDS, defaultOpen: true, position: false }),
  }
  for (const [name, create] of Object.entries(controls)) {
    const window = new Window(), { document } = window
    const [root, innerRoot] = [0, 1].map(() => document.createElement('div'))
    const [item, innerItem] = [0, 1].map(() => document.createElement('div'))
    document.body.append(root)
    const outer = create(document, root), inner = create(document, innerRoot)
    root.append(item); item.append(innerRoot); innerRoot.append(innerItem)
    outer.setItemAttributes(item, 'b'); inner.setItemAttributes(innerItem, 'a')
    const value = ({ state }) => state.value ?? IDS.find(id => state.choice?.selection.has(id)) ?? null
    try {
      innerItem.click()
      assert.deepEqual([value(outer.getSnapshot()), value(inner.getSnapshot())], ['b', 'a'], name)
    } finally { inner.destroy?.(); outer.destroy?.(); window.close() }
  }
})

for (const [name, control] of ROVING) {
  test(`${name}: the focus goes to the item that the owner accepted`, async () => {
    const asked = []
    await mounted(control, { highlightedValue: 'a', onHighlightedValueChange: next => asked.push(next?.value ?? next) },
      async ({ document, outside, items, connection, press }) => {
        items.a.focus()
        press(items.a, 'ArrowRight')
        press(items.a, 'ArrowDown')
        await settle()
        assert.ok(asked.length > 0)
        assertFocus(document,items.a, 'a refused move leaves the focus where it was')
        connection.update({ highlightedValue: 'b' })
        await settle()
        assert.deepEqual(IDS.map(id => items[id].tabIndex), stops(control, 'b'))
        assertFocus(document,items.b, 'a person who is at an item goes along with the owner')
        outside.focus()
        connection.update({ highlightedValue: 'c' })
        await settle()
        assert.deepEqual(IDS.map(id => items[id].tabIndex), stops(control, 'c'))
        assertFocus(document,outside, 'the owner never takes the focus from elsewhere')
      })
  })

  test(`${name}: elements get their own attributes back when the connection ends`, async () => {
    await mounted(control, { defaultHighlightedValue: 'a' }, async ({ document, connection, items }) => {
      const root = document.createElement('div'), own = document.createElement('button'), other = document.createElement('button')
      root.setAttribute('role', 'presentation')
      own.setAttribute('tabindex', '3')
      root.append(own, other)
      const group = control.create({ root, items: IDS, defaultHighlightedValue: 'a' })
      group.setItemAttributes(own, control.item('a'))
      group.setItemAttributes(other, control.item('b'))
      assert.deepEqual([own.tabIndex, other.tabIndex], stops(control, 'a').slice(0, 2))
      group.disconnect()
      assert.equal(root.getAttribute('role'), 'presentation')
      assert.equal(root.hasAttribute('data-scope'), false)
      assert.equal(root.hasAttribute('tabindex'), false)
      assert.equal(own.getAttribute('tabindex'), '3')
      assert.equal(other.hasAttribute('tabindex'), false, 'a button that stays on the page can be reached again')
      assert.equal(group.send('next'), false)
      assert.equal(connection.send('next'), true)
      assert.notEqual(items.b.tabIndex, null)
    })
  })

  test(`${name}: writing the attributes of an item again keeps the tab stops`, async () => {
    await mounted(control, { defaultHighlightedValue: 'b' }, async ({ connection, items }) => {
      for (const id of [...IDS, ...IDS]) connection.setItemAttributes(items[id], control.item(id))
      assert.deepEqual(IDS.map(id => items[id].tabIndex), stops(control, 'b'))
    })
  })
}

test('an accordion opens and closes the header that holds the focus, and code opens a section without the focus', async () => {
  const opened = []
  await mounted(CONTROLS.accordion, { disabledItems: ['c'], onValueChange: next => opened.push(next.value) },
    async ({ document, root, outside, items, connection, press }) => {
      assert.equal(root.hasAttribute('tabindex'), false)
      assert.deepEqual(IDS.map(id => items[id].tabIndex), [0, 0, -1])
      items.b.focus()
      assert.equal(press(items.b, 'Enter'), true)
      assert.equal(press(items.b, 'ArrowUp'), true)
      await settle()
      assertFocus(document,items.a, 'the arrows start at the header that Tab reached')
      assert.equal(press(items.a, ' '), true)
      assert.deepEqual(opened, [['b'], ['a']])
      outside.focus()
      assert.equal(connection.handleEvent({ type: 'set-open', id: 'b', open: true }), true)
      assert.equal(connection.handleEvent({ type: 'set-open', id: 'b', open: true }), true, 'an open section stays open')
      assert.deepEqual(chosen(connection), ['b'])
      assertFocus(document,outside)
      assert.equal(connection.handleEvent({ type: 'set-open', id: 'c', open: true }), false)
    })
})

test('an accordion keeps its last open section only for the person who presses it', async () => {
  for (const expansion of ['single', 'multiple']) {
    const opened = []
    await mounted(CONTROLS.accordion, { expansion, collapsible: false, value: ['a'], onValueChange: next => opened.push(next.value) },
      async ({ items, connection }) => {
        items.a.click()
        assert.deepEqual(opened, [])
        assert.equal(connection.update({ value: [] }).ok, true)
        assert.deepEqual(chosen(connection), [])
      })
  }
})

test('a group of one choice is entered again at its choice after the focus left it', async () => {
  for (const name of ['radio group', 'manual tabs']) {
    const control = CONTROLS[name]
    await mounted(control, { defaultValue: 'a', readOnly: name === 'radio group' }, async ({ window, items, outside, connection, press }) => {
      items.a.focus()
      press(items.a, name === 'radio group' ? 'ArrowDown' : 'ArrowRight')
      await settle()
      assert.equal(cursor(connection), 'b')
      items.b.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: items.c }))
      assert.equal(cursor(connection), 'b', `${name}: still inside`)
      items.b.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
      assert.equal(cursor(connection), 'a', name)
      assert.deepEqual([items.a.tabIndex, items.b.tabIndex], [0, -1])
    })
  }
})

test('the focus alone checks no radio, and automatic tabs follow it', async () => {
  await mounted(CONTROLS['radio group'], {}, async ({ items, connection, press }) => {
    items.b.focus()
    assert.equal(cursor(connection), 'b')
    assert.deepEqual(chosen(connection), [])
    assert.equal(press(items.b, 'ArrowDown'), true)
    assert.deepEqual(chosen(connection), ['c'])
    assert.equal(press(items.c, 'ArrowDown'), true)
    assert.deepEqual(chosen(connection), ['a'], 'a radio group goes round')
  })
  await mounted({ create: options => createTabs({ ...options, policies: { activation: 'automatic' } }), item: id => ({ id }) }, {}, async ({ items, connection }) => {
    items.b.focus()
    assert.deepEqual(chosen(connection), ['b'])
  })
})

test('a checkbox group knows Space and nothing that a listbox does with its choice', async () => {
  await mounted(CONTROLS['checkbox group'], { defaultValue: ['a', 'b'] }, async ({ items, connection, press }) => {
    items.a.focus()
    assert.equal(press(items.a, 'Escape'), false)
    assert.equal(press(items.a, 'Enter'), false)
    assert.deepEqual(chosen(connection), ['a', 'b'])
    assert.equal(press(items.a, ' '), true)
    assert.deepEqual(chosen(connection), ['b'])
  })
})

test('a toolbar clicks the tool that a key runs, and leaves the focus to what the tool opened', async () => {
  const trace = []
  let opened
  await mounted({ create: createToolbar, item: id => id }, {
    onHighlightedValueChange: id => trace.push(`highlight ${id}`), onInvoke: (id) => { trace.push(`invoke ${id}`); opened?.focus() },
  }, async ({ document, root, outside, items, connection, press }) => {
    const link = document.createElement('a')
    link.setAttribute('href', '#target')
    items.b.replaceWith(link)
    connection.setItemAttributes(link, 'b')
    link.addEventListener('click', (event) => { event.preventDefault(); trace.push('follow b') })
    items.a.addEventListener('click', () => trace.push('click a'))
    items.a.focus()
    assert.equal(press(items.a, 'Enter'), true)
    assert.deepEqual(trace.splice(0), ['highlight a', 'click a', 'invoke a'])
    press(items.a, 'ArrowRight')
    await settle()
    assertFocus(document, link)
    assert.equal(press(link, ' '), true)
    assert.deepEqual(trace.splice(0), ['highlight b', 'follow b'], 'a tool that prevents its click has handled it')

    opened = outside
    for (const run of [() => { items.c.focus(); items.c.click() }, () => { items.c.focus(); press(items.c, 'Enter') }]) {
      run()
      await settle()
      assertFocus(document, outside, 'the tool gave the focus away')
    }
    trace.length = 0
    const beside = document.createElement('button')
    root.append(beside)
    for (const key of ['Enter', ' ', 'ArrowLeft']) assert.equal(press(beside, key), false, `${key} beside the tools`)
    assert.deepEqual(trace, [])
  })
})

test('a toolbar leaves a field its keys, and a disabled tool alone', async () => {
  const invoked = []
  await mounted({ create: createToolbar, item: id => id }, { disabledItems: ['b'], defaultHighlightedValue: 'b', onInvoke: id => invoked.push(id) },
    async ({ document, items, connection, press }) => {
      assert.deepEqual(IDS.map(id => items[id].tabIndex), [0, -1, -1], 'Tab enters at the first tool that can be used')
      assert.equal(items.b.getAttribute('aria-disabled'), 'true')
      items.b.focus()
      assert.equal(press(items.b, 'Enter'), true)
      items.b.click()
      assert.equal(connection.handleEvent('invoke'), false)
      assert.deepEqual(invoked, [])

      const kinds = { text: ['input', 'text'], area: ['textarea'], choice: ['select'], check: ['input', 'checkbox'], button: ['input', 'button'] }
      for (const [kind, [tag, type]] of Object.entries(kinds)) {
        const field = document.createElement(tag)
        if (type !== undefined) field.setAttribute('type', type)
        items.a.replaceWith(field)
        items.a = field
        connection.setItemAttributes(field, 'a')
        field.focus()
        const used = kind === 'check' || kind === 'button'
        assert.equal(press(field, 'ArrowRight'), used, `${kind} ArrowRight`)
        assert.equal(cursor(connection), used ? 'c' : 'a', kind)
        await settle()
      }
    })
})

test('Escape clears a listbox only when that takes something back', async () => {
  const cleared = []
  await mounted(CONTROLS.listbox, { defaultValue: ['a'], onValueChange: next => cleared.push(next.value) }, async ({ root, press }) => {
    root.focus()
    assert.equal(press(root, 'Escape'), true)
    assert.equal(press(root, 'Escape'), false, 'the layer around the list may close')
    assert.deepEqual(cleared, [[]])
  })
  for (const options of [{ clearOnEscape: false }, { readOnly: true }, { disabled: true }, { selectionMode: 'multiple', disabledItems: ['a'] }]) {
    await mounted(CONTROLS.listbox, { defaultValue: ['a'], ...options }, async ({ root, connection, press }) => {
      assert.equal(press(root, 'Escape'), false, JSON.stringify(options))
      assert.deepEqual(chosen(connection), ['a'])
    })
  }
})
