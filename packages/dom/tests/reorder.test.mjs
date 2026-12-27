import assert from 'node:assert/strict'
import test from 'node:test'
import { createReorder } from '../.verification-dist/reorder.js'

test('DOM sequence reorder maps keyboard and pointer placement onto stable identities', () => {
  const root = new FakeElement()
  const elements = ['a', 'b', 'c'].map((id, index) => new FakeElement(index * 40))
  const changes = []
  const reorder = createReorder({
    root,
    ids: ['a', 'b', 'c'],
    onOrderChange: (ids) => changes.push([...ids]),
  })
  elements.forEach((element, index) => reorder.setItemAttributes(element, ['a', 'b', 'c'][index]))

  root.emit('keydown', keyboard(elements[1], 'ArrowUp'))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'a', 'c'])
  assert.equal(elements[1].attributes.get('aria-posinset'), '1')

  root.emit('pointerdown', pointer(elements[1], 1, 5))
  root.emit('pointermove', pointer(elements[2], 1, 115))
  root.emit('pointerup', pointer(elements[2], 1, 115))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['a', 'c', 'b'])
  assert.deepEqual(changes, [['b', 'a', 'c'], ['a', 'c', 'b']])
  reorder.disconnect()
})

test('DOM horizontal sequence reorder reads right-to-left placement and arrows', () => {
  const root = new FakeElement()
  const ids = ['a', 'b', 'c'], elements = ids.map((_, index) => {
    const element = new FakeElement()
    element.getBoundingClientRect = () => ({ left: 200 - index * 100, right: 300 - index * 100, top: 0, bottom: 20, width: 100, height: 20 })
    return element
  })
  const reorder = createReorder({ root, ids, orientation: 'horizontal', direction: 'rtl' })
  elements.forEach((element, index) => reorder.setItemAttributes(element, ids[index]))
  root.emit('keydown', keyboard(elements[1], 'ArrowLeft'))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['a', 'c', 'b'])
  root.emit('keydown', keyboard(elements[1], 'ArrowRight'))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['a', 'b', 'c'])
  // Dropping on the left half of the leftmost item places the source after it.
  const at = (target, clientX) => ({ target, pointerId: 1, clientX, clientY: 10, button: 0, preventDefault() {} })
  root.emit('pointerdown', at(elements[0], 250))
  root.emit('pointermove', at(elements[2], 10))
  root.emit('pointerup', at(elements[2], 10))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'c', 'a'])
  reorder.disconnect()
  assert.throws(() => createReorder({ root, ids, direction: 'up' }))
})

test('DOM sequence reorder with host semantics projects no ARIA and keeps focus on the handle', async () => {
  const root = new FakeElement()
  const ids = ['a', 'b'], items = ids.map((_, index) => new FakeElement(index * 40))
  const handles = items.map((item) => {
    const handle = new FakeElement()
    handle.parentElement = item
    handle.setAttribute('data-sectile-reorder-handle', '')
    item.querySelector = (selector) => selector === '[data-sectile-reorder-handle]' ? handle : null
    return handle
  })
  const reorder = createReorder({ root, ids, semantics: 'none', handleOnly: true, label: 'Tabs' })
  items.forEach((item, index) => reorder.setItemAttributes(item, ids[index]))
  assert.equal(root.attributes.has('aria-roledescription'), false)
  assert.equal(root.attributes.has('aria-label'), false)
  for (const item of items) {
    assert.equal(item.tabIndex, -1)
    for (const name of ['aria-keyshortcuts', 'aria-posinset', 'aria-setsize']) assert.equal(item.attributes.has(name), false)
  }
  root.emit('keydown', keyboard(handles[0], 'ArrowDown'))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'a'])
  await Promise.resolve()
  assert.equal(handles[0].focused, true)
  assert.equal(items[0].focused, false)
  reorder.disconnect()
  assert.throws(() => createReorder({ root: new FakeElement(), ids, semantics: 'grid' }))
})

test('DOM sequence reorder leaves a press to the platform until it travels the activation distance', () => {
  const root = new FakeElement()
  const ids = ['a', 'b', 'c'], elements = ids.map((_, index) => {
    const element = new FakeElement()
    element.getBoundingClientRect = () => ({ left: index * 100, right: index * 100 + 100, top: 0, bottom: 20, width: 100, height: 20 })
    return element
  })
  const changes = []
  const reorder = createReorder({ root, ids, orientation: 'horizontal', activationDistance: 5, onInteractionChange: change => changes.push(change.type) })
  elements.forEach((element, index) => reorder.setItemAttributes(element, ids[index]))
  const at = (target, clientX, clientY = 10, buttons = 1) => {
    const event = { target, pointerId: 1, clientX, clientY, button: 0, buttons, defaultPrevented: false, prevented: false, preventDefault() { this.prevented = true } }
    return event
  }
  // A still press stays a native click: nothing is prevented, captured, focused or published.
  const press = at(elements[0], 50)
  root.emit('pointerdown', press)
  root.emit('pointermove', at(elements[0], 53))
  root.emit('pointerup', at(elements[0], 53))
  assert.equal(press.prevented, false)
  assert.equal(elements[0].focused, false)
  assert.deepEqual(changes, [])
  // Travel across the axis first releases the press to scrolling.
  root.emit('pointerdown', at(elements[0], 50))
  root.emit('pointermove', at(elements[0], 52, 20))
  root.emit('pointermove', at(elements[1], 150, 20))
  assert.deepEqual(changes, [])
  // A move without the primary button ends a press whose release never reached the root.
  root.emit('pointerdown', at(elements[0], 50))
  root.emit('pointermove', at(elements[1], 150, 10, 0))
  assert.deepEqual(changes, [])
  // Travel along the axis starts the drag from the press point.
  root.emit('pointerdown', at(elements[0], 50))
  const travel = at(elements[0], 56)
  root.emit('pointermove', travel)
  assert.equal(travel.prevented, true)
  assert.equal(changes[0], 'start')
  assert.equal(reorder.getInteractionSnapshot().sourceID, 'a')
  root.emit('pointermove', at(elements[2], 280))
  root.emit('pointerup', at(elements[2], 280))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'c', 'a'])
  reorder.disconnect()
  for (const activationDistance of [-1, Number.NaN, '5']) assert.throws(() => createReorder({ root: new FakeElement(), ids, activationDistance }))
})

test('DOM reorder leaves a press across the axis to scrolling only for a pointer that the browser pans with', () => {
  for (const orientation of ['vertical', 'horizontal']) for (const [pointerType, starts] of [['mouse', true], ['touch', false], ['pen', false], [undefined, false]]) {
    const root = new FakeElement(), ids = ['a', 'b'], changes = []
    const reorder = createReorder({ root, ids, orientation, activationDistance: 5, onInteractionChange: change => changes.push(change.type) })
    const elements = ids.map((id, index) => { const element = new FakeElement(index * 40); reorder.setItemAttributes(element, id); return element })
    const at = (across, along) => {
      const [clientX, clientY] = orientation === 'vertical' ? [across, along] : [along, across]
      return { target: elements[0], pointerId: 1, pointerType, clientX, clientY, button: 0, buttons: 1, preventDefault() {} }
    }
    const name = `${orientation} ${pointerType}`
    root.emit('pointerdown', at(10, 10))
    root.emit('pointermove', at(18, 13))
    assert.deepEqual(changes, [], `${name}: nothing starts across the axis`)
    root.emit('pointermove', at(18, 15))
    assert.equal(changes[0], starts ? 'start' : undefined, name)
    reorder.disconnect()
  }
})

test('a fixed item starts no move in any layout while its focus, selection and neighbors keep working', () => {
  const nodes = [{ id: 'root', parentID: null }, ...['a', 'b', 'c'].map(id => ({ id, parentID: 'root' }))]
  for (const layout of ['sequence', 'tree', 'columns']) {
    const root = new FakeElement(), changes = [], proposals = [], toggles = []
    let selected = []
    const reorder = createReorder({ root, keyboardMode: 'preview', controlled: true,
      ...(layout === 'sequence' ? { ids: ['a', 'b', 'c'] } : { nodes, layout }),
      getSourceIDs: () => selected, onSelectionToggle: id => toggles.push(id),
      onOrderChange: order => proposals.push(order), onInteractionChange: change => changes.push(change.type) })
    try {
      const elements = Object.fromEntries(['a', 'b', 'c'].map((id, index) => {
        const element = new FakeElement(index * 40); element.parentElement = root
        if (id === 'a') element.setAttribute('data-sectile-reorder-fixed', '')
        reorder.setItemAttributes(element, id)
        return [id, element]
      }))
      assert.equal(elements.a.getAttribute('aria-keyshortcuts'), null, `${layout}: no move shortcut is announced`)
      assert.equal(elements.a.getAttribute('aria-disabled'), null)
      assert.notEqual(elements.b.getAttribute('aria-keyshortcuts'), null)
      const press = { ...pointer(elements.a, 1, 5), prevented: false, preventDefault() { this.prevented = true } }
      root.emit('pointerdown', press)
      root.emit('pointermove', pointer(elements.c, 1, 90))
      root.emit('pointerup', pointer(elements.c, 1, 90))
      assert.equal(press.prevented, false, `${layout}: the press keeps its native focus and click`)
      const lift = { ...keyboard(elements.a, ' '), altKey: false, prevented: false, preventDefault() { this.prevented = true } }
      root.emit('keydown', lift)
      assert.equal(lift.prevented, false)
      root.emit('keydown', keyboard(elements.a, 'ArrowDown'))
      assert.deepEqual([changes, proposals], [[], []], `${layout}: no move starts`)
      root.emit('pointerdown', { ...pointer(elements.a, 2, 5), ctrlKey: true })
      root.emit('keydown', { ...keyboard(elements.a, ' '), altKey: false, shiftKey: true })
      assert.deepEqual(toggles, ['a', 'a'], `${layout}: selection stays available`)
      // A fixed item in the selection stays behind, and another item may pass it.
      selected = ['a', 'b', 'c']
      root.emit('keydown', { ...keyboard(elements.c, ' '), altKey: false })
      assert.deepEqual(reorder.getInteractionSnapshot().sourceIDs, ['b', 'c'], layout)
      root.emit('keydown', { ...keyboard(elements.c, 'Home'), altKey: false })
      root.emit('keydown', { ...keyboard(elements.c, 'Enter'), altKey: false })
      assert.deepEqual(proposals[0].map(value => value.id ?? value).filter(id => id !== 'root'), ['b', 'c', 'a'], layout)
      // The marker is read when a move starts.
      selected = []
      elements.a.removeAttribute('data-sectile-reorder-fixed')
      root.emit('keydown', { ...keyboard(elements.a, ' '), altKey: false })
      assert.equal(reorder.getInteractionSnapshot().sourceID, 'a', layout)
      elements.a.setAttribute('data-sectile-reorder-fixed', '')
      root.emit('keydown', { ...keyboard(elements.a, 'End'), altKey: false })
      root.emit('keydown', { ...keyboard(elements.a, 'Enter'), altKey: false })
      assert.equal(proposals.length, 2, `${layout}: a lifted item is dropped`)
    } finally { reorder.disconnect() }
  }
})

