import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'
const browserWindow = createTestWindow({ url: 'http://localhost/' })
for (const name of ['window', 'document']) globalThis[name] = name === 'window' ? browserWindow : browserWindow.document
for (const name of ['Node','Element','HTMLElement','HTMLInputElement','HTMLSelectElement','HTMLFormElement','HTMLButtonElement','SVGElement','Event','MouseEvent','KeyboardEvent','MutationObserver','FormData']) globalThis[name] = browserWindow[name]
const { createApp, createSSRApp, h, nextTick, shallowRef, KeepAlive } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { TreeSelectRoot: Root, TreeSelectInput: Input, TreeSelectContent: Content, TreeSelectItem: Item, TreeSelectGroup: Group, TreeSelectDisclosure: Disclosure, TreeSelectValue: Value } = await import('../.verification-dist/tree-select.js')
const { HostProvider } = await import('../.verification-dist/host-provider.js')
const { FormRoot, FormField, FormLabel } = await import('../.verification-dist/form.js')
const nodes = [{ id: 'root', parentID: null }, { id: 'a', parentID: 'root' }, { id: 'b', parentID: 'root' }]
const rows = () => [h(Item, { value: 'root' }, () => [h(Disclosure, { for: 'root', as: 'button' }, () => 'Expand'), 'Root']),
  h(Group, { for: 'root' }, () => [h(Item, { value: 'a' }, () => 'A'), h(Item, { value: 'b' }, () => 'B')])]
const parts = () => [h(Input), h(Content, null, { default: rows })]
const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
const row = (host, id) => host.querySelector(`[data-sectile-tree-select-item="${id}"]`)
const click = node => node.dispatchEvent(new MouseEvent('click', { bubbles: true }))
function mount(render) { const host = document.createElement('div'); document.body.append(host); const app = createApp({ render }); app.mount(host); return { host, app, close() { app.unmount(); host.remove() } } }

test('TreeSelect hydrates the accepted label without overwriting an adopted search input', async () => {
  let calls = 0
  const labels = selected => { calls++; return selected[0] === 'a' ? '<Oak>' : 'Birch' }
  const render = () => h('form', null, [h(Root, { nodes, defaultValue: ['a'], defaultInputValue: 'search', matches: ['a', 'b'],
    defaultExpandedValues: ['root'], selectedLabel: labels, position: false, name: 'tree', label: 'Tree',
  }, () => [h(Value, { id: 'selection' }), h(Input, { asChild: true, 'aria-describedby': 'hint selection' }, () => h('input')),
    h('span', { id: 'hint' }, 'Search trees'), h(Content, null, { default: rows })])])
  const host = document.createElement('div')
  host.innerHTML = await renderToString(createSSRApp({ render }))
  document.body.append(host)
  const input = host.querySelector('input'), label = host.querySelector('#selection')
  const app = createSSRApp({ render })
  try {
    assert.equal(label.textContent, '<Oak>')
    assert.equal(label.hidden, false)
    app.mount(host)
    await drain()
    assert.equal(host.querySelector('input'), input)
    assert.equal(input.value, 'search')
    assert.equal(input.getAttribute('aria-describedby'), 'hint selection')
    assert.equal(input.getAttribute('aria-label'), 'Tree')
    input.focus()
    await drain()
    assert.equal(label.hidden, true)
    input.setSelectionRange(2, 2)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(input.getAttribute('aria-expanded'), 'true')
    click(row(host, 'b'))
    await drain()
    assert.equal(document.activeElement, input)
    assert.equal(input.value, 'search')
    assert.equal(input.selectionStart, 2)
    assert.equal(label.textContent, 'Birch')
    assert.equal(label.hidden, false)
    assert.equal(new FormData(host.querySelector('form')).get('tree'), 'b')
    const selectedCalls = calls
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await drain()
    assert.equal(label.hidden, true)
    input.dispatchEvent(new Event('compositionstart', { bubbles: true }))
    input.blur()
    await drain()
    assert.equal(label.hidden, true)
    input.dispatchEvent(new Event('compositionend', { bubbles: true }))
    await drain()
    assert.equal(label.hidden, false)
    assert.equal(calls, selectedCalls)
  } finally { app.unmount(); host.remove() }
})

