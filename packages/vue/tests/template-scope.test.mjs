/* The scoped styles of an application reach the root of a control, also where hidden inputs stand beside it. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, defineComponent, h } from 'vue'
import { templateScope } from '../.verification-dist/primitive.js'

const items = ['a', 'b'], nodes = [{ id: 'a', label: 'Alpha', parentID: null }, { id: 'b', label: 'Beta', parentID: null }]
const label = 'Label'
/** Every root that takes a name, and what it needs to be drawn. */
const roots = {
  CascadeListRoot: { nodes, label, defaultValue: 'a' },
  CascadeSelectRoot: { nodes, label, defaultValue: 'a' },
  CheckboxGroupRoot: { items, label, defaultValue: items },
  CheckboxRoot: { label, defaultValue: true },
  ColorPickerRoot: { label },
  DateRangeFieldRoot: { label },
  DateTimeRangeFieldRoot: { label },
  EditableRoot: { label, defaultValue: 'a' },
  FileInputRoot: { label },
  FormField: { label },
  ListboxRoot: { items, label, defaultValue: 'a' },
  MultiThumbSliderRoot: { label, thumbs: items, min: '0', max: '9', step: '1', defaultValue: ['1', '2'] },
  PinInputRoot: { label, length: 4 },
  RadioGroupRoot: { items, label, defaultValue: 'a' },
  SelectRoot: { items, label, defaultValue: 'a' },
  SliderRoot: { label },
  SwitchRoot: { label, defaultValue: true },
  TagsInputRoot: { label, defaultValue: items },
  TelField: { label },
  TextField: { label },
  TimePickerRoot: { label },
  TimeRangeFieldRoot: { label },
  TransferRoot: { nodes: [{ id: 'l', parentID: null }, { id: 'r', parentID: null }, { id: 'z', parentID: 'l' }], sourceID: 'l', targetID: 'r' },
  TreeSelectRoot: { nodes, label, defaultValue: 'a' },
  WindowSplitterRoot: { label },
}

const { exports } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const library = Object.assign({}, ...await Promise.all(Object.values(exports).filter(target => target.default?.endsWith('.js'))
  .map(target => import(target.default.replace('./dist/', '../.verification-dist/')))))

const scope = 'data-v-application'
/** The start tag with the class of an application whose template has scoped styles. */
async function styled(component, props, wrap = content => content) {
  const Application = defineComponent({ __scopeId: scope, render: () => wrap(h(component, { ...props, class: 'own' }, () => h('i'))) })
  const html = await renderToString(createSSRApp(Application))
  return html.match(/<[^>]*\bclass="(?:[^"]*\s)?own(?:\s[^"]*)?"[^>]*>/)?.[0]
}

test('every root that takes a name is covered', () => {
  const named = Object.entries(library).filter(([name, component]) => /Root$|^\w+Field$/.test(name) && Object.hasOwn(component.props ?? {}, 'name')).map(([name]) => name)
  assert.deepEqual(named.filter(name => !Object.hasOwn(roots, name)), [])
})

test('a class of an application stands on an element with its scope', async () => {
  for (const [name, props] of Object.entries(roots)) for (const submitted of [{}, { name: 'field' }]) {
    const tag = await styled(library[name], { ...props, ...submitted })
    assert.ok(tag, `${name} takes the class`)
    assert.ok(tag.includes(` ${scope}`), `${name}${submitted.name ? ' with a name' : ''}: ${tag}`)
  }
})

test('a root takes the scopes of all the components that it is the whole content of, and of no other', async () => {
  const Several = defineComponent({ inheritAttrs: false, setup: (_, { attrs }) => () => [h('b', { ...attrs, ...templateScope() }), h('input')] })
  const Whole = defineComponent({ __scopeId: 'data-v-whole', render: () => h(Several) })
  const Part = defineComponent({ __scopeId: 'data-v-part', render: () => h('div', [h(Several, { class: 'own' })]) })
  const whole = await styled(Whole, {})
  assert.ok(whole.includes(` ${scope}`) && whole.includes(' data-v-whole'), whole)
  const html = await renderToString(createSSRApp(defineComponent({ __scopeId: scope, render: () => h(Part) })))
  assert.match(html, /<b class="own" data-v-part>/)
})