test('DOM sequence reorder chooses the drop place by the pointer line when items wrap', () => {
  const root = new FakeElement()
  const ids = ['a', 'b', 'c', 'd']
  // Three items on the first line, one on the second.
  const places = [[0, 0], [100, 0], [200, 0], [0, 30]]
  const elements = ids.map((_, index) => {
    const element = new FakeElement()
    const [left, top] = places[index]
    element.getBoundingClientRect = () => ({ left, right: left + 100, top, bottom: top + 20, width: 100, height: 20 })
    return element
  })
  const reorder = createReorder({ root, ids, orientation: 'horizontal' })
  elements.forEach((element, index) => reorder.setItemAttributes(element, ids[index]))
  const at = (target, clientX, clientY) => ({ target, pointerId: 1, clientX, clientY, button: 0, buttons: 1, defaultPrevented: false, preventDefault() {} })
  // A captured pointer reports the root, so the place comes from the pointer position alone.
  // The right half of the lone item on the second line is after it, though the first item is as near along the axis.
  root.emit('pointerdown', at(elements[0], 50, 10))
  root.emit('pointermove', at(root, 75, 40))
  root.emit('pointerup', at(root, 75, 40))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'c', 'd', 'a'])
  // A pointer on the first line places among the first line's items, after b when it is right of b's middle.
  root.emit('pointerdown', at(elements[3], 50, 40))
  root.emit('pointermove', at(root, 175, 10))
  root.emit('pointerup', at(root, 175, 10))
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'd', 'c', 'a'])
  reorder.disconnect()
})

test('DOM tree reorder supports sibling movement, indent, and outdent', () => {
  const root = new FakeElement()
  const a = new FakeElement(0)
  const b = new FakeElement(40)
  const c = new FakeElement(80)
  const reorder = createReorder({
    root,
    nodes: [
      { id: 'a', parentID: null },
      { id: 'b', parentID: null },
      { id: 'c', parentID: null },
    ],
  })
  reorder.setItemAttributes(a, 'a')
  reorder.setItemAttributes(b, 'b')
  reorder.setItemAttributes(c, 'c')

  root.emit('keydown', keyboard(c, 'ArrowUp'))
  assert.deepEqual(reorder.getSnapshot().state.nodes.map((node) => node.id), ['a', 'c', 'b'])
  root.emit('keydown', keyboard(c, 'ArrowRight'))
  assert.equal(reorder.getSnapshot().state.nodes.find((node) => node.id === 'c').parentID, 'a')
  root.emit('keydown', keyboard(c, 'ArrowLeft'))
  assert.equal(reorder.getSnapshot().state.nodes.find((node) => node.id === 'c').parentID, null)
})

test('DOM tree reorder keeps one roving Tab stop and navigates with unmodified keys', () => {
  for (const readOnly of [false, true]) {
    const root = new FakeElement()
    const nodes = [{ id: 'a', parentID: null }, { id: 'a1', parentID: 'a' }, { id: 'a2', parentID: 'a' }, { id: 'b', parentID: null }]
    const elements = Object.fromEntries(nodes.map(({ id }, index) => [id, new FakeElement(index * 40)]))
    const reorder = createReorder({ root, nodes, readOnly })
    const stops = () => Object.entries(elements).filter(([, element]) => element.tabIndex === 0).map(([id]) => id)
    const press = (from, key) => {
      const event = { target: elements[from], key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, prevented: false, preventDefault() { this.prevented = true } }
      root.emit('keydown', event); return event
    }
    try {
      // Registration order does not choose the initial stop; tree order does.
      for (const id of ['b', 'a2', 'a1', 'a']) reorder.setItemAttributes(elements[id], id)
      assert.deepEqual(stops(), ['a']); assert.equal(reorder.getTabStop(), 'a')
      assert.equal(press('a', 'ArrowDown').prevented, true)
      assert.equal(elements.a1.focused, true); assert.deepEqual(stops(), ['a1'])
      assert.equal(press('a1', 'ArrowRight').prevented, true, 'a leaf consumes Right without moving')
      assert.deepEqual(stops(), ['a1'])
      press('a1', 'ArrowLeft'); assert.deepEqual(stops(), ['a'])
      press('a', 'ArrowRight'); assert.deepEqual(stops(), ['a1'])
      press('a1', 'End'); assert.deepEqual(stops(), ['b'])
      press('b', 'ArrowUp'); assert.deepEqual(stops(), ['a2'])
      press('a2', 'Home'); assert.deepEqual(stops(), ['a'])
      assert.equal(press('a', 'ArrowUp').prevented, true, 'the first item consumes Up at the boundary')
      assert.equal(press('a', 'Tab').prevented, false)
      root.emit('focusin', { target: elements.b }); assert.deepEqual(stops(), ['b'])
      // Alt moves remain move commands, and the moved item keeps the stop.
      root.emit('keydown', { ...keyboard(elements.b, 'ArrowUp'), shiftKey: false })
      assert.deepEqual(reorder.getSnapshot().state.nodes.filter(node => node.parentID === null).map(node => node.id), readOnly ? ['a', 'b'] : ['b', 'a'])
      assert.deepEqual(stops(), ['b'])
      reorder.removeItem(elements.b)
      assert.equal(reorder.getTabStop(), 'a'); assert.equal(elements.a.tabIndex, 0)
    } finally { reorder.disconnect() }
    assert.equal(root.listeners.get('focusin')?.size ?? 0, 0)
    assert.equal(reorder.getTabStop(), null)
  }
})

test('selected sequence items share one pointer proposal and one commit', () => {
  const root = new FakeElement()
  const ids = ['a', 'b', 'c', 'd', 'e']
  const elements = ids.map((_id, index) => new FakeElement(index * 40))
  const changes = []
  let selected = ['d', 'b']
  const reorder = createReorder({ root, ids, getSourceIDs: () => selected, onOrderChange: order => changes.push(order) })
  try {
    elements.forEach((element, index) => reorder.setItemAttributes(element, ids[index]))
    root.emit('pointerdown', pointer(elements[1], 1, 45))
    selected = ['b']
    root.emit('pointermove', pointer(elements[0], 1, 5))
    assert.deepEqual(reorder.getInteractionSnapshot().sourceIDs, ['b', 'd'])
    assert.deepEqual(reorder.getSnapshot().state.ids, ids)
    assert.deepEqual(reorder.getPreviewState().value.ids, ['b', 'd', 'a', 'c', 'e'])
    root.emit('pointerup', pointer(elements[0], 1, 5))
    assert.deepEqual(changes, [['b', 'd', 'a', 'c', 'e']])
  } finally { reorder.disconnect() }
})

test('reorder selection gestures request toggles instead of starting a move', () => {
  const root = new FakeElement()
  const ids = ['a', 'b']
  const elements = ids.map((_id, index) => new FakeElement(index * 40))
  const handle = new FakeElement()
  handle.parentElement = elements[1]
  handle.setAttribute('data-sectile-reorder-handle', '')
  const toggles = [], changes = []
  const reorder = createReorder({ root, ids, onSelectionToggle: id => toggles.push(id), onInteractionChange: change => changes.push(change.type) })
  try {
    elements.forEach((element, index) => reorder.setItemAttributes(element, ids[index]))
    const press = { ...pointer(elements[0], 1, 5), ctrlKey: true, prevented: false, preventDefault() { this.prevented = true } }
    root.emit('pointerdown', press)
    assert.equal(press.prevented, true)
    assert.equal(elements[0].focused, true)
    root.emit('pointerdown', { ...pointer(elements[1], 2, 45), metaKey: true })
    assert.deepEqual(toggles, ['a', 'b'])
    assert.deepEqual(changes, [])
    // A modified press on a handle keeps its usual meaning.
    root.emit('pointerdown', { ...pointer(handle, 3, 45), ctrlKey: true })
    assert.deepEqual(toggles, ['a', 'b'])
    assert.equal(changes[0], 'start')
    root.emit('pointercancel', pointer(handle, 3, 45))
    // A label or scripted checkbox in the item toggles on its own click, so the press leaves it alone.
    const label = new FakeElement()
    label.parentElement = elements[0]
    label.closest = () => label
    root.emit('pointerdown', { ...pointer(label, 4, 5), ctrlKey: true })
    root.emit('pointercancel', pointer(label, 4, 5))
    assert.deepEqual(toggles, ['a', 'b'])
    // Shift+Space toggles only from the focused item itself.
    root.emit('keydown', { ...keyboard(elements[0], ' '), altKey: false, shiftKey: true })
    root.emit('keydown', { ...keyboard(handle, ' '), altKey: false, shiftKey: true })
    assert.deepEqual(toggles, ['a', 'b', 'a'])
  } finally { reorder.disconnect() }
})

test('tree keyboard preview moves an ancestor once while keeping the lifted descendant primary', () => {
  const root = new FakeElement()
  const nodes = [{ id: 'a', parentID: null }, { id: 'child', parentID: 'a' }, { id: 'b', parentID: null }, { id: 'c', parentID: null }]
  const elements = nodes.map((_node, index) => new FakeElement(index * 40))
  const changes = []
  const reorder = createReorder({ root, nodes, keyboardMode: 'preview', getSourceIDs: () => ['child', 'a', 'c'],
    onOrderChange: order => changes.push(order.filter(node => node.parentID === null).map(node => node.id)) })
  const key = value => root.emit('keydown', { ...keyboard(elements[1], value), altKey: false })
  try {
    elements.forEach((element, index) => reorder.setItemAttributes(element, nodes[index].id))
    key(' '); key('End')
    assert.equal(reorder.getInteractionSnapshot().sourceID, 'child')
    assert.deepEqual(reorder.getInteractionSnapshot().sourceIDs, ['a', 'c'])
    assert.deepEqual(reorder.getPreviewState().value.nodes.filter(node => node.parentID === null).map(node => node.id), ['b', 'a', 'c'])
    assert.deepEqual(changes, [])
    key('Enter')
    assert.deepEqual(changes, [['b', 'a', 'c']])
    assert.equal(reorder.getSnapshot().state.nodes.find(node => node.id === 'child').parentID, 'a')
  } finally { reorder.disconnect() }
})

test('DOM reorder releases removed items, active captures and queued focus across replacement churn', async () => {
  for (const tree of [false, true]) {
    const root = new FakeElement()
    const options = tree
      ? { nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }] }
      : { ids: ['a', 'b'] }
    const reorder = createReorder({ root, ...options })
    const b = new FakeElement(40)
    reorder.setItemAttributes(b, 'b')
    for (let cycle = 0; cycle < 20; cycle += 1) {
      const old = new FakeElement()
      const replacement = new FakeElement()
      reorder.setItemAttributes(old, 'a')
      root.emit('keydown', keyboard(old, 'End'))
      root.emit('pointerdown', pointer(old, cycle, 0))
      assert.equal(root.capture, cycle)
      assert.equal(old.focused, true)
      old.focused = false // Distinguish accepted pointer focus from stale queued restoration below.
      reorder.setItemAttributes(replacement, 'a')
      assert.equal(root.capture, null)
      reorder.removeItem(old)
      let writes = 0
      old.setAttribute = () => { writes += 1 }
      if (tree) reorder.syncOrder(options.nodes)
      else reorder.syncOrder(options.ids)
      await Promise.resolve()
      assert.equal(old.focused, false)
      assert.equal(replacement.focused, false, 'stale queued focus stays with its original host')
      assert.equal(writes, 0)
      root.emit('pointerdown', pointer(replacement, cycle, 0))
      reorder.removeItem(replacement)
      reorder.removeItem(replacement)
      assert.equal(root.capture, null)
    }
    root.emit('pointerdown', pointer(b, 100, 40))
    root.capture = null // The platform can release capture before owner cleanup.
    reorder.disconnect()
    reorder.disconnect()
    assert.equal(root.capture, null)
    assert.equal([...root.listeners.values()].reduce((sum, listeners) => sum + listeners.size, 0), 0)
  }
})