test('TreeSelect SSR projects initial hierarchy and selected form IDs without running search transport', async () => {
  let searched = 0
  const html = await renderToString(createSSRApp({ render: () => h(Root, { nodes, defaultValue: ['a'], defaultInputValue: 'delivery', matches: ['a'],
    defaultExpandedValues: ['root'], defaultHighlightedValue: 'a', defaultOpen: true, name: 'delivery', label: 'Deliveries', onSearch() { searched++ } }, { default: parts }) }))
  const template = document.createElement('template'); template.innerHTML = html
  const input = template.content.querySelector('input'), popup = template.content.querySelector('[data-part="content"]'), select = template.content.querySelector('select')
  assert.equal(input.getAttribute('role'), 'combobox'); assert.equal(input.getAttribute('aria-haspopup'), 'tree'); assert.equal(input.getAttribute('name'), null)
  assert.equal(input.getAttribute('aria-controls'), null, 'a reference waits for the mounted popup'); assert.ok(popup.id); assert.equal(popup.getAttribute('role'), 'tree')
  assert.equal(input.getAttribute('aria-activedescendant'), template.content.querySelector('[data-sectile-tree-select-item="a"]').id)
  assert.equal(template.content.querySelector('[data-sectile-tree-select-item="a"]').getAttribute('aria-selected'), 'true')
  assert.equal(select.name, 'delivery'); assert.equal(select.querySelector('option[value="a"]').hasAttribute('selected'), true); assert.equal(searched, 0)
})
test('TreeSelect keeps controlled selection proposals separate from accepted rows and native submission', async () => {
  const value = shallowRef(['a']), proposed = []
  const mounted = mount(() => h('form', null, [h(Root, { nodes, modelValue: value.value, selectionMode: 'multiple', name: 'delivery', position: false,
    defaultExpandedValues: ['root'], defaultOpen: true, 'onUpdate:modelValue': next => proposed.push(next) }, { default: parts })]))
  try {
    await drain(); click(row(mounted.host, 'b')); await drain(); assert.deepEqual(proposed, [['a','b']])
    assert.equal(row(mounted.host, 'b').getAttribute('aria-selected'), 'false'); assert.deepEqual(new FormData(mounted.host.querySelector('form')).getAll('delivery'), ['a'])
    value.value = proposed[0]; await drain(); assert.equal(row(mounted.host, 'b').getAttribute('aria-selected'), 'true')
    assert.deepEqual([...mounted.host.querySelector('select').selectedOptions].map(option => option.value), ['a','b'])
    assert.equal(mounted.host.querySelectorAll('[name="delivery"]').length, 1)
  } finally { mounted.close() }
})
test('TreeSelect opens its popup when the user types a query', async () => {
  const opens = []
  const mounted = mount(() => h(Root, { nodes, position: false, defaultExpandedValues: ['root'], 'onUpdate:open': open => opens.push(open) }, { default: parts }))
  try {
    await drain(); const input = mounted.host.querySelector('input'); input.focus()
    assert.equal(input.getAttribute('aria-expanded'), 'false')
    input.value = 'a'; input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.deepEqual(opens, [true]); assert.equal(input.getAttribute('aria-expanded'), 'true')
  } finally { mounted.close() }
})
test('TreeSelect controlled queries only search on acceptance and stale response props cannot block later control updates', async () => {
  const query = shallowRef(''), response = shallowRef(), searches = [], proposals = [], root = shallowRef()
  let state
  const mounted = mount(() => h(Root, { ref: root, nodes, inputValue: query.value, results: response.value, position: false, defaultOpen: true,
    defaultValue: ['a'], defaultExpandedValues: ['root'], 'onUpdate:inputValue': next => proposals.push(next), onSearch: request => searches.push(request) }, { default: current => { state = current; return parts() } }))
  try {
    await drain(); const input = mounted.host.querySelector('input'); input.focus(); input.value = 'delivery'; input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.deepEqual(proposals, ['delivery']); assert.equal(searches.length, 0); assert.equal(input.value, '')
    query.value = 'delivery'; await drain(); assert.equal(searches.length, 1)
    response.value = { request: searches[0], results: ['b'] }; await drain(); assert.equal(row(mounted.host, 'a').hidden, true); assert.equal(row(mounted.host, 'b').hidden, false)
    assert.deepEqual(state.getChildren(null), ['root']); assert.deepEqual(state.getChildren('root'), ['b']); assert.equal(state.isBranch('root'), true)
    query.value = 'next'; await drain(); assert.equal(searches.length, 2); assert.equal(input.value, 'next')
    assert.equal(root.value.resolveSearch(searches[0], ['a']), false); assert.equal(root.value.resolveSearch(searches[1], ['b']), true); await drain()
    assert.equal(row(mounted.host, 'a').getAttribute('aria-selected'), 'true', 'filtering never discards selected IDs')
    assert.equal(document.activeElement, input, 'async results never focus a popup row')
  } finally { mounted.close() }
})
test('TreeSelect settles native controlled query proposals with only the final accepted correction', async () => {
  for (const accept of ['accept','refuse','transform']) {
    const query=shallowRef(''), proposals=[]
    const mounted=mount(()=>h(Root,{nodes,inputValue:query.value,position:false,'onUpdate:inputValue':next=>{
      proposals.push(next); if(accept!=='refuse') query.value=accept==='transform'?next.toUpperCase():next
    }},{default:parts}))
    try {
      await drain(); const input=mounted.host.querySelector('input'), writes=[]
      const property=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')
      Object.defineProperty(input,'value',{get(){return property.get.call(this)},set(value){writes.push(value);property.set.call(this,value)}})
      input.value='abc';writes.length=0;input.dispatchEvent(new Event('input',{bubbles:true}))
      assert.deepEqual(writes,[]);await drain()
      assert.deepEqual(proposals,['abc']);assert.deepEqual(writes,accept==='accept'?[]:[accept==='refuse'?'':'ABC'])
      assert.equal(input.value,query.value)
    } finally {mounted.close()}
  }
})

