import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/item-slots' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, MouseEvent: window.MouseEvent,
  KeyboardEvent: window.KeyboardEvent, MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, shallowRef } = await import('vue')
const { CheckboxTree, NavigationMenu, Select, Transfer, TreeSelect, TreeView } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 40))

async function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return container
}

/** Records the last state each item's slot received. */
function recorder(key = 'id') {
  const seen = {}
  return { seen, slot: state => { seen[key === 'id' ? state.id : state.option.value] = state; return h('i', 'x') } }
}

const folder = { id: 'folder', parentID: null, label: 'Folder', bytes: 0 }
const first = { id: 'first', parentID: 'folder', label: 'First', bytes: 1 }
const second = { id: 'second', parentID: 'folder', bytes: 2 }
const nodes = [folder, first, second]

for (const [name, component, extra] of [
  ['TreeView', TreeView, { selectionMode: 'single' }],
  ['TreeSelect', TreeSelect, { open: true }],
]) {
  test(`a ${name} item slot receives its node and state`, async t => {
    const { seen, slot } = recorder()
    const value = shallowRef(['first'])
    await mount(t, () => h(component, {
      nodes, label: 'Files', defaultExpandedValues: ['folder'], disabledItems: ['second'], modelValue: value.value, ...extra,
    }, { item: slot }))
    assert.deepEqual(seen.folder, { id: 'folder', label: 'Folder', node: folder, selected: false, disabled: false, expanded: true })
    assert.deepEqual(seen.first, { id: 'first', label: 'First', node: first, selected: true, disabled: false, expanded: false })
    assert.deepEqual(seen.second, { id: 'second', label: 'second', node: second, selected: false, disabled: true, expanded: false })
    assert.equal(seen.first.node, first)

    value.value = []
    await settle()
    assert.equal(seen.first.selected, false)
  })
}

test('a CheckboxTree item slot receives the check state, mixed for a partly checked parent', async t => {
  const { seen, slot } = recorder()
  await mount(t, () => h(CheckboxTree, {
    nodes, label: 'Files', defaultExpandedValues: ['folder'], modelValue: ['first'],
  }, { item: slot }))
  assert.deepEqual(seen.folder, { id: 'folder', label: 'Folder', node: folder, checked: 'mixed', disabled: false, expanded: true })
  assert.deepEqual([seen.first.checked, seen.second.checked], [true, false])
})

for (const controlled of [true, false]) {
  test(`a moved Transfer item keeps the fields of its node ${controlled ? 'with' : 'without'} v-model`, async t => {
    const { seen, slot } = recorder()
    const kim = { id: 'kim', parentID: 'all', email: 'kim@example.com' }
    const lee = { id: 'lee', parentID: 'all', email: 'lee@example.com' }
    const people = shallowRef([{ id: 'all', parentID: null }, { id: 'team', parentID: null }, kim, lee])
    const handle = shallowRef()
    let emitted
    await mount(t, () => h(Transfer, {
      ref: handle, nodes: people.value, sourceID: 'all', targetID: 'team', defaultSourceValue: ['kim'], disabledItems: ['lee'],
      'onUpdate:nodes': next => { emitted = next; if (controlled) people.value = next },
    }, { item: slot }))
    assert.deepEqual(seen.kim, { id: 'kim', side: 'source', node: kim, selected: true, disabled: false })
    assert.deepEqual(seen.lee, { id: 'lee', side: 'source', node: lee, selected: false, disabled: true })

    assert.equal(handle.value.move('source', ['kim']), true)
    await settle()
    const moved = { ...kim, parentID: 'team' }
    assert.deepEqual(emitted.find(node => node.id === 'kim'), moved)
    assert.equal(emitted.find(node => node.id === 'lee'), lee)
    assert.equal(seen.kim.side, 'target')
    assert.deepEqual(seen.kim.node, moved)
  })
}

test('a Select option slot receives its option and state, and added fields stay off the element', async t => {
  const { seen, slot } = recorder('option')
  const options = [{ value: 'a', label: 'A', tint: 'red' }, { value: 'b', label: 'B', tint: 'blue', disabled: true }]
  const container = await mount(t, () => h(Select, {
    options, label: 'State', modelValue: 'a', open: true, portal: false,
  }, { 'option-leading': slot }))
  assert.deepEqual(seen, {
    a: { option: options[0], selected: true, disabled: false },
    b: { option: options[1], selected: false, disabled: true },
  })
  const rows = [...container.querySelectorAll('[role="option"]')]
  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map(row => row.hasAttribute('tint')), [false, false])
})

for (const presentation of ['menu', 'popover']) {
  test(`the NavigationMenu label slot names every top-level item of a ${presentation}`, async t => {
    const open = {}
    const items = [
      { id: 'guides', label: 'Guides', children: [{ id: 'start', label: 'Start', href: '/start' }] },
      { id: 'pricing', label: 'Pricing', href: '/pricing' },
    ]
    const container = await mount(t, () => h(NavigationMenu, { items, presentation, label: 'Site' }, {
      label: state => { open[state.entry.id] = state.open; return h('b', `* ${state.entry.label}`) },
    }))
    assert.deepEqual([...container.querySelectorAll('b')].slice(0, 2).map(node => node.textContent), ['* Guides', '* Pricing'])
    assert.deepEqual(open, { guides: false, pricing: false })

    container.querySelector('button').click()
    await settle()
    assert.deepEqual(open, { guides: true, pricing: false })
  })
}