test('DOM controlled Reorder proposes from committed order until explicit synchronization', () => {
  for (const tree of [false, true]) {
    const root = new FakeElement()
    const initial = tree
      ? [{ id: 'root', parentID: null }, { id: 'a', parentID: 'root' }, { id: 'b', parentID: 'root' }]
      : ['a', 'b']
    const changes = []
    const reorder = createReorder({ root, controlled: true,
      ...(tree ? { nodes: initial } : { ids: initial }), onOrderChange: (order) => changes.push(order),
    })
    const a = new FakeElement()
    reorder.setItemAttributes(a, 'a')
    const read = () => tree ? reorder.getSnapshot().state.nodes : reorder.getSnapshot().state.ids
    let writes = 0
    const write = a.setAttribute.bind(a)
    a.setAttribute = (name, value) => { writes += 1; write(name, value) }
    root.emit('keydown', keyboard(a, 'End'))
    assert.equal(writes, 0, 'uncommitted proposals retain the current DOM projection')
    assert.deepEqual(read(), initial)
    assert.equal(a.attributes.get('aria-posinset'), '1')
    assert.equal(changes.length, 1)
    assert.deepEqual(changes[0].map((item) => tree ? item.id : item), tree ? ['root', 'b', 'a'] : ['b', 'a'])
    root.emit('keydown', keyboard(a, 'End'))
    assert.deepEqual(changes[1], changes[0], 'a rejected proposal does not become the next event base')
    const accepted = reorder.syncOrder(changes[0])
    assert.equal(accepted.ok, true)
    assert.equal(a.attributes.get('aria-posinset'), '2')
    const committed = read()
    const invalid = tree ? reorder.syncOrder([{ id: 'a', parentID: 'missing' }]) : reorder.syncOrder(['a', 'a'])
    assert.equal(invalid.ok, false)
    assert.equal(read(), committed)
    root.emit('keydown', keyboard(a, 'Home'))
    assert.deepEqual(read(), committed)
    reorder.disconnect()
  }
})

test('DOM controlled tree reorder proposes a complete batch and only projects accepted membership', () => {
  const root = new FakeElement(), changes = []
  const nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'left' }]
  const reorder = createReorder({ root, nodes, controlled: true, onOrderChange: value => changes.push(value) })
  const a = new FakeElement(), b = new FakeElement(); reorder.setItemAttributes(a, 'a'); reorder.setItemAttributes(b, 'b')
  try {
    const initial = reorder.getSnapshot().state
    const event = { type: 'move-nodes', ids: ['b','a'], parentID: 'right' }
    assert.equal(reorder.handleEvent(event), true); assert.equal(changes.length, 1)
    assert.equal(reorder.getSnapshot().state, initial)
    assert.deepEqual(changes[0].filter(node => node.parentID === 'right').map(node => node.id), ['b','a'])
    assert.equal(a.attributes.get('aria-posinset'), '1')
    assert.equal(reorder.handleEvent(event), true); assert.deepEqual(changes[1], changes[0])
    assert.equal(reorder.syncOrder(changes[0]).ok, true)
    assert.equal(a.attributes.get('aria-posinset'), '2'); assert.equal(b.attributes.get('aria-posinset'), '1')
    const committed = reorder.getSnapshot().state
    assert.equal(reorder.handleEvent({ type: 'move-nodes', ids: ['a','missing'], parentID: 'left' }), false)
    assert.equal(reorder.getSnapshot().state, committed); assert.equal(changes.length, 2)
  } finally { reorder.disconnect() }
})

test('DOM Reorder registration and complete projections scale with mounted output at 1k and 4k items', () => {
  for (const size of [1_000, 4_000]) for (const tree of [false, true]) {
    const root = new FakeElement()
    const ids = Array.from({ length: size }, (_, index) => `item-${index}`)
    const nodes = ids.map((id, index) => ({ id, parentID: index % 100 === 0 ? null : ids[index - index % 100] }))
    const reorder = createReorder({ root, ...(tree ? { nodes } : { ids }) })
    let positionWrites = 0
    const elements = ids.map(() => {
      const element = new FakeElement()
      const write = element.setAttribute.bind(element)
      element.setAttribute = (name, value) => { if (name === 'aria-posinset') positionWrites += 1; write(name, value) }
      return element
    })
    const originals = Object.fromEntries(['indexOf', 'find', 'filter'].map((name) => [name, Array.prototype[name]]))
    let rawScans = 0
    try {
      for (const name of Object.keys(originals)) Array.prototype[name] = function (...args) {
        const state = reorder.getSnapshot().state
        if (this === (tree ? state.nodes : state.ids)) rawScans += this.length
        return originals[name].apply(this, args)
      }
      elements.forEach((element, index) => reorder.setItemAttributes(element, ids[index]))
      assert.equal(positionWrites, size, 'registration projects each mounted item exactly once')
      positionWrites = 0
      const sync = list => (tree ? reorder.syncOrder(list(nodes)) : reorder.syncOrder(list(ids)))
      const before = reorder.getSnapshot()
      assert.equal(sync(list => [...list]).value, before); assert.equal(reorder.getSnapshot(), before)
      assert.equal(positionWrites, 0, 'the order that is there already writes nothing')
      assert.equal(sync(list => [...list.slice(0, -2), list.at(-1), list.at(-2)]).ok, true)
      assert.equal(positionWrites, size, 'one replacement projects mounted output once')
      assert.equal(rawScans, 0, 'canonical item projection borrows indexed owners')
      assert.equal(elements[99].attributes.get('aria-posinset'), tree ? '99' : '100')
      if (tree) {
        assert.equal(elements[99].attributes.get('aria-level'), '2')
        assert.equal(elements[99].attributes.get('aria-setsize'), '99')
      }
    } finally {
      for (const name of Object.keys(originals)) Array.prototype[name] = originals[name]
      reorder.disconnect()
    }
  }
})

test('DOM Reorder routes nested items and preserves handle and native input ownership', () => {
  const root = new FakeElement()
  const a = new FakeElement()
  const b = new FakeElement(); b.parentElement = a
  const c = new FakeElement(); c.parentElement = a
  const leaf = new FakeElement(); leaf.parentElement = b
  const tree = createReorder({ root, nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: 'a' }, { id: 'c', parentID: 'a' }] })
  tree.setItemAttributes(a, 'a'); tree.setItemAttributes(b, 'b'); tree.setItemAttributes(c, 'c')
  root.emit('keydown', keyboard(leaf, 'End'))
  assert.deepEqual(tree.getSnapshot().state.nodes.map(node => node.id), ['a', 'c', 'b'])
  tree.disconnect()

  const handle = new FakeElement(); handle.parentElement = a
  handle.setAttribute('data-sectile-reorder-handle', ''); handle.interactive = true
  const input = new FakeElement(); input.parentElement = a; input.interactive = true
  const reorder = createReorder({ root, ids: ['a', 'b'], handleOnly: true, label: 'Ordre', roleDescription: 'triable' })
  reorder.setItemAttributes(a, 'a'); reorder.setItemAttributes(b, 'b')
  assert.equal(root.attributes.get('aria-label'), 'Ordre')
  assert.equal(root.attributes.get('aria-roledescription'), 'triable')
  root.emit('pointerdown', pointer(a, 1, 0))
  root.emit('pointerdown', pointer(input, 1, 0))
  root.emit('keydown', keyboard(input, 'End'))
  assert.equal(root.capture, null)
  assert.deepEqual(reorder.getSnapshot().state.ids, ['a', 'b'])
  root.emit('pointerdown', pointer(handle, 7, 0))
  assert.equal(root.capture, 7)
  assert.equal(handle.focused, true)
  root.emit('pointerdown', pointer(handle, 8, 0))
  root.emit('pointercancel', pointer(handle, 8, 0))
  assert.equal(root.capture, 7)
  // A touch is captured by what it pressed, which loses it to the root. That ends nothing.
  root.emit('lostpointercapture', pointer(handle, 7, 0))
  assert.equal(root.capture, 7)
  assert.equal(reorder.getInteractionSnapshot().sourceID, 'a')
  root.capture = null
  root.emit('lostpointercapture', pointer(root, 7, 0))
  root.emit('pointerdown', pointer(handle, 8, 0))
  assert.equal(root.capture, 8)
  root.emit('pointercancel', pointer(handle, 8, 0))
  handle.setAttribute('disabled', '')
  root.emit('pointerdown', pointer(handle, 9, 0))
  assert.equal(root.capture, null)
  reorder.disconnect()
  const disabled = createReorder({ root, ids: ['a'], disabled: true })
  disabled.setItemAttributes(a, 'a')
  root.emit('pointerdown', pointer(a, 10, 0))
  assert.equal(root.capture, null)
  disabled.disconnect()
  // An item marked aria-disabled cannot start a move either.
  const marked = createReorder({ root, ids: ['a'] })
  marked.setItemAttributes(a, 'a'); a.setAttribute('aria-disabled', 'true')
  root.emit('pointerdown', pointer(a, 11, 0))
  assert.equal(root.capture, null)
  a.removeAttribute('aria-disabled')
  root.emit('pointerdown', pointer(a, 12, 0))
  assert.equal(root.capture, 12)
  marked.disconnect()
})

test('DOM Reorder does not acquire a gesture after focus retires its origin', () => {
  for (const retirement of ['remove', 'disconnect']) {
    const root = new FakeElement(), item = new FakeElement(), handle = new FakeElement()
    handle.parentElement = item; handle.setAttribute('data-sectile-reorder-handle', '')
    const reorder = createReorder({ root, ids: ['a'], handleOnly: true })
    reorder.setItemAttributes(item, 'a')
    handle.focus = () => { if (retirement === 'remove') reorder.removeItem(item); else reorder.disconnect() }
    root.emit('pointerdown', pointer(handle, 1, 0))
    assert.equal(root.capture, null)
    reorder.disconnect()
    assert.equal([...root.listeners.values()].reduce((total, listeners) => total + listeners.size, 0), 0)
  }
})

test('DOM Reorder target routing is ancestor-bounded and reidentification releases the old binding', () => {
  for (const size of [1_000, 4_000]) {
    const root = new FakeElement()
    const ids = Array.from({ length: size }, (_, index) => `id-${index}`)
    const reorder = createReorder({ root, ids })
    const elements = ids.map(id => { const element = new FakeElement(); reorder.setItemAttributes(element, id); return element })
    const leaf = new FakeElement(); leaf.parentElement = elements.at(-1)
    root.emit('keydown', keyboard(leaf, 'End'))
    assert.equal(leaf.parentReads, 2)
    assert.equal(elements.reduce((sum, element) => sum + element.containsReads, 0), 0)
    const recycled = elements[0]
    reorder.setItemAttributes(recycled, ids.at(-1))
    reorder.removeItem(elements.at(-1))
    root.emit('keydown', keyboard(recycled, 'Home'))
    assert.equal(reorder.getSnapshot().state.ids[0], ids.at(-1))
    reorder.disconnect()
    assert.equal([...root.listeners.values()].reduce((sum, listeners) => sum + listeners.size, 0), 0)
  }
})

function keyboard(target, key) {
  return { target, key, altKey: true, ctrlKey: false, metaKey: false, preventDefault() {} }
}

const boardNodes = [{ id: 'todo', parentID: null }, { id: 'doing', parentID: null }, { id: 'done', parentID: null },
  { id: 'a', parentID: 'todo' }, { id: 'b', parentID: 'todo' }, { id: 'c', parentID: 'doing' }]