test('TreeSelect keeps a live IME composition through unrelated Vue updates and emits one committed query', async () => {
  const title = shallowRef('first'), searches = []
  const mounted = mount(() => h(Root, { nodes, title: title.value, position: false, onSearch: request => searches.push(request) }, { default: parts }))
  try {
    await drain(); const input = mounted.host.querySelector('input'); input.dispatchEvent(new Event('compositionstart', { bubbles: true })); input.value = '가'
    input.dispatchEvent(new Event('input', { bubbles: true })); title.value = 'second'; await drain(); assert.equal(input.value, '가'); assert.equal(searches.length, 0)
    input.dispatchEvent(new Event('compositionend', { bubbles: true })); input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.equal(searches.length, 1); assert.equal(searches[0].query, '가')
  } finally { mounted.close() }
})
test('TreeSelect leaves a composition alone while its nodes change, and goes on with the last nodes that fit together', async () => {
  const domain=shallowRef(nodes), query=shallowRef(''), proposals=[]
  const mounted=mount(()=>h(Root,{nodes:domain.value,inputValue:query.value,position:false,'onUpdate:inputValue':next=>{proposals.push(next);query.value=next}},{default:parts}))
  const errors=[];mounted.app.config.errorHandler=error=>errors.push(error)
  try {
    await drain();const input=mounted.host.querySelector('input'),writes=[]
    const property=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')
    Object.defineProperty(input,'value',{get(){return property.get.call(this)},set(value){writes.push(value);property.set.call(this,value)}})
    input.focus();input.dispatchEvent(new Event('compositionstart',{bubbles:true}));input.value='한글';writes.length=0
    input.dispatchEvent(new Event('input',{bubbles:true}));domain.value=[...nodes,{id:'extra',parentID:null}];await drain()
    assert.equal(mounted.host.querySelector('input'),input);assert.equal(input.value,'한글');assert.deepEqual(writes,[]);assert.deepEqual(proposals,[])
    input.dispatchEvent(new Event('compositionend',{bubbles:true}));input.dispatchEvent(new Event('input',{bubbles:true}))
    await drain();await new Promise(resolve=>setTimeout(resolve,0));await drain()
    assert.equal(mounted.host.querySelector('input'),input);assert.equal(document.activeElement,input);assert.equal(query.value,'한글');assert.deepEqual(proposals,['한글']);assert.deepEqual(writes,[])
    input.dispatchEvent(new Event('compositionstart',{bubbles:true}));input.value='한글다';writes.length=0
    input.dispatchEvent(new Event('input',{bubbles:true}));domain.value=[{id:'orphan',parentID:'missing'}];await drain()
    assert.deepEqual(errors.map(({message})=>message),['Every non-root parent must exist.']);assert.equal(input.value,'한글다');assert.deepEqual(writes,[])
    input.dispatchEvent(new Event('compositionend',{bubbles:true}));await drain();await new Promise(resolve=>setTimeout(resolve,0));await drain()
    assert.equal(errors.length,1);assert.equal(input.value,'한글다');assert.equal(query.value,'한글다');assert.deepEqual(writes,[])
    domain.value=nodes;await drain();assert.equal(mounted.host.querySelector('input'),input);assert.equal(input.value,'한글다');assert.equal(errors.length,1)
    input.dispatchEvent(new Event('compositionstart',{bubbles:true}));input.value='한글다라';writes.length=0;proposals.length=0
    domain.value=[...nodes,{id:'extra',parentID:null}];await drain();mounted.app.unmount()
    input.dispatchEvent(new Event('compositionend',{bubbles:true}));await drain();await new Promise(resolve=>setTimeout(resolve,0))
    assert.deepEqual([writes,proposals],[[],[]],'an input that has left says nothing')
  } finally {if(mounted.host.hasChildNodes())mounted.app.unmount();mounted.host.remove()}
})
test('TreeSelect keeps its request while nodes, content and Host change, and takes a later answer to it', async () => {
  const domain = shallowRef(nodes), active = shallowRef(true), contentKey = shallowRef(0), root = shallowRef(), requests = []
  const mounted = mount(() => h(HostProvider, { active: active.value }, () => h(Root, { ref: root, nodes: domain.value, defaultInputValue: 'delivery', position: false,
    onSearch: request => requests.push(request) }, { default: () => [h(Input), h(Content, { key: contentKey.value }, { default: () => domain.value.map(node => h(Item, { value: node.id, key: node.id }, () => node.id)) })] })))
  try {
    await drain(); assert.equal(requests.length, 1); assert.equal(root.value.resolveSearch(requests[0], ['a']), true); await drain()
    active.value = false; await drain(); active.value = true; await drain(); contentKey.value++; await drain(); assert.equal(requests.length, 1)
    const shown = () => domain.value.map(({ id }) => id).filter(id => !row(mounted.host, id).hidden)
    assert.deepEqual(shown(), ['root', 'a'])
    domain.value = [...nodes, { id: 'other', parentID: null }]; await drain()
    assert.equal(requests.length, 1, 'new nodes ask for nothing'); assert.deepEqual(shown(), ['root', 'a'], 'and the answer stays')
    assert.equal(root.value.resolveSearch(requests[0], ['other']), true); await drain(); assert.deepEqual(shown(), ['other'])
    assert.equal(root.value.resolveSearch({ query: 'delivery', revision: 99 }, ['a']), false); assert.deepEqual(shown(), ['other'])
  } finally { mounted.close() }
})
test('TreeSelect searches once however often its owner renders, also while the owner holds where the person is', async () => {
  const requests = [], highlighted = shallowRef(null), renders = shallowRef(0)
  let state
  const mounted = mount(() => h(Root, { 'data-renders': renders.value, nodes: nodes.map(node => ({ ...node })), disabledItems: ['b'], policies: { selectable: () => true },
    highlightedValue: highlighted.value, 'onUpdate:highlightedValue': next => { highlighted.value = next; renders.value++ },
    position: false, onSearch: request => { requests.push(request); renders.value++ } }, { default: current => { state = current; return parts() } }))
  try {
    await drain(); const input = mounted.host.querySelector('input'); input.focus()
    input.value = 'a'; input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.deepEqual(requests.map(({ query }) => query), ['a']); assert.equal(state.pending, true)
    for (let turn = 0; turn < 3; turn++) { renders.value++; await drain() }
    assert.equal(requests.length, 1)
  } finally { mounted.close() }
})
test('TreeSelect asks for nothing while its owner says what matches, and an answer may come before its nodes', async () => {
  for (const controlled of [false, true]) {
    const domain = shallowRef(nodes), query = shallowRef(''), requests = []
    let state
    const mounted = mount(() => h(Root, { nodes: domain.value, position: false, defaultOpen: true, ...(controlled ? { inputValue: query.value } : {}),
      'onUpdate:inputValue': next => { query.value = next }, matches: domain.value.filter(({ id }) => id.includes(query.value)).map(({ id }) => id),
      onSearch: request => requests.push(request) }, { default: current => { state = current; return parts() } }))
    try {
      await drain(); const input = mounted.host.querySelector('input'); input.focus()
      input.value = 'b'; input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
      assert.deepEqual([state.inputValue, state.pending, state.getChildren('root')], ['b', false, ['b']])
      domain.value = [...nodes, { id: 'bb', parentID: 'root' }]; await drain()
      assert.deepEqual(state.getChildren('root'), ['b', 'bb'], 'nodes that come later are found as well')
      input.value = 'a'; input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
      assert.deepEqual([state.inputValue, state.pending, state.getChildren('root')], ['a', false, ['a']])
      assert.deepEqual(requests, [])
    } finally { mounted.close() }
  }
  const domain = shallowRef(nodes), response = shallowRef()
  let state
  const mounted = mount(() => h(Root, { nodes: domain.value, results: response.value, defaultInputValue: 'late', position: false, defaultOpen: true,
    onSearch: request => { response.value = { request, results: ['a', 'late'] } } }, { default: current => { state = current; return parts() } }))
  try {
    await drain(); assert.deepEqual([state.pending, state.getChildren('root')], [false, ['a']])
    domain.value = [...nodes, { id: 'late', parentID: 'root' }]; await drain()
    assert.deepEqual(state.getChildren('root'), ['a', 'late'])
  } finally { mounted.close() }
})
test('controlled expansion repairs an uncontrolled descendant highlight without host-side cursor rules', async () => {
  const expansion = shallowRef(['root']); let state
  const mounted = mount(() => h(Root, { nodes, expandedValues: expansion.value, defaultHighlightedValue: 'a', defaultOpen: true, position: false }, {
    default: current => { state = current; return parts() },
  }))
  try { await drain(); expansion.value = []; await drain(); assert.equal(state.highlightedValue, 'root'); assert.equal(row(mounted.host, 'root').getAttribute('aria-expanded'), 'false') }
  finally { mounted.close() }
})
test('TreeSelect KeepAlive and Host release Native work without restarting its accepted request', async () => {
  const active = shallowRef(true), visible = shallowRef(true), requests = []
  const listeners = new Map(), add = HTMLElement.prototype.addEventListener, remove = HTMLElement.prototype.removeEventListener
  HTMLElement.prototype.addEventListener = function(type, listener, ...rest) {
    if (this.dataset.scope === 'tree-select' && ['input','content'].includes(this.dataset.part) && ['keydown','focusout','input','compositionstart','compositionend','click','pointerdown'].includes(type)) {
      const owned = listeners.get(this) ?? new Set(); owned.add(listener); listeners.set(this, owned)
    }
    return add.call(this, type, listener, ...rest)
  }
  HTMLElement.prototype.removeEventListener = function(type, listener, ...rest) { listeners.get(this)?.delete(listener); return remove.call(this, type, listener, ...rest) }
  const count = () => [...listeners.values()].reduce((sum, owned) => sum + owned.size, 0)
  let mounted
  try {
    mounted = mount(() => h(HostProvider, { active: active.value }, () => h(KeepAlive, null, { default: () => visible.value ? h(Root, { nodes, defaultInputValue: 'delivery', position: false,
      onSearch: request => requests.push(request) }, { default: parts }) : null })))
    await drain(); const bound = count(); assert.ok(bound > 0); assert.equal(requests.length, 1)
    active.value = false; await drain(); assert.equal(count(), 0)
    active.value = true; await drain(); assert.equal(count(), bound); assert.equal(requests.length, 1)
    visible.value = false; await drain(); assert.equal(count(), 0)
    visible.value = true; await drain(); assert.equal(count(), bound); assert.equal(requests.length, 1)
    mounted.close(); mounted = undefined; assert.equal(count(), 0)
  } finally { mounted?.close(); HTMLElement.prototype.addEventListener = add; HTMLElement.prototype.removeEventListener = remove }
})
test('TreeSelect closes when focus moves away, by Tab or otherwise', async () => {
  const changes = []
  const mounted = mount(() => [h(Root, { nodes, position: false, onOpenChangeRequest: details => { if (!details.open) changes.push(details.reason) } }, { default: parts }),
    h('button', { id: 'after' })])
  try {
    await drain()
    const input = mounted.host.querySelector('input'), after = mounted.host.querySelector('#after')
    const press = (node, key) => node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    input.focus(); press(input, 'ArrowDown'); await drain()
    assert.equal(input.getAttribute('aria-expanded'), 'true')
    after.focus(); await drain()
    assert.equal(input.getAttribute('aria-expanded'), 'false')
    input.focus(); press(input, 'ArrowDown'); await drain()
    assert.equal(input.getAttribute('aria-expanded'), 'true')
    press(input, 'Tab'); after.focus(); await drain()
    assert.equal(input.getAttribute('aria-expanded'), 'false')
    assert.deepEqual(changes, ['focus-leave', 'focus-leave'])
    assert.equal(document.activeElement, after)
  } finally { mounted.close() }
})

