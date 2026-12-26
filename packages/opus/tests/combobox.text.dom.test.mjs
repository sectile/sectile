/* The field of a combobox: which text it shows, what that text searches, and what its clear button takes away */
import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/combobox' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLTextAreaElement: window.HTMLTextAreaElement,
  HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h, shallowReactive, shallowRef } = await import('vue')
const { Combobox, TextField, TreeSelect } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 30))
const options = [{ value: 'seoul', label: '서울' }, { value: 'busan', label: '부산' }, { value: 'sokcho', label: '속초' }]

/** A combobox in a form, with an owner of the values named in `owned` and a record of what the control tells. */
async function mount(t, initial, owned = []) {
  const container = document.createElement('div'), props = shallowReactive({ options, label: 'City', portal: false, position: false, ...initial })
  const root = shallowRef(), told = []
  const listeners = Object.fromEntries(['modelValue', 'inputValue', 'search'].map(name => [name === 'search' ? 'onSearch' : `onUpdate:${name}`, value => {
    told.push([name, value])
    if (owned.includes(name)) props[name] = value
  }]))
  document.body.append(container)
  const app = createApp({ render: () => h('form', null, h(Combobox, { ref: root, ...props, ...listeners })) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const input = () => container.querySelector('[role="combobox"]')
  return {
    props, root, input, form: container.querySelector('form'),
    heard: () => told.splice(0),
    /** Presses the clear button, which keeps its place in the field while there is nothing to clear. */
    async clear() { await this.click(container.querySelector('.opus-clear-button')) },
    clears: () => !container.querySelector('.opus-clear-button').classList.contains('opus-clear-button--hidden'),
    shown: () => [...container.querySelectorAll('[role="option"]')].map(option => option.textContent.trim()),
    option: label => [...container.querySelectorAll('[role="option"]')].find(option => option.textContent.trim() === label),
    selected: () => container.querySelector('[role="option"][aria-selected="true"]')?.textContent.trim(),
    async write(text) {
      input().focus()
      input().value = text
      input().dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }))
      await settle()
    },
    async press(key) { input().dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); await settle() },
    async click(element) {
      element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, button: 0 }))
      await settle()
    },
  }
}

test('a stored value shows its label, whoever holds it and whenever its option comes', async t => {
  const own = await mount(t, { defaultValue: 'busan' }), held = await mount(t, { modelValue: 'busan' })
  assert.deepEqual([own.input().value, held.input().value], ['부산', '부산'])
  held.props.modelValue = 'seoul'; await settle(); assert.equal(held.input().value, '서울')
  held.props.modelValue = null; await settle(); assert.equal(held.input().value, '')
  const late = await mount(t, { modelValue: 'busan', options: [] }); assert.equal(late.input().value, '')
  late.props.options = options; await settle(); assert.equal(late.input().value, '부산')
  // An owner of the text writes it by itself.
  assert.equal((await mount(t, { modelValue: 'busan', inputValue: '' })).input().value, '')
  assert.equal((await mount(t, { modelValue: 'busan', defaultInputValue: '부' })).input().value, '부')
})

test('a label typed in full still searches, and so Enter takes the option in view', async t => {
  const field = await mount(t, { defaultValue: 'seoul', options: [...options, { value: 'seoulland', label: '서울랜드' }] })
  await field.press('ArrowDown'); assert.equal(field.shown().length, 4, 'nothing is searched while the text names the value')
  await field.write('서'); await field.write('서울'); assert.deepEqual(field.shown(), ['서울', '서울랜드'])
  await field.press('Enter'); assert.deepEqual([field.input().value, field.selected()], ['서울', '서울'])
})

test('a pick stays when the next answer of a remote search no longer holds it', async t => {
  const field = await mount(t, { matches: false }, ['modelValue'])
  await field.write('부'); assert.deepEqual(field.heard(), [['inputValue', '부'], ['search', '부']])
  field.props.options = [options[1]]; await settle(); await field.press('Enter')
  assert.deepEqual([field.input().value, field.heard()], ['부산', [['modelValue', 'busan'], ['inputValue', '부산'], ['search', '']]])
  field.props.options = []; await settle()
  assert.deepEqual([field.input().value, field.props.modelValue, field.heard()], ['부산', 'busan', []])
})

test('a disabled option is passed by keys and cannot be taken', async t => {
  const field = await mount(t, { options: [{ ...options[0], disabled: true }, ...options.slice(1)] })
  await field.press('ArrowDown'); assert.equal(field.option('서울').getAttribute('aria-disabled'), 'true')
  assert.equal(field.input().getAttribute('aria-activedescendant'), field.option('부산').id)
  await field.click(field.option('서울')); assert.equal(field.input().value, '')
  await field.click(field.option('부산')); assert.equal(field.input().value, '부산')
})