test('Reorder columns translates inline card/header moves, root guards and native key passthrough', async () => {
  for (const direction of ['ltr','rtl']) {
    const board = columnsFixture({ direction })
    try {
      const forward = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
      board.root.emit('keydown', keyboard(board.rows.get('a'), forward))
      assert.equal(board.owner.getSnapshot().state.nodes.find(node => node.id === 'a').parentID, 'doing')
      board.root.emit('keydown', keyboard(board.rows.get('todo'), forward))
      assert.deepEqual(board.owner.getSnapshot().state.nodes.filter(node => node.parentID === null).map(node => node.id), ['doing','todo','done'])
      assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'a', parentID: 'c' }), false)
      assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'a', parentID: null }), false)
      const before = board.owner.getSnapshot()
      for (const extra of [{ isComposing: true }, { shiftKey: true }, { ctrlKey: true }, { metaKey: true }]) {
        board.root.emit('keydown', { ...keyboard(board.rows.get('b'), forward), ...extra })
      }
      const input = new FakeElement(); input.parentElement = board.rows.get('b'); input.interactive = true
      board.root.emit('keydown', keyboard(input, forward)); assert.equal(board.owner.getSnapshot(), before)
      await Promise.resolve(); assert.equal(board.rows.get('a').focused, false, 'latest header focus replaces the pending card focus')
      assert.equal(board.rows.get('todo').focused, true)
    } finally { board.owner.disconnect() }
  }
})

test('Reorder availability queries accepted state without publishing controlled proposals or DOM effects', () => {
  let updates = 0, proposals = 0
  const board = columnsFixture({ controlled: true, onUpdate: () => updates++, onOrderChange: () => proposals++, policies: { capacity: parent => parent === 'done' ? 0 : undefined } })
  try {
    const before = board.owner.getSnapshot(), reads = { parent: 0, before: 0 }
    assert.equal(board.owner.canMove('a', { parentID: 'done' }), false)
    assert.equal(board.owner.canMove('a', { get parentID() { reads.parent++; return 'doing' }, get beforeID() { reads.before++; return 'c' } }), true)
    assert.equal(board.owner.canMove('todo', { parentID: 'doing' }), false)
    assert.deepEqual(reads, { parent: 1, before: 1 }); assert.equal(board.owner.getSnapshot(), before)
    assert.equal(updates, 0); assert.equal(proposals, 0); assert.equal(board.rows.get('a').focused, false)
    assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'a', parentID: 'doing' }), true)
    assert.equal(proposals, 1); assert.equal(board.owner.getSnapshot().state, before.state)
    assert.equal(board.owner.getSnapshot().revision, before.revision + 1)
  } finally { board.owner.disconnect() }
})
test('Reorder availability refuses unavailable hosts and fences target or policy retirement', () => {
  const unread = { get parentID() { throw Error('unavailable target') } }
  for (const options of [{ disabled: true }, { readOnly: true }]) {
    const board = columnsFixture(options)
    try { assert.equal(board.owner.canMove('a', unread), false) } finally { board.owner.disconnect() }
  }
  const retired = columnsFixture(); retired.owner.disconnect(); assert.equal(retired.owner.canMove('a', unread), false)
  const fromTarget = columnsFixture()
  assert.equal(fromTarget.owner.canMove('a', { get parentID() { fromTarget.owner.disconnect(); return 'done' }, get beforeID() { throw Error('late target') } }), false)
  let board
  board = columnsFixture({ policies: { canMove: () => { board.owner.disconnect(); return true } } })
  assert.equal(board.owner.canMove('a', { parentID: 'done' }), false)
})
test('Reorder availability shares the policy reentrancy lock and releases it after application failure', () => {
  let board, fail = false; const failure = Error('availability permission')
  board = columnsFixture({ policies: { canMove: () => {
    if (fail) throw failure
    assert.equal(board.owner.canMove('b', { parentID: 'done' }), false)
    assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'b', parentID: 'done' }), false)
    assert.equal(board.owner.syncOrder(boardNodes).ok, false)
    return true
  } } })
  try {
    const before = board.owner.getSnapshot(); fail = true
    assert.throws(() => board.owner.canMove('a', { parentID: 'done' }), error => error === failure)
    fail = false; assert.equal(board.owner.canMove('a', { parentID: 'done' }), true); assert.equal(board.owner.getSnapshot(), before)
    assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'a', parentID: 'done' }), true)
  } finally { board.owner.disconnect() }
})

test('Reorder drag feedback caches a logical destination and rechecks admission at commit', () => {
  let queries = 0, allowed = true, writes = 0
  const board = columnsFixture({ orientation: 'horizontal', policies: { canMove: () => { queries++; return allowed } } })
  const source = board.rows.get('a'), target = board.rows.get('done'), set = target.setAttribute.bind(target)
  source.setAttribute('data-sectile-reorder-dragging', 'authored')
  target.setAttribute('data-sectile-reorder-drop', 'authored')
  target.setAttribute = (name, value) => { if (name.startsWith('data-sectile-reorder-drop')) writes++; set(name, value) }
  try {
    board.hit(target); const before = board.owner.getSnapshot()
    board.root.emit('pointerdown', pointer(source, 1, 0)); assert.equal(source.getAttribute('data-sectile-reorder-dragging'), '')
    board.root.emit('pointermove', pointer(board.root, 1, 100))
    assert.equal(target.getAttribute('data-sectile-reorder-drop'), 'inside')
    assert.equal(target.getAttribute('data-sectile-reorder-drop-axis'), 'horizontal')
    assert.equal(target.getAttribute('data-sectile-reorder-drop-allowed'), 'true')
    assert.equal(queries, 1); assert.equal(writes, 3)
    for (let index = 0; index < 100; index++) board.root.emit('pointermove', pointer(board.root, 1, 101 + index))
    assert.equal(queries, 1); assert.equal(writes, 3); assert.equal(board.owner.getSnapshot(), before)
    allowed = false; board.root.emit('pointerup', pointer(board.root, 1, 100))
    assert.equal(queries, 2); assert.equal(board.owner.getSnapshot().state, before.state)
    assert.equal(source.getAttribute('data-sectile-reorder-dragging'), 'authored')
    assert.equal(target.getAttribute('data-sectile-reorder-drop'), 'authored')
    assert.equal(target.getAttribute('data-sectile-reorder-drop-axis'), null); assert.equal(board.root.capture, null)
  } finally { board.owner.disconnect() }
})
test('Reorder drag feedback distinguishes refused placement and conditionally restores switched targets', () => {
  const board = columnsFixture({ policies: { capacity: parent => parent === 'done' ? 0 : undefined } })
  const source = board.rows.get('a'), blocked = board.rows.get('done'), next = board.rows.get('c')
  try {
    board.hit(blocked); board.root.emit('pointerdown', pointer(source, 2, 0)); board.root.emit('pointermove', pointer(board.root, 2, 100))
    assert.equal(blocked.getAttribute('data-sectile-reorder-drop-allowed'), 'false')
    blocked.setAttribute('data-sectile-reorder-drop-axis', 'external')
    board.hit(next); board.root.emit('pointermove', pointer(board.root, 2, 0))
    assert.equal(blocked.getAttribute('data-sectile-reorder-drop'), null); assert.equal(blocked.getAttribute('data-sectile-reorder-drop-axis'), 'external')
    assert.equal(next.getAttribute('data-sectile-reorder-drop'), 'before'); assert.equal(next.getAttribute('data-sectile-reorder-drop-allowed'), 'true')
    board.root.emit('pointercancel', pointer(board.root, 2, 0))
    assert.equal(source.getAttribute('data-sectile-reorder-dragging'), null); assert.equal(next.getAttribute('data-sectile-reorder-drop'), null)
    assert.equal(board.root.capture, null)
  } finally { board.owner.disconnect() }
})
test('Reorder drag feedback follows explicit virtual anchors and releases their retired host', () => {
  const board = columnsFixture(), zone = new FakeElement(); zone.parentElement = board.rows.get('doing')
  try {
    board.owner.removeItem(board.rows.get('c')); board.owner.setDropTarget(zone, { parentID: 'doing', beforeID: 'c' })
    for (const row of board.rows.values()) row.getBoundingClientRect = () => { throw Error('explicit target must not scan mounted geometry') }
    board.hit(zone); board.root.emit('pointerdown', pointer(board.rows.get('a'), 3, 0)); board.root.emit('pointermove', pointer(board.root, 3, 0))
    assert.equal(zone.getAttribute('data-sectile-reorder-drop'), 'before'); assert.equal(zone.getAttribute('data-sectile-reorder-drop-allowed'), 'true')
    assert.equal(zone.getAttribute('data-sectile-reorder-drop-axis'), 'vertical')
    board.owner.removeDropTarget(zone); assert.equal(zone.attributes.size, 0); assert.equal(board.root.capture, null)
    assert.equal(board.rows.get('a').getAttribute('data-sectile-reorder-dragging'), null)
  } finally { board.owner.disconnect() }
})
test('Reorder drag feedback stops retired attribute tails and drains cleanup despite a host failure', () => {
  for (const mode of ['retire', 'write-failure', 'restore-failure']) {
    const board = columnsFixture(), source = board.rows.get('a'), target = board.rows.get('done')
    const set = target.setAttribute.bind(target), remove = source.removeAttribute.bind(source)
    try {
      board.hit(target); board.root.emit('pointerdown', pointer(source, 4, 0))
      if (mode !== 'restore-failure') target.setAttribute = (name, value) => {
        set(name, value); if (name !== 'data-sectile-reorder-drop') return
        if (mode === 'retire') board.owner.disconnect(); else throw Error('feedback write failure')
      }
      if (mode === 'write-failure') assert.throws(() => board.root.emit('pointermove', pointer(board.root, 4, 100)), /feedback write failure/)
      else board.root.emit('pointermove', pointer(board.root, 4, 100))
      if (mode === 'restore-failure') {
        source.removeAttribute = name => { remove(name); if (name === 'data-sectile-reorder-dragging') throw Error('feedback restore failure') }
        assert.throws(() => board.owner.disconnect(), /feedback restore failure/)
      }
      assert.equal(board.root.capture, null); assert.equal(source.getAttribute('data-sectile-reorder-dragging'), null)
      assert.equal(target.getAttribute('data-sectile-reorder-drop'), null); assert.equal(target.getAttribute('data-sectile-reorder-drop-axis'), null)
      assert.equal(target.getAttribute('data-sectile-reorder-drop-allowed'), null)
    } finally { board.owner.disconnect() }
    assert.equal([...board.root.listeners.values()].reduce((sum, values) => sum + values.size, 0), 0)
  }
})
test('Reorder drag cleanup fences reentrant capture and allows a later fresh drag', () => {
  const board = columnsFixture(), target = board.rows.get('done'), next = board.rows.get('b')
  const remove = target.removeAttribute.bind(target)
  try {
    board.hit(target); board.root.emit('pointerdown', pointer(board.rows.get('a'), 5, 0)); board.root.emit('pointermove', pointer(board.root, 5, 100))
    target.removeAttribute = name => { remove(name); board.root.emit('pointerdown', pointer(next, 6, 0)) }
    board.root.emit('lostpointercapture', pointer(board.root, 5, 0))
    assert.equal(board.root.capture, null); assert.equal(next.getAttribute('data-sectile-reorder-dragging'), null)
    target.removeAttribute = remove; board.root.emit('pointerdown', pointer(next, 7, 0))
    assert.equal(board.root.capture, 7); assert.equal(next.getAttribute('data-sectile-reorder-dragging'), '')
    board.root.emit('pointercancel', pointer(board.root, 7, 0)); assert.equal(next.getAttribute('data-sectile-reorder-dragging'), null)
  } finally { board.owner.disconnect() }
})
test('Reorder columns uses canonical explicit positions for empty and virtualized drop targets', () => {
  for (const beforeID of [null,'c']) {
    const board = columnsFixture(), column = beforeID === null ? 'done' : 'doing'
    const zone = new FakeElement(); zone.parentElement = board.rows.get(column)
    try {
      if (beforeID !== null) board.owner.removeItem(board.rows.get('c'))
      for(const row of board.rows.values())row.getBoundingClientRect = () => {throw Error('explicit positions need no mounted geometry scan')}
      board.owner.setDropTarget(zone, { parentID: column, beforeID }); board.hit(zone)
      board.root.emit('pointerdown', pointer(board.rows.get('a'), 7, 0)); assert.equal(board.root.capture, 7)
      board.root.emit('pointermove', pointer(board.root, 7, 100))
      board.root.emit('pointerup', pointer(board.root, 7, 100)); assert.equal(board.root.capture, null)
      const nodes = board.owner.getSnapshot().state.nodes
      assert.equal(nodes.find(node => node.id === 'a').parentID, column)
      assert.deepEqual(nodes.filter(node => node.parentID === column).map(node => node.id), beforeID === null ? ['a'] : ['a','c'])
    } finally { board.owner.disconnect() }
  }
})