test('TreeSelect participates once in Form labels, selected ID submission, defaults and reset', async () => {
  let state
  const mounted = mount(() => h(FormRoot, null, { default: () => h(FormField, { name: 'delivery', required: true }, { default: () => [h(FormLabel, null, () => 'Delivery'),
    h(Root, { nodes, selectionMode: 'multiple', defaultValue: ['a'], defaultOpen: true, defaultExpandedValues: ['root'], position: false }, {
      default: current => { state = current; return parts() },
    })] }) }))
  try {
    await drain(); const form = mounted.host.querySelector('form'), input = mounted.host.querySelector('input'), select = mounted.host.querySelector('select')
    assert.equal(mounted.host.querySelector('label').htmlFor, input.id); assert.equal(select.name, 'delivery'); assert.equal(select.required, true)
    assert.deepEqual(new FormData(form).getAll('delivery'), ['a'])
    click(row(mounted.host, 'b')); await drain(); assert.deepEqual(state.value, ['a','b']); assert.deepEqual([...select.selectedOptions].map(option => option.value), ['a','b'])
    form.reset(); await drain(); assert.deepEqual(state.value, ['a']); assert.deepEqual(new FormData(form).getAll('delivery'), ['a'])
    assert.equal(input.name, ''); assert.equal(mounted.host.querySelectorAll('[name="delivery"]').length, 1)
  } finally { mounted.close() }
})
