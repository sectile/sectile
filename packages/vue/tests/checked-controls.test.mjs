import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h, nextTick, ref } from 'vue'
import { CheckboxRoot } from '../.verification-dist/checkbox.js'
import { DisclosureRoot, DisclosureTrigger } from '../.verification-dist/disclosure.js'
import { SwitchRoot, SwitchThumb } from '../.verification-dist/switch.js'
import { ToggleButton } from '../.verification-dist/toggle-button.js'
import { createHostNode, createTestRenderer } from './renderer.mjs'

test('Vue switch renders persistent thumb semantics and native form state', async () => {
  const app = createSSRApp({
    render: () => h(SwitchRoot, {
      defaultValue: true,
      name: 'notifications',
      value: 'enabled',
      required: true,
    }, {
      default: () => ['Notifications', h(SwitchThumb, { class: 'thumb' })],
    }),
  })
  const html = await renderToString(app)
  assert.match(html, /role="switch"/)
  assert.match(html, /aria-checked="true"/)
  assert.match(html, /data-scope="switch"/)
  assert.match(html, /data-part="thumb"/)
  assert.match(html, /name="notifications"/)
  assert.match(html, /value="enabled"/)
})

test('Vue switch follows controlled v-model ownership', async () => {
  const renderer = createTestRenderer()
  const value = ref(false)
  const app = renderer.createApp({
    render: () => h(SwitchRoot, {
      modelValue: value.value,
      'onUpdate:modelValue': (next) => { value.value = next },
    }, () => 'Notifications'),
  })
  const container = createHostNode('root')
  app.mount(container)
  const button = container.children[0]
  button.props.onClick({ defaultPrevented: false })
  await nextTick()
  assert.equal(value.value, true)
  assert.equal(button.props['aria-checked'], 'true')
})

for (const [name, control, attribute] of [
  ['checkbox', (props) => h(CheckboxRoot, props), 'aria-checked'],
  ['switch', (props) => h(SwitchRoot, props), 'aria-checked'],
  ['toggle button', (props) => h(ToggleButton, props), 'aria-pressed'],
  ['disclosure', (props) => h(DisclosureRoot, props, () => h(DisclosureTrigger)), 'aria-expanded'],
]) test(`Vue ${name} keeps its value while it is disabled, and asks its owner once for each change`, async () => {
  for (const [bound, blocked] of [[false, 'disabled'], [false, 'readonly'], [true, 'disabled']]) {
    const told = [], locked = ref(false)
    const app = createTestRenderer().createApp({ render: () => control({
      ...(bound ? { modelValue: false } : {}), [blocked]: locked.value, 'onUpdate:modelValue': (next) => { told.push(next) },
    }) })
    const container = createHostNode('root')
    app.mount(container)
    const find = (node) => node.props?.onClick ? node : (node.children ?? []).map(find).find(Boolean)
    const press = async () => {
      find(container).props.onClick({ defaultPrevented: false, currentTarget: null })
      await nextTick()
      return find(container).props[attribute]
    }
    assert.equal(await press(), bound ? 'false' : 'true')
    locked.value = true
    await nextTick()
    assert.equal(await press(), bound ? 'false' : 'true')
    assert.deepEqual(told, [true])
    locked.value = false
    await nextTick()
    assert.equal(await press(), 'false')
    assert.deepEqual(told, [true, bound])
    app.unmount()
  }
})

test('Vue toggle button exposes pressed state and read-only interaction', async () => {
  const renderer = createTestRenderer()
  const app = renderer.createApp({
    render: () => h(ToggleButton, { defaultValue: true, readonly: true }, {
      default: ({ pressed }) => pressed ? 'Bold on' : 'Bold off',
    }),
  })
  const container = createHostNode('root')
  app.mount(container)
  const button = container.children[0]
  assert.equal(button.props['aria-pressed'], 'true')
  assert.equal(button.props['data-readonly'], '')
  button.props.onClick({ defaultPrevented: false })
  await nextTick()
  assert.equal(button.props['aria-pressed'], 'true')
})