test('Reorder columns places headers by inline geometry even when a card is the physical hit', () => {
  for (const direction of ['ltr','rtl']) {
    const board = columnsFixture({ direction })
    try {
      board.rows.get('doing').getBoundingClientRect = () => ({left:200,top:0,width:100,height:300}); board.hit(board.rows.get('c'))
      board.root.emit('pointerdown',pointer(board.rows.get('todo'),5,0))
      board.root.emit('pointermove',{...pointer(board.root,5,100),clientX:direction === 'ltr' ? 280 : 220})
      board.root.emit('pointerup',pointer(board.root,5,100))
      assert.deepEqual(board.owner.getSnapshot().state.nodes.filter(node=>node.parentID === null).map(node=>node.id),['doing','todo','done'])
      assert.equal(board.owner.getSnapshot().state.nodes.find(node=>node.id === 'c').parentID,'doing')
    } finally {board.owner.disconnect()}
  }
})

test('Reorder target identity survives unchanged registration but retires replacement, release and source changes', () => {
  const board = columnsFixture(), zone = new FakeElement(); zone.parentElement = board.rows.get('done')
  const begin = pointerID => { board.owner.setDropTarget(zone, { parentID: 'done' }); board.hit(zone)
    board.root.emit('pointerdown', pointer(board.rows.get('a'), pointerID, 0)); board.root.emit('pointermove', pointer(board.root, pointerID, 0)) }
  try {
    const before = board.owner.getSnapshot(); begin(1); board.owner.setDropTarget(zone, { parentID: 'done' }); assert.equal(board.root.capture, 1)
    board.owner.setDropTarget(zone, { parentID: 'doing', beforeID: 'c' }); assert.equal(board.root.capture, null)
    board.root.emit('pointerup', pointer(board.root, 1, 0)); assert.equal(board.owner.getSnapshot(), before)
    begin(2); board.owner.removeDropTarget(zone); assert.equal(board.root.capture, null)
    begin(4); const release = board.root.releasePointerCapture.bind(board.root)
    board.root.releasePointerCapture = pointerID => {release(pointerID);board.owner.syncOrder([...boardNodes,{id:'extra',parentID:'todo'}])}
    board.root.emit('pointerup',pointer(board.root,4,0));board.root.releasePointerCapture=release
    assert.equal(board.owner.getSnapshot().state.nodes.find(node=>node.id==='a').parentID,'todo','source replacement during capture release invalidates the pending drop')
    begin(3); assert.equal(board.owner.syncOrder([...boardNodes, { id: 'nested', parentID: 'a' }]).ok, false); assert.equal(board.root.capture, 3)
    assert.equal(board.owner.syncOrder(boardNodes.filter(node => node.id !== 'done')).ok, true); assert.equal(board.root.capture, null)
    board.root.emit('pointerup', pointer(board.root, 3, 0)); assert.equal(board.owner.getSnapshot().state.nodes.find(node => node.id === 'a').parentID, 'todo')
  } finally { board.owner.disconnect() }
})

test('Reorder columns keeps controlled proposals, capacity/read-only refusal and synchronous acceptance coherent', () => {
  const proposals = [], board = columnsFixture({ controlled: true, onOrderChange: nodes => proposals.push(nodes), policies: { capacity: () => 2 } })
  try {
    const before = board.owner.getSnapshot().state
    assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'a', parentID: 'doing' }), true)
    assert.equal(board.owner.getSnapshot().state, before); assert.equal(proposals.length, 1)
    assert.equal(board.owner.syncOrder(proposals[0]).ok, true)
    assert.equal(board.owner.handleEvent({ type: 'move-node', id: 'b', parentID: 'doing' }), false)
  } finally { board.owner.disconnect() }
  let accepted
  const sync = columnsFixture({ controlled: true, onOrderChange: nodes => { accepted = sync.owner.syncOrder(nodes) } })
  try { sync.root.emit('keydown', keyboard(sync.rows.get('a'), 'ArrowRight')); assert.equal(accepted.ok, true)
    assert.equal(sync.owner.getSnapshot().state.nodes.find(node => node.id === 'a').parentID, 'doing')
  } finally { sync.owner.disconnect() }
  for (const flag of ['disabled','readOnly']) {
    const blocked = columnsFixture({ [flag]: true })
    try { const before = blocked.owner.getSnapshot(); blocked.root.emit('keydown', keyboard(blocked.rows.get('a'), 'ArrowRight'))
      blocked.root.emit('pointerdown', pointer(blocked.rows.get('a'), 1, 0)); assert.equal(blocked.root.capture, null)
      assert.equal(blocked.owner.handleEvent({ type: 'move-node', id: 'a', parentID: 'doing' }), false); assert.equal(blocked.owner.getSnapshot(), before)
      if(flag === 'readOnly') {assert.equal(blocked.root.attributes.get('aria-readonly'),undefined);assert.equal(blocked.root.attributes.get('data-readonly'),'true')}
    } finally { blocked.owner.disconnect() }
  }
})

test('Reorder columns restores owned attributes and drains acquisition/disposal failure paths', async () => {
  const board = columnsFixture({}, (root,rows) => { root.setAttribute('aria-label','authored'); root.setAttribute('aria-roledescription','original'); rows.get('a').setAttribute('aria-posinset','original-position') })
  const listener = [...board.root.listeners.get('keydown')][0]
  assert.equal(board.root.attributes.get('aria-label'), 'authored'); assert.equal([...board.root.listeners.values()].reduce((sum,set) => sum + set.size,0),7)
  assert.throws(()=>board.owner.setItemAttributes(board.root,'todo'),/own item/)
  board.root.emit('keydown', keyboard(board.rows.get('a'),'End')); board.rows.get('b').setAttribute('aria-posinset','external')
  board.root.emit('pointerdown',pointer(board.rows.get('a'),1,0))
  assert.equal(board.rows.get('a').focused,true); board.rows.get('a').focused = false
  board.root.releasePointerCapture = () => { board.root.capture = null; throw Error('capture cleanup failure') }
  assert.throws(() => board.owner.disconnect(), /capture cleanup failure/)
  assert.equal([...board.root.listeners.values()].reduce((sum,set) => sum + set.size,0),0)
  assert.equal(board.root.attributes.get('aria-roledescription'),'original'); assert.equal(board.rows.get('a').attributes.get('aria-posinset'),'original-position')
  assert.equal(board.rows.get('b').attributes.get('aria-posinset'),'external'); await Promise.resolve(); assert.equal(board.rows.get('a').focused,false)
  listener({ get target() { throw Error('retired event') } }); board.owner.disconnect()
  assert.equal(board.owner.handleEvent({ get type() { throw Error('retired event') } }),false)
  const root = new FakeElement(), add = root.addEventListener; root.ownerDocument = {}
  root.addEventListener = function(name,listener) { add.call(this,name,listener); if(name === 'pointermove')throw Error('acquisition failure') }
  assert.throws(() => createReorder({ root, layout:'columns', nodes:boardNodes }),/acquisition failure/)
  assert.equal([...root.listeners.values()].reduce((sum,set) => sum + set.size,0),0); assert.equal(root.attributes.size,0)
})

test('Reorder column policy retirement and reentrant admission cannot publish stale moves', () => {
  let board, reentrant, synchronized
  board = columnsFixture({ policies: { canMove: () => { reentrant = board.owner.handleEvent({ type:'move-node',id:'b',parentID:'doing' })
    synchronized = board.owner.syncOrder(boardNodes); board.owner.disconnect(); return true } } })
  const before = board.owner.getSnapshot()
  assert.equal(board.owner.handleEvent({ type:'move-node',id:'a',parentID:'doing' }),false)
  assert.equal(reentrant,false); assert.equal(synchronized.ok,false); assert.equal(board.owner.getSnapshot(),before)
})

test('Reorder columns stops projection and hit-testing tails when a host callback retires it', () => {
  const board = columnsFixture(), row = new FakeElement(); row.parentElement = board.rows.get('todo')
  row.setAttribute = () => { board.owner.disconnect() }
  board.owner.setItemAttributes(row,'a')
  assert.equal([...board.root.listeners.values()].reduce((sum,set)=>sum+set.size,0),0)
  board.owner.setDropTarget(row,{get parentID(){throw Error('retired registration')}})
  const hit = columnsFixture(); hit.root.ownerDocument.elementFromPoint = () => {hit.owner.disconnect();return hit.rows.get('done')}
  hit.root.emit('pointerdown',pointer(hit.rows.get('a'),9,0))
  assert.doesNotThrow(()=>hit.root.emit('pointermove',pointer(hit.root,9,0)))
  assert.equal(hit.root.capture,null);assert.equal([...hit.root.listeners.values()].reduce((sum,set)=>sum+set.size,0),0)
})

test('held retired column Reorder methods/listeners release roots and application payloads',{skip:typeof global.gc !== 'function'},async () => {
  for(const duringReplacement of [false,true]) {
    const retained = retiredColumns(duringReplacement); retained.owner.disconnect()
    for(let turn=0;turn<25;turn++){ await new Promise(resolve=>setImmediate(resolve)); global.gc() }
    assert.equal(retained.root.deref(),undefined); assert.equal(retained.payload.deref(),undefined)
    retained.listener({ get target(){throw Error('retired listener')} })
    assert.equal(retained.owner.handleEvent({ get type(){throw Error('retired method')} }),false)
  }
})
function retiredColumns(duringReplacement) {
  const payload = { message:'application payload' }, board = columnsFixture({ onUpdate:()=>payload, onOrderChange:()=>payload,
    policies:{canMove:()=>!!payload,capacity:()=>payload.message.length} })
  const zone = new FakeElement(); zone.parentElement = board.rows.get('done'); board.owner.setDropTarget(zone,{parentID:'done'})
  board.hit(zone); board.root.emit('pointerdown', pointer(board.rows.get('a'), 8, 0)); board.root.emit('pointermove', pointer(board.root, 8, 0))
  const listener = [...board.root.listeners.get('keydown')][0]
  if(duringReplacement) {
    board.rows.get('a').removeAttribute = () => {board.owner.disconnect()}
    const replacement = new FakeElement();replacement.parentElement=board.rows.get('todo');board.owner.setItemAttributes(replacement,'a')
  }
  return { owner:board.owner,root:new WeakRef(board.root),payload:new WeakRef(payload),listener }
}
function columnsFixture(options = {}, prepare) {
  const root = new FakeElement(), rows = new Map(), nodes = options.nodes ?? boardNodes
  let hit = null; root.ownerDocument = { elementFromPoint:()=>hit }
  for(const node of nodes) rows.set(node.id,new FakeElement())
  for(const node of nodes) { const row = rows.get(node.id); row.parentElement = node.parentID === null ? root : rows.get(node.parentID) }
  prepare?.(root,rows)
  const owner = createReorder({ ...options,root,nodes,layout:'columns' })
  for(const[id,row]of rows)owner.setItemAttributes(row,id)
  return { root,rows,owner,hit:element=>{hit=element} }
}
function pointer(target, pointerId, clientY) {
  return { target, pointerId, clientX: 0, clientY, button: 0, preventDefault() {} }
}

