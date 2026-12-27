/* One name for one meaning, over every component that the package publishes. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { componentMembers } from './published.types.mjs'

const components = [...componentMembers()]
const having = (...names) => components.filter(([, members]) => names.some(name => members.has(name))).map(([name]) => name)

test('what a component tells as an update can also be given to it', () => {
  const lone = components.flatMap(([name, members]) => [...members.keys()]
    .filter(member => member.startsWith('onUpdate:') && !members.has(member.slice('onUpdate:'.length)))
    .map(member => `${name} ${member}`))
  // An event that only tells what happened is named after the change, as `statusChange` is.
  assert.deepEqual(lone, [])
})

test('the first value of a model is its `defaultValue`', () => {
  assert.deepEqual(having('defaultModelValue'), [])
  assert.deepEqual(components.filter(([, members]) => members.has('defaultValue') && !members.has('modelValue')).map(([name]) => name), [])
})

test('the item where the person is has one model', () => {
  const names = ['highlightedValue', 'defaultHighlightedValue', 'onUpdate:highlightedValue']
  const some = having(...names)
  assert.ok(some.includes('Select') && some.includes('Listbox') && some.includes('TreeView') && some.includes('Tabs'))
  // The commands of a menu start at one of them and are then left to the person.
  const started = components.filter(([, members]) => members.has(names[1]) && !members.has(names[0]) && !members.has(names[2])).map(([name]) => name)
  assert.deepEqual(started, ['ContextMenu', 'Menu', 'MenuButton', 'Menubar', 'NavigationMenu'])
  assert.deepEqual(some.filter(name => !started.includes(name)), components.filter(([, members]) => names.every(name => members.has(name))).map(([name]) => name))
  assert.deepEqual(having('onHighlight', 'highlighted', 'activeValue', 'onUpdate:activeValue'), [])
})

test('how many items can be chosen is the selection mode', () => {
  for (const [name, members] of components) {
    const mode = members.get('selectionMode')
    if (mode !== undefined) assert.deepEqual(mode.values.filter(value => !['none', 'single', 'multiple'].includes(value)), [], name)
  }
  // A file input is the one of the browser, whose attribute has this name.
  assert.deepEqual(having('multiple'), ['FileInput'])
})

test('open branches, the text that a person types and a run command have one name each', () => {
  assert.deepEqual(having('expandedValue', 'defaultExpandedValue', 'openValues'), [])
  assert.deepEqual(components.filter(([, members]) => members.get('query')?.text).map(([name]) => name), [], 'typed text is the inputValue')
  assert.deepEqual(having('onSelect', 'onRun', 'onExecute'), [], 'a command is invoked')
})