test('the clear button takes the value and the text together', async t => {
  for (const owned of [[], ['modelValue'], ['inputValue'], ['modelValue', 'inputValue']]) {
    const field = await mount(t, {
      clearable: true, clearLabel: 'Clear', ...(owned.includes('modelValue') ? { modelValue: 'busan' } : { defaultValue: 'busan' }),
      ...(owned.includes('inputValue') ? { inputValue: '부산' } : {}),
    }, owned)
    const context = owned.join(), clear = async () => { await field.clear(); return [field.input().value, field.heard(), field.clears()] }
    assert.equal(field.clears(), true, context)
    assert.deepEqual(await clear(), ['', [['modelValue', null], ['inputValue', '']], false], context)
    await field.write('속'); assert.equal(field.clears(), true, context); field.heard()
    assert.deepEqual(await clear(), ['', [['inputValue', ''], ['search', '']], false], context)
  }
  const kept = await mount(t, { clearable: true, clearLabel: 'Clear', modelValue: 'busan' })
  await kept.clear(); assert.deepEqual([kept.input().value, kept.heard()], ['부산', [['modelValue', null]]], 'a value that its owner keeps keeps its name')
  const locked = await mount(t, { clearable: true, clearLabel: 'Clear', defaultValue: 'busan', readonly: true })
  assert.deepEqual([locked.clears(), locked.root.value.clear(), locked.input().value], [false, false, '부산'])
})

test('a text that a person deletes takes the value with it, and leaves nothing to clear', async t => {
  for (const owned of [[], ['modelValue'], ['inputValue'], ['modelValue', 'inputValue']]) {
    const field = await mount(t, {
      clearable: true, clearLabel: 'Clear', ...(owned.includes('modelValue') ? { modelValue: 'busan' } : { defaultValue: 'busan' }),
      ...(owned.includes('inputValue') ? { inputValue: '부산' } : {}),
    }, owned)
    await field.write('부'); assert.deepEqual([field.selected(), field.clears()], ['부산', true], owned.join()); field.heard()
    await field.write('')
    assert.deepEqual([field.input().value, field.selected(), field.clears(), field.shown().length], ['', undefined, false, 3], owned.join())
    assert.deepEqual(field.heard(), [['modelValue', null], ['inputValue', ''], ['search', '']], owned.join())
  }
})

test('an editor of the application gives up the value as the own input does', async t => {
  const container = document.createElement('div'), query = shallowRef('부산'), value = shallowRef('busan')
  document.body.append(container)
  const app = createApp({ render: () => h(Combobox, {
    options, label: 'City', portal: false, position: false, modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next },
    inputValue: query.value, 'onUpdate:inputValue': next => { query.value = next },
  }, { editor: () => h(TextField, { modelValue: query.value, 'onUpdate:modelValue': next => { query.value = next } }) }) })
  app.mount(container); t.after(() => { app.unmount(); container.remove() }); await settle()
  const input = container.querySelector('[role="combobox"]')
  const write = async text => {
    input.value = text; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' })); await settle()
  }
  await write('부'); assert.deepEqual([value.value, query.value], ['busan', '부'])
  await write(''); assert.deepEqual([value.value, query.value, input.value], [null, '', ''])
})

test('a form reset brings back the value and its text, and the clear button with them', async t => {
  const field = await mount(t, { clearable: true, clearLabel: 'Clear', defaultValue: 'busan' })
  await field.clear(); field.form.reset(); await settle()
  assert.deepEqual([field.input().value, field.clears()], ['부산', true])
  const empty = await mount(t, { clearable: true, clearLabel: 'Clear' })
  await empty.write('속'); assert.equal(empty.clears(), true); empty.form.reset(); await settle()
  assert.deepEqual([empty.input().value, empty.clears()], ['', false])
})

test('an owner that starts without a text can hold one later', async t => {
  const field = await mount(t, { modelValue: 'busan', inputValue: undefined }, ['modelValue', 'inputValue']), input = field.input()
  assert.equal(input.value, '부산')
  await field.write('속'); assert.deepEqual([field.props.inputValue, field.input() === input], ['속', true], 'an owner that repeats the text leaves the field alone')
  field.props.inputValue = '서'; await settle(); assert.equal(field.input().value, '서')
  await field.write('서울'); assert.deepEqual([field.input().value, field.props.inputValue], ['서울', '서울'])
})

test('a click opens the tree of a field that can only be read, and none of a disabled one', async t => {
  const nodes = [{ id: 'kr', parentID: null, label: '한국' }, { id: 'jp', parentID: null, label: '일본' }]
  for (const [state, opens] of [[{}, true], [{ readonly: true }, true], [{ disabled: true }, false]]) {
    const container = document.createElement('div'), asked = [], values = []
    document.body.append(container)
    const app = createApp({ render: () => h(TreeSelect, {
      nodes, label: 'Country', portal: false, position: false, defaultValue: ['kr'], ...state,
      'onUpdate:open': open => asked.push(open), 'onUpdate:modelValue': value => values.push(value),
    }) })
    app.mount(container)
    t.after(() => { app.unmount(); container.remove() })
    await settle()
    const input = container.querySelector('[role="combobox"]')
    input.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, button: 0 }))
    await settle()
    assert.deepEqual([asked, input.getAttribute('aria-expanded')], [opens ? [true] : [], String(opens)], JSON.stringify(state))
    if (state.readonly !== true) continue
    container.querySelectorAll('[role="treeitem"]')[1].dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, button: 0 }))
    await settle()
    assert.deepEqual(values, [])
  }
})