test('Reorder preview composes existing keyboard moves and publishes one final proposal in every layout', () => {
  for (const layout of ['sequence', 'tree', 'columns']) for (const controlled of [false, true]) {
    const root = new FakeElement(), changes = [], lifecycle = []
    const nodes = [{ id: 'root', parentID: null }, ...['a','b','c'].map(id => ({ id, parentID: 'root' }))]
    const owner = createReorder({ root, keyboardMode: 'preview', controlled,
      ...(layout === 'sequence' ? { ids: ['a','b','c'] } : { nodes, layout }),
      onOrderChange: value => changes.push(value), onInteractionChange: change => lifecycle.push(change) })
    const a = new FakeElement(); a.parentElement = root; owner.setItemAttributes(a, 'a')
    const key = name => root.emit('keydown', { target: a, key: name, preventDefault() {} })
    const initial = owner.getSnapshot().state
    key(' '); key('ArrowDown'); key('ArrowDown')
    assert.equal(owner.getSnapshot().state, initial); assert.equal(changes.length, 0)
    const preview = owner.getPreviewState(); assert.equal(preview.ok, true)
    assert.equal(owner.getPreviewState(), preview, 'full preview is borrowed until the proposal changes')
    assert.deepEqual((preview.value.ids ?? preview.value.nodes.map(node => node.id)).slice(-3), ['b','c','a'])
    assert.equal(owner.getInteractionSnapshot().sourceID, 'a')
    key('Enter'); assert.equal(changes.length, 1)
    assert.equal(owner.getInteractionSnapshot().sourceID, null)
    assert.equal(lifecycle.at(-2).type, 'commit'); assert.equal(lifecycle.at(-2).accepted, !controlled); assert.equal(lifecycle.at(-1).type,'end')
    assert.equal(owner.getSnapshot().state === initial, controlled)
    key(' '); key('Home'); key('Escape'); assert.equal(changes.length, 1)
    assert.equal(lifecycle.at(-2).type, 'cancel'); assert.equal(lifecycle.at(-1).type,'end'); owner.disconnect()
  }
})

test('pointer preview admits once per destination, refreshes after external scroll and retires resources', () => {
  const doc = new FakeElement(), view = new FakeElement(); doc.defaultView = view
  const root = new FakeElement(); root.ownerDocument = doc
  const a = new FakeElement(), b = new FakeElement(40), changes = []
  a.parentElement = root; b.parentElement = root
  let admissions = 0
  const owner = createReorder({ root, nodes: [{ id:'a',parentID:null },{ id:'b',parentID:null }],
    policies: { canMove: () => { admissions += 1; return true } }, onOrderChange: value => changes.push(value) })
  owner.setItemAttributes(a,'a'); owner.setItemAttributes(b,'b')
  root.emit('pointerdown',pointer(a,3,0)); root.emit('pointermove',pointer(b,3,55))
  const count = admissions, preview = owner.getPreviewState()
  const afterRead = admissions
  for(let turn=0;turn<30;turn++) root.emit('pointermove',pointer(b,3,56 + turn / 100))
  assert.equal(admissions,afterRead); assert.equal(owner.getPreviewState(),preview)
  assert.equal(count,1); assert.equal(owner.getSnapshot().revision,0); assert.equal(changes.length,0)
  doc.elementFromPoint=()=>a; owner.refreshDropTarget(); assert.equal(owner.getInteractionSnapshot().allowed,false)
  doc.elementFromPoint=()=>b; owner.refreshDropTarget(); assert.equal(owner.getInteractionSnapshot().allowed,true)
  view.emit('blur',{}); assert.equal(root.capture,null); assert.equal(owner.getInteractionSnapshot().sourceID,null)
  root.emit('pointerdown',pointer(a,4,0)); root.emit('pointermove',pointer(b,4,55))
  owner.syncOrder([{id:'b',parentID:null},{id:'a',parentID:null}]); assert.equal(root.capture,null)
  owner.disconnect()
  for(const element of [root,doc,view]) assert.equal([...element.listeners.values()].reduce((n,set)=>n+set.size,0),0)
})

test('a move goes on while its owner hands in the same order, with other records too, and ends with another one', () => {
  const titled = title => [{ id: 'todo', parentID: null }, { id: 'done', parentID: null }, { id: 'a', parentID: 'todo', title }, { id: 'b', parentID: 'done' }]
  for (const input of ['pointer', 'keyboard']) for (const kind of ['sequence', 'tree', 'columns']) for (const controlled of [false, true]) {
    const root = new FakeElement(), a = new FakeElement(), b = new FakeElement(40), changes = [], lifecycle = []
    a.parentElement = b.parentElement = root
    const owner = createReorder({ root, controlled, keyboardMode: 'preview', onOrderChange: value => changes.push(value), onInteractionChange: ({ type }) => lifecycle.push(type),
      ...(kind === 'sequence' ? { ids: ['a', 'b'] } : { nodes: titled('Draft'), layout: kind }) })
    owner.setItemAttributes(a, 'a'); owner.setItemAttributes(b, 'b')
    const lift = () => {
      if (input === 'pointer') { root.emit('pointerdown', pointer(a, 1, 0)); root.emit('pointermove', pointer(b, 1, 55)) }
      else for (const key of [' ', kind === 'columns' ? 'ArrowRight' : kind === 'tree' ? 'Home' : 'ArrowDown']) press(key)
    }
    const press = key => root.emit('keydown', { target: a, key, preventDefault() {} })
    const label = [input, kind, controlled].join(' ')
    lift(); assert.equal(owner.getInteractionSnapshot().sourceID, 'a', label)
    const before = owner.getPreviewState()
    const next = kind === 'sequence' ? ['a', 'b'] : titled('Final')
    assert.equal(owner.syncOrder(next).ok, true)
    assert.equal(owner.getInteractionSnapshot().sourceID, 'a', label); assert.equal(lifecycle.includes('cancel'), false, label)
    if (kind === 'sequence') assert.equal(owner.getPreviewState(), before)
    else {
      assert.equal(owner.getSnapshot().state.nodes[2], next[2], 'the state holds the record of its owner')
      assert.equal(owner.getPreviewState().value.nodes.find(node => node.id === 'a').title, 'Final', label)
    }
    if (input === 'pointer') root.emit('pointerup', pointer(b, 1, 55))
    else press('Enter')
    if (input === 'pointer' || kind !== 'tree') {
      assert.equal(lifecycle.at(-2), 'commit', label); assert.equal(changes.length, 1, label)
      if (kind !== 'sequence') assert.equal(changes[0].find(node => node.id === 'a').title, 'Final', label)
    }
    lifecycle.length = 0; lift(); assert.equal(owner.getInteractionSnapshot().sourceID, 'a', label)
    const { ids, nodes } = owner.getSnapshot().state
    owner.syncOrder(kind === 'sequence' ? [...ids].reverse() : [nodes[1], nodes[0], ...nodes.slice(2)])
    assert.deepEqual([owner.getInteractionSnapshot().sourceID, ...lifecycle.slice(-2)], [null, 'cancel', 'end'], label)
    owner.disconnect()
  }
})

test('one key moves a selection together and belongs to the list at the end of the way too', () => {
  const press = (owner, root, target, key) => {
    const event = { ...keyboard(target, key), prevented: false, preventDefault() { this.prevented = true } }
    root.emit('keydown', event)
    return event.prevented
  }
  const root = new FakeElement(), ids = ['a', 'b', 'c', 'd'], items = ids.map((_, index) => new FakeElement(index * 40)), changes = []
  const list = createReorder({ root, ids, getSourceIDs: () => ['b', 'a'], onOrderChange: order => changes.push(order) })
  items.forEach((item, index) => list.setItemAttributes(item, ids[index]))
  assert.equal(press(list, root, items[0], 'ArrowUp'), true)
  assert.deepEqual(changes, [])
  assert.equal(press(list, root, items[1], 'ArrowDown'), true)
  assert.equal(press(list, root, items[0], 'End'), true)
  assert.equal(press(list, root, items[0], 'ArrowDown'), true, 'the end consumes the key')
  assert.equal(press(list, root, items[0], 'PageDown'), false)
  assert.deepEqual(changes, [['c', 'a', 'b', 'd'], ['c', 'd', 'a', 'b']])
  list.disconnect()

  const nodes = [...ids.map(id => ({ id, parentID: null })), { id: 'a1', parentID: 'a' }]
  const tree = createReorder({ root, nodes, getSourceIDs: () => ['a1', 'c', 'a'] }), child = new FakeElement(200)
  items.forEach((item, index) => tree.setItemAttributes(item, ids[index])); tree.setItemAttributes(child, 'a1')
  // The parent of the pressed row is selected too, so it moves and takes the row along.
  assert.equal(press(tree, root, child, 'ArrowDown'), true)
  assert.deepEqual(tree.getSnapshot().state.nodes.filter(node => node.parentID === null).map(node => node.id), ['b', 'a', 'c', 'd'])
  assert.equal(press(tree, root, child, 'ArrowRight'), true)
  assert.deepEqual(tree.getSnapshot().state.nodes.filter(node => node.parentID === 'b').map(node => node.id), ['a', 'c'])
  tree.disconnect()

  const board = columnsFixture({ getSourceIDs: () => ['a', 'b'] })
  assert.equal(press(board.owner, board.root, board.rows.get('b'), 'ArrowRight'), true)
  assert.deepEqual(board.owner.getSnapshot().state.nodes.filter(node => node.parentID === 'doing').map(node => node.id), ['c', 'a', 'b'])
  assert.equal(press(board.owner, board.root, board.rows.get('todo'), 'ArrowDown'), false, 'a column has no place below')
  board.owner.disconnect()
})

test('a tree reads its arrows in the reading direction', () => {
  for (const [direction, inward, outward] of [['ltr', 'ArrowRight', 'ArrowLeft'], ['rtl', 'ArrowLeft', 'ArrowRight']]) {
    const root = new FakeElement(), a = new FakeElement(), b = new FakeElement(40)
    const owner = createReorder({ root, direction, nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }] })
    owner.setItemAttributes(a, 'a'); owner.setItemAttributes(b, 'b')
    const parent = () => owner.getSnapshot().state.nodes.find(node => node.id === 'b').parentID
    root.emit('keydown', keyboard(b, outward)); assert.equal(parent(), null)
    root.emit('keydown', keyboard(b, inward)); assert.equal(parent(), 'a')
    root.emit('keydown', { ...keyboard(a, inward), altKey: false }); assert.equal(b.focused, true)
    root.emit('keydown', { ...keyboard(b, outward), altKey: false }); assert.equal(owner.getTabStop(), 'a')
    root.emit('keydown', keyboard(b, outward)); assert.equal(parent(), null)
    owner.disconnect()
  }
})

