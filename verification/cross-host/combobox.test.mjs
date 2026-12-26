import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createComboboxController as createDOMComboboxController } from '@sectile/dom/combobox'
import { createComboboxController as createTerminalComboboxController } from '@sectile/terminal/combobox'
import { createPropertyRandom } from '../support/property.mjs'

const ITEMS = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }, { id: 'c', label: 'Alpine' }]
const KEYS = [['ArrowDown', 'down'], ['ArrowUp', 'up'], ['Enter', 'enter'], ['Escape', 'escape']]
const matches = (label, query) => label.toLowerCase().startsWith(query.toLowerCase())

test('a DOM and a terminal combobox say and hold the same through typing, keys, candidates and settings', () => {
  const random = createPropertyRandom(0xC0B0), told = { DOM: [], terminal: [] }
  const listen = (to) => Object.fromEntries(['onValueChange', 'onOpenChange', 'onHighlightedValueChange', 'onInputStateChange', 'onSearch', 'onAccept'].map((name) =>
    [name, (news) => to.push([name, name === 'onInputStateChange' ? news.value.snapshot.text : news?.value === undefined ? news : news.value])]))
  const policies = { matches, boundary: 'wrap' }
  const DOM = unwrap(createDOMComboboxController({ items: ITEMS, policies, ...listen(told.DOM) }))
  const terminal = unwrap(createTerminalComboboxController({ items: ITEMS, policies, ...listen(told.terminal) }))
  const lists = [ITEMS, ITEMS.slice(1), [...ITEMS].reverse(), []], seen = new Set()
  for (let step = 0; step < 20_000; step += 1) {
    const kind = random.int(0, 10), length = DOM.getSnapshot().state.text.snapshot.text.length
    let left, right
    if (kind < 3) {
      const text = random.pick(['al', 'be', 'Alpha', '', 'x']), edit = { startCodeUnitOffset: 0, endCodeUnitOffset: length, selection: selection(text.length) }
      left = DOM.handleTextInput({ type: 'beforeinput', inputType: 'insertReplacementText', data: text, ...edit })
      right = terminal.handleTextInput({ type: 'replace', text, ...edit })
    } else if (kind < 8) {
      const [key, name] = random.pick(KEYS)
      left = DOM.handleKeyboardInput({ key }); right = terminal.handleKeyboardInput({ key: name })
    } else if (kind === 8) {
      const event = random.pick(['open', 'toggle', 'clear', ...ITEMS.map(({ id }) => ({ type: 'accept', id }))])
      left = DOM.handleEvent(event); right = terminal.handleEvent(event)
    } else {
      const configuration = { items: random.pick(lists), policies, readOnly: random.int(0, 8) === 0 }
      assert.deepEqual([DOM, terminal].map((controller) => controller.configure(configuration).ok), [true, true])
    }
    const where = `step ${step}`
    if (left !== undefined) assert.deepEqual(resultOf(left), resultOf(right), where)
    assert.deepEqual(DOM.getSnapshot(), terminal.getSnapshot(), where)
    assert.deepEqual(told.DOM.splice(0), told.terminal.splice(0), where)
    seen.add(JSON.stringify(DOM.getSnapshot().state))
  }
  assert.ok(seen.size > 60, `${seen.size} states`)
})

function resultOf(result) {
  return result.ok ? result.commands.map(({ id }) => id ?? null) : result.error.code.replace(/^unsupported-(dom|terminal)-/, 'unsupported-')
}

function selection(offset) {
  return { anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset }
}
