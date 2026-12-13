import assert from 'node:assert/strict'
import test from 'node:test'
import { Button, IconButton, useActionBinding } from '@sectile/opus'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import { linkComponentKey } from '../dist/components/shared/link-component.js'

const icon = () => h('svg')
const render = async (component, props, slots) => renderedElements(await renderToString(createSSRApp({
  render: () => h(component, { icon, label: 'Refresh', ...props }, slots),
})))

test('icon buttons render a named native button with icon sizing for both shapes', async () => {
  for (const shape of [undefined, 'square', 'circle']) {
    const [button, ...children] = await render(IconButton, { shape })
    assert.equal(button.tag, 'button')
    assert.equal(button.attrs.get('type'), 'button')
    assert.equal(button.attrs.get('aria-label'), 'Refresh')
    assert.equal(button.attrs.get('data-opus-control-shape'), 'square')
    assert.equal(button.attrs.get('data-opus-icon-button-shape'), shape ?? 'square')
    const glyph = children.find(({ tag }) => tag === 'svg')
    assert.equal(glyph?.parent.attrs.get('aria-hidden'), 'true')
  }

  const [legacy] = await render(Button)
  assert.equal(legacy.attrs.get('data-opus-control-shape'), 'square')
  assert.equal(legacy.attrs.has('data-opus-icon-button-shape'), false)
})

test('icon buttons render loading feedback and keep native link attributes', async () => {
  const [pending] = await render(IconButton, { loading: true }, { loading: () => h('span', 'Custom spinner') })
  assert.equal(pending.attrs.get('aria-label'), 'Refresh')
  assert.equal(pending.attrs.get('aria-busy'), 'true')
  assert.equal(pending.attrs.get('aria-disabled'), 'true')
  assert.equal(pending.text, 'Custom spinner')

  const [link] = await render(IconButton, { href: '/report.csv', download: 'report.csv', label: 'Download report' })
  assert.equal(link.tag, 'a')
  assert.equal(link.attrs.get('href'), '/report.csv')
  assert.equal(link.attrs.get('download'), 'report.csv')
  assert.equal(link.attrs.get('aria-label'), 'Download report')
})

test('a pending or action-unavailable button stays focusable while only the disabled prop is native', async () => {
  const waiting = useActionBinding({ pending: () => true, canInvoke: () => false, invoke() {} })
  const unavailable = useActionBinding({ pending: () => false, canInvoke: () => false, invoke() {} })
  for (const component of [Button, IconButton]) {
    for (const props of [{ loading: true }, { action: waiting }, { action: unavailable }]) {
      const [button] = await render(component, props)
      assert.equal(button.attrs.get('aria-disabled'), 'true')
      assert.equal(button.attrs.has('disabled'), false, 'a native disabled attribute would drop keyboard focus to the page body')
    }
    const [disabled] = await render(component, { disabled: true })
    assert.equal(disabled.attrs.has('disabled'), true)
  }
})

test('icon buttons preserve router prefetch defaults and explicit overrides', async () => {
  async function renderLink(component, props) {
    const observed = []
    const link = defineComponent({
      props: {
        prefetch: { type: Boolean, default: undefined },
        noPrefetch: { type: Boolean, default: undefined },
      },
      setup(props, { slots }) {
        observed.push([props.prefetch, props.noPrefetch])
        return () => h('a', slots.default?.())
      },
    })
    const app = createSSRApp({ render: () => h(component, { icon, label: 'Report', to: '/reports', ...props }) })
    app.provide(linkComponentKey, link)
    await renderToString(app)
    return observed
  }

  for (const props of [{}, { prefetch: true }, { prefetch: false }, { noPrefetch: true }]) {
    assert.deepEqual(await renderLink(IconButton, props), await renderLink(Button, props))
  }
})