test('the root holds the pointer, so the position alone finds the place in a tree', () => {
  // Rows and lanes as a page nests them: a lane covers its rows, and x and z are rows of the lanes.
  const root = new FakeElement(), nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'x', parentID: 'left' }, { id: 'z', parentID: 'right' }]
  const rows = new Map(nodes.map(({ id }) => [id, new FakeElement()])), body = new FakeElement()
  let hit = null
  root.ownerDocument = { elementFromPoint: () => hit }
  rows.get('left').parentElement = root; rows.get('right').parentElement = root
  rows.get('x').parentElement = rows.get('left'); body.parentElement = rows.get('right'); rows.get('z').parentElement = body
  const drag = (over, clientY, target) => {
    const owner = createReorder({ root, nodes })
    for (const [id, row] of rows) owner.setItemAttributes(row, id)
    if (target) owner.setDropTarget(body, target)
    root.emit('pointerdown', pointer(rows.get('x'), 1, 0))
    hit = over
    root.emit('pointermove', pointer(root, 1, clientY))
    const snapshot = owner.getInteractionSnapshot()
    root.emit('pointerup', pointer(root, 1, clientY))
    const order = owner.getSnapshot().state.nodes.filter(node => node.parentID === 'right').map(node => node.id)
    owner.disconnect()
    return { target: snapshot.target, order }
  }
  rows.get('z').top = 40
  assert.deepEqual(drag(rows.get('z'), 41), { target: { parentID: 'right', beforeID: 'z' }, order: ['x', 'z'] })
  assert.deepEqual(drag(rows.get('z'), 59, { parentID: 'right' }), { target: { parentID: 'right', beforeID: null }, order: ['z', 'x'] })
  assert.deepEqual(drag(body, 90, { parentID: 'right' }), { target: { parentID: 'right', beforeID: null }, order: ['z', 'x'] })
  // Between the rows the nearest one counts.
  assert.deepEqual(drag(root, 42), { target: { parentID: 'right', beforeID: 'z' }, order: ['x', 'z'] })
})

test('a board in a shadow root asks its own tree what is under the pointer', () => {
  const board = columnsFixture({}, (root) => {
    const host = new FakeElement(), shadow = new FakeElement()
    Object.assign(shadow, { host, elementFromPoint: () => board.rows.get('c') })
    host.getRootNode = () => root.ownerDocument
    root.getRootNode = () => shadow
    root.ownerDocument.elementFromPoint = () => host
  })
  board.root.emit('pointerdown', pointer(board.rows.get('a'), 1, 0))
  board.root.emit('pointermove', pointer(board.root, 1, 2))
  assert.deepEqual(board.owner.getInteractionSnapshot().target, { parentID: 'doing', beforeID: 'c' })
  board.root.emit('pointerup', pointer(board.root, 1, 2))
  assert.equal(board.owner.getSnapshot().state.nodes.find(node => node.id === 'a').parentID, 'doing')
  board.owner.disconnect()
})

/** Elements with boxes `[left, top, width, height]`, of which the last one under a point is hit. A row of `null` is not displayed. */
function drawnPage(root, drawn) {
  for (const [element, box] of drawn) {
    const [left, top, width, height] = box ?? [0, 0, 0, 0]
    element.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height })
  }
  root.ownerDocument = { elementFromPoint: (x, y) => drawn.findLast(([, box]) => box && x >= box[0] && x < box[0] + box[2] && y >= box[1] && y < box[1] + box[3])?.[0] ?? null }
  /** Where the item would go from each point, as its parent and the item it would stand before; null leaves it where it is. */
  return (owner, source, points) => {
    root.emit('pointerdown', pointer(source, 1, 0))
    const places = points.map(([clientX, clientY]) => {
      root.emit('pointermove', { ...pointer(root, 1, clientY), clientX })
      const { target, allowed } = owner.getInteractionSnapshot()
      return target && [target.parentID, target.beforeID, ...allowed ? [] : ['refused']]
    })
    root.emit('pointercancel', pointer(root, 1, 0))
    return places
  }
}

test('a board of one column takes the place that a list takes from every point', () => {
  let seed = 7
  const random = limit => { seed = (seed * 48271) % 2147483647; return seed % limit }
  for (let round = 0; round < 60; round++) {
    const ids = Array.from({ length: 2 + random(6) }, (_, index) => `item-${index}`), rows = ids.map(() => new FakeElement()), boxes = []
    for (const [index] of ids.entries()) boxes.push([108, index === 0 ? 108 : boxes[index - 1][1] + boxes[index - 1][3] + random(12), 200, 20 + random(60)])
    const { [1]: lastTop, [3]: lastHeight } = boxes.at(-1), lane = new FakeElement(), source = random(ids.length)
    const points = Array.from({ length: 40 }, () => [random(420), random(lastTop + lastHeight + 200)])
    const places = ['list', 'group', 'lane'].map((kind) => {
      const root = new FakeElement()
      lane.parentElement = root
      for (const row of rows) row.parentElement = kind === 'list' ? root : lane
      const drag = drawnPage(root, [[root, [90, 90, 236, lastTop + lastHeight - 72]], [lane, [100, 100, 216, lastTop + lastHeight - 92]], ...rows.map((row, index) => [row, boxes[index]])])
      const owner = kind === 'list' ? createReorder({ root, ids })
        : createReorder({ root, layout: 'columns', nodes: [{ id: 'column', parentID: null }, ...ids.map(id => ({ id, parentID: 'column' }))] })
      rows.forEach((row, index) => owner.setItemAttributes(row, ids[index]))
      if (kind === 'lane') owner.setDropTarget(lane, { parentID: 'column' })
      const result = drag(owner, rows[source], points).map(place => place && place[1])
      owner.disconnect()
      return result
    })
    assert.deepEqual(places[1], places[0], `round ${round} without a drop target`)
    assert.deepEqual(places[2], places[0], `round ${round} with one around the cards`)
  }
})

test('a card that is carried past the end of its column, or out of the board, stays where it went last', () => {
  // Two lanes of 100 px with 8 px around and between their cards, an empty one, and one that is not displayed.
  const root = new FakeElement(), lanes = new Map(), rows = new Map()
  const nodes = [...['todo', 'doing', 'done', 'hidden'].map(id => ({ id, parentID: null })), { id: 'a', parentID: 'todo' }, { id: 'b', parentID: 'todo' }, { id: 'c', parentID: 'todo' }, { id: 'd', parentID: 'doing' }, { id: 'e', parentID: 'hidden' }]
  for (const { id, parentID } of nodes) {
    const element = new FakeElement(); (parentID === null ? lanes : rows).set(id, element)
    element.parentElement = parentID === null ? root : lanes.get(parentID)
  }
  const drag = drawnPage(root, [[root, [300, 100, 340, 200]], [lanes.get('todo'), [300, 100, 100, 92]], [lanes.get('doing'), [420, 100, 100, 36]], [lanes.get('done'), [540, 100, 100, 200]], [lanes.get('hidden'), null],
    [rows.get('a'), [308, 108, 84, 20]], [rows.get('b'), [308, 136, 84, 20]], [rows.get('c'), [308, 164, 84, 20]], [rows.get('d'), [428, 108, 84, 20]], [rows.get('e'), null]])
  const points = {
    'the gap before the last card': [350, 160], 'the space beside a card': [396, 178], 'below the lane': [350, 250], 'far below': [350, 900], 'far above': [350, 0], 'left of the board': [2, 180],
    'nearer to the first lane': [406, 150], 'nearer to the second lane': [414, 150], 'below the second lane': [450, 900], 'an empty lane': [560, 250], 'below the empty lane': [560, 900], 'right of the board': [2000, 110],
  }
  const expected = [['todo', 'c'], ['todo', null], ['todo', null], ['todo', null], null, ['todo', null], ['todo', 'c'], ['doing', null], ['doing', null], ['done', null], ['done', null], ['done', null]]
  for (const areas of ['drop targets', 'columns as items']) {
    const owner = createReorder({ root, nodes, layout: 'columns' })
    for (const [id, row] of rows) owner.setItemAttributes(row, id)
    for (const [id, lane] of lanes) if (areas === 'drop targets') owner.setDropTarget(lane, { parentID: id }); else owner.setItemAttributes(lane, id)
    const places = drag(owner, rows.get('a'), Object.values(points))
    assert.deepEqual(Object.fromEntries(Object.keys(points).map((name, index) => [name, places[index]])), Object.fromEntries(Object.keys(points).map((name, index) => [name, expected[index]])), areas)
    owner.disconnect()
  }
})

test('a refused column stays refused outside the board, and a column that is carried out goes beside the nearest one', () => {
  const root = new FakeElement(), lanes = ['left', 'middle', 'right'].map(() => new FakeElement()), card = new FakeElement()
  for (const lane of lanes) lane.parentElement = root
  card.parentElement = lanes[0]
  const nodes = [{ id: 'left', parentID: null }, { id: 'middle', parentID: null }, { id: 'right', parentID: null }, { id: 'card', parentID: 'left' }]
  const drag = drawnPage(root, [[root, [0, 0, 340, 100]], ...lanes.map((lane, index) => [lane, [index * 120, 0, 100, 100 + index * 60]]), [card, [10, 10, 80, 20]]])
  for (const areas of ['drop targets', 'columns as items']) {
    const owner = createReorder({ root, nodes, layout: 'columns', policies: { canMove: ({ parentID }) => parentID !== 'right' } })
    owner.setItemAttributes(card, 'card')
    lanes.forEach((lane, index) => areas === 'drop targets' ? owner.setDropTarget(lane, { parentID: nodes[index].id }) : owner.setItemAttributes(lane, nodes[index].id))
    assert.deepEqual(drag(owner, card, [[290, 500], [170, 500]]), [['right', null, 'refused'], ['middle', null]], areas)
    if (areas === 'columns as items') {
      // Below its own column, between two columns, below the short one in the middle, and right of the board.
      assert.deepEqual(drag(owner, lanes[0], [[50, 500], [106, 40], [230, 50], [130, 400], [900, 40]]), [null, null, [null, 'right'], [null, 'middle'], [null, null]])
    }
    owner.disconnect()
  }
})

test('the gap between the items of a drop target in a tree is no place at its end', () => {
  const root = new FakeElement(), area = new FakeElement(), rows = [new FakeElement(), new FakeElement(), new FakeElement()]
  area.parentElement = root
  for (const row of rows) row.parentElement = area
  const drag = drawnPage(root, [[root, [0, 0, 100, 200]], [area, [0, 0, 100, 160]], ...rows.map((row, index) => [row, [8, 8 + index * 28, 84, 20]])])
  const owner = createReorder({ root, nodes: ['a', 'b', 'c'].map(id => ({ id, parentID: null })) })
  rows.forEach((row, index) => owner.setItemAttributes(row, 'abc'[index]))
  owner.setDropTarget(area, { parentID: null })
  assert.deepEqual(drag(owner, rows[0], [[50, 60], [50, 150]]), [[null, 'c'], [null, null]])
  // One that names the item it stands before keeps its word.
  owner.setDropTarget(area, { parentID: null, beforeID: 'c' })
  assert.deepEqual(drag(owner, rows[0], [[50, 60], [50, 150]]), [[null, 'c'], [null, 'c']])
  owner.disconnect()
})

test('a drop that changes nothing is cancelled and not reported as a proposal that waits', () => {
  for (const controlled of [false, true]) {
    const root = new FakeElement(), ids = ['a', 'b', 'c'], items = ids.map((_, index) => new FakeElement(index * 40)), changes = []
    const owner = createReorder({ root, ids, controlled, keyboardMode: 'preview', onOrderChange: () => changes.push('order'), onInteractionChange: ({ type }) => changes.push(type) })
    items.forEach((item, index) => owner.setItemAttributes(item, ids[index]))
    root.emit('pointerdown', pointer(items[0], 1, 0)); root.emit('pointermove', pointer(root, 1, 41)); root.emit('pointerup', pointer(root, 1, 41))
    assert.deepEqual(changes.splice(0), ['start', 'preview', 'cancel', 'end'])
    for (const key of [' ', 'ArrowDown', 'ArrowUp', 'Enter']) root.emit('keydown', { ...keyboard(items[0], key), altKey: false })
    assert.deepEqual(changes.splice(0), ['start', 'preview', 'preview', 'cancel', 'end'])
    owner.disconnect()
  }
})

test('a carried card is judged from where it is, not from the places on its way', () => {
  const asked = []
  const board = columnsFixture({ keyboardMode: 'preview', policies: { canMove: (move) => { asked.push([move.previousParentID, move.parentID]); return move.parentID !== 'doing' } } })
  const key = name => board.root.emit('keydown', { ...keyboard(board.rows.get('a'), name), altKey: false })
  key(' '); asked.length = 0
  key('ArrowRight')
  assert.deepEqual(asked, [['todo', 'doing'], ['todo', 'done']])
  assert.deepEqual(board.owner.getInteractionSnapshot().target, { parentID: 'done', beforeID: null })
  key('ArrowLeft')
  assert.equal(board.owner.getInteractionSnapshot().target.parentID, 'todo')
  key('ArrowRight'); key('Enter')
  assert.equal(board.owner.getSnapshot().state.nodes.find(node => node.id === 'a').parentID, 'done')
  board.owner.disconnect()
})

/** A list of 40 px rows in a 200 px container inside a page of 600 px, with frames that run on demand. */
function scrollingList({ options = {}, columns = false, shadow: hidden = false } = {}) {
  const doc = new FakeElement(), view = new FakeElement(), frames = new Map()
  const shadow = hidden ? Object.assign(new FakeElement(), { host: new FakeElement(), elementFromPoint: () => root }) : undefined, tree = shadow ?? doc
  let requested = 0
  view.requestAnimationFrame = (run) => { frames.set(++requested, run); return requested }
  view.cancelAnimationFrame = id => frames.delete(id)
  const style = { overflowX: 'visible', overflowY: 'visible', position: 'static', direction: 'ltr' }
  view.getComputedStyle = element => ({ ...style, ...element.style })
  const scrolls = (element, extent, size) => Object.assign(element, {
    style: { overflowY: 'auto' }, scrollTop: 0, scrollLeft: 0, scrollHeight: extent, clientHeight: size, clientWidth: 100, clientTop: 0, clientLeft: 0,
    scrollBy({ top }) { this.scrollTop = Math.min(Math.max(this.scrollTop + top, 0), this.scrollHeight - this.clientHeight) },
  })
  const html = scrolls(new FakeElement(), 2000, 600), body = new FakeElement(), box = scrolls(new FakeElement(), 1200, 200), root = new FakeElement()
  html.style = {}
  html.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 600, width: 100, height: 600 })
  Object.assign(doc, { defaultView: view, documentElement: html, scrollingElement: html, body, elementFromPoint: () => root })
  const inside = columns ? root : box, outside = columns ? box : root
  body.parentElement = html; inside.parentElement = shadow ? null : body; outside.parentElement = inside
  for (const element of [html, body, box, root]) { element.ownerDocument = doc; element.getRootNode = () => element === box || element === root ? tree : doc }
  if (shadow) Object.assign(shadow.host, { parentElement: body, ownerDocument: doc, getRootNode: () => doc })
  box.getBoundingClientRect = () => ({ left: 0, right: 100, top: 100, bottom: 300, width: 100, height: 200 })
  root.getBoundingClientRect = () => columns
    ? { left: 0, right: 100, top: 100, bottom: 300, width: 100, height: 200 }
    : { left: 0, right: 100, top: 100 - box.scrollTop, bottom: 1300 - box.scrollTop, width: 100, height: 1200 }
  Object.assign(root, { scrollHeight: columns ? 200 : 1200, scrollWidth: 100 })
  const ids = Array.from({ length: 30 }, (_, index) => `r${index}`)
  const items = ids.map((_, index) => {
    const item = new FakeElement()
    item.parentElement = outside; item.ownerDocument = doc; item.getRootNode = () => tree
    item.getBoundingClientRect = () => ({ left: 0, right: 100, top: 100 + index * 40 - box.scrollTop, bottom: 140 + index * 40 - box.scrollTop, width: 100, height: 40 })
    return item
  })
  const owner = createReorder({ root, ids, ...options })
  items.forEach((item, index) => owner.setItemAttributes(item, ids[index]))
  return {
    doc, shadow, view, box, html, root, items, owner, frames,
    /** Runs the frames that are due, one display frame apart, and tells how many there were. */
    run(limit = 1, time = 1000) {
      let count = 0
      while (count < limit && frames.size > 0) {
        const due = [...frames.values()]
        frames.clear()
        for (const run of due) run(time + count * 1000 / 60)
        count += 1
      }
      return count
    },
  }
}

test('a pointer drag held at an edge scrolls the list, then the page, and rests elsewhere', () => {
  const list = scrollingList(), { box, html, root, items, owner, frames } = list
  root.emit('pointerdown', pointer(items[1], 1, 160))
  root.emit('pointermove', pointer(root, 1, 200))
  assert.equal(list.run(5), 1, 'a move away from the edges asks for one frame')
  assert.equal(box.scrollTop, 0)

  root.emit('pointermove', pointer(root, 1, 292))
  assert.equal(list.run(10), 10)
  assert.equal(Math.round(box.scrollTop), 100, 'ten pixels a frame at 20 px into the edge')
  // A display with twice the frames covers the same distance in the same time.
  const before = box.scrollTop, step = [...frames.values()][0]
  frames.clear(); step(1000 + 9 * 1000 / 60 + 1000 / 120)
  assert.equal(Math.round(box.scrollTop - before), 5)

  list.run(1000, 5000)
  assert.equal(box.scrollTop, 1000)
  assert.equal(html.scrollTop, 0, 'the list ends inside the page')
  assert.equal(frames.size, 0, 'nothing is left to scroll')

  // Far past the edge is out of reach, and so is any place once the drag is over.
  root.emit('pointermove', pointer(root, 1, 340)); list.run(5)
  root.emit('pointermove', pointer(root, 1, 104)); list.run(2)
  assert.ok(box.scrollTop < 1000)
  root.emit('pointermove', pointer(root, 1, 105))
  assert.equal(frames.size, 1)
  owner.cancelInteraction()
  assert.equal(frames.size, 0)
  assert.equal([...list.doc.listeners.get('scroll')].length, 0)
  owner.disconnect()
})

test('an edge scrolls once the pointer heads for it', () => {
  const { box, root, items, owner, run } = scrollingList()
  box.scrollTop = 400
  root.emit('pointerdown', pointer(items[10], 1, 108))
  root.emit('pointermove', pointer(root, 1, 114)); run(5)
  assert.equal(box.scrollTop, 400, 'away from the edge')
  root.emit('pointermove', pointer(root, 1, 108)); run(5)
  assert.ok(box.scrollTop < 400, 'back to it')
  owner.disconnect()
})

test('a container inside the area scrolls, and one around it only while the area is hidden behind the edge', () => {
  const columns = scrollingList({ columns: true })
  columns.doc.elementFromPoint = () => columns.items[2]
  columns.root.emit('pointerdown', pointer(columns.items[1], 1, 160))
  columns.root.emit('pointermove', pointer(columns.root, 1, 292)); columns.run(5)
  assert.ok(columns.box.scrollTop > 0)
  // Just below the column the pointer is over the area itself.
  const before = columns.box.scrollTop
  columns.doc.elementFromPoint = () => columns.root
  columns.root.emit('pointermove', pointer(columns.root, 1, 306)); columns.run(5)
  assert.ok(columns.box.scrollTop > before)
  columns.root.emit('pointermove', pointer(columns.root, 1, 594)); columns.run(5)
  assert.equal(columns.html.scrollTop, 0, 'the whole area is on the page')
  columns.root.getBoundingClientRect = () => ({ left: 0, right: 100, top: 100, bottom: 900 - columns.html.scrollTop, width: 100, height: 800 - columns.html.scrollTop })
  Object.assign(columns.root, { scrollHeight: 0 })
  columns.root.emit('pointermove', pointer(columns.root, 1, 595)); columns.run(1000)
  assert.ok(Math.abs(columns.html.scrollTop - 300) <= 12, `the page stopped at ${columns.html.scrollTop}`)
  columns.owner.disconnect()
})

test('the drop place follows a scroll during a drag, and edgeScroll false leaves the edges alone', () => {
  const { doc, box, html, root, items, owner, frames } = scrollingList({ options: { edgeScroll: false } })
  root.emit('pointerdown', pointer(items[0], 1, 110))
  doc.elementFromPoint = () => items[2 + box.scrollTop / 40]
  root.emit('pointermove', pointer(items[2], 1, 295))
  assert.equal(frames.size, 0)
  const target = () => owner.getInteractionSnapshot().target
  const before = target()
  box.scrollTop = 400
  doc.emit('scroll', { target: new FakeElement() })
  assert.deepEqual(target(), before, 'something else scrolled')
  doc.emit('scroll', { target: box })
  assert.notDeepEqual(target(), before)
  const inner = target()
  box.scrollTop = 800
  doc.emit('scroll', { target: html })
  assert.notDeepEqual(target(), inner, 'the page scrolled')
  owner.disconnect()
})

test('a scroll inside a shadow tree is heard there, and one around it in the document', () => {
  const list = scrollingList({ options: { edgeScroll: false }, shadow: true }), { doc, shadow, box, html, root, items, owner } = list
  root.emit('pointerdown', pointer(items[0], 1, 110))
  root.emit('pointermove', pointer(root, 1, 295))
  const target = () => owner.getInteractionSnapshot().target.beforeID
  assert.equal(target(), 'r5')
  // A scroll event stays in the tree of what scrolls.
  box.scrollTop = 400
  shadow.emit('scroll', { target: box })
  assert.equal(target(), 'r15')
  box.scrollTop = 800
  doc.emit('scroll', { target: new FakeElement() })
  assert.equal(target(), 'r15', 'something else scrolled')
  doc.emit('scroll', { target: html })
  assert.equal(target(), 'r25', 'the page scrolled')
  owner.cancelInteraction()
  for (const tree of [doc, shadow]) assert.equal(tree.listeners.get('scroll').size, 0)
  owner.disconnect()
})

test('preview callbacks can retire or reject an interaction without publishing an order', () => {
  const root = new FakeElement(), a = new FakeElement(), b = new FakeElement(40); a.parentElement=root;b.parentElement=root
  let owner, proposals=0
  owner=createReorder({root,ids:['a','b'],onOrderChange:()=>{proposals++},onInteractionChange:change=>{if(change.type==='preview')owner.disconnect()}})
  owner.setItemAttributes(a,'a');owner.setItemAttributes(b,'b')
  root.emit('pointerdown',pointer(a,5,0));root.emit('pointermove',pointer(b,5,55))
  assert.equal(root.capture,null); assert.equal(proposals,0); assert.equal(owner.getPreviewState().ok,false)
})

class FakeElement {
  attributes = new Map()
  dataset = {}
  listeners = new Map()
  tabIndex = -1
  focused = false
  interactive = false
  containsReads = 0
  parentReads = 0
  parent = null
  get parentElement() { this.parentReads += 1; return this.parent }
  set parentElement(parent) { this.parent = parent }
  constructor(top = 0) { this.top = top }
  setAttribute(name, value) { this.attributes.set(name, value) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  hasAttribute(name) { return this.attributes.has(name) }
  matches() { return this.interactive }
  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type, event) { for (const listener of this.listeners.get(type) ?? []) listener(event) }
  contains(target) {
    this.containsReads += 1
    for (let current = target; current; current = current.parentElement) if (current === this) return true
    return false
  }
  getBoundingClientRect() { return { left: 0, top: this.top, width: 100, height: 20 } }
  capture = null
  setPointerCapture(pointerID) { this.capture = pointerID }
  hasPointerCapture(pointerID) { return this.capture === pointerID }
  releasePointerCapture(pointerID) {
    assert.equal(this.capture, pointerID)
    this.capture = null
  }
  focus() { this.focused = true }
}
