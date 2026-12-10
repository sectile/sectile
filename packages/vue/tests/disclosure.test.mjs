import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h, nextTick } from 'vue'
import { DisclosureContent, DisclosureRoot, DisclosureTrigger } from '../.verification-dist/disclosure.js'
import { createHostNode, createTestRenderer } from './renderer.mjs'

test('Vue disclosure renders native trigger linkage and persistent content', async () => {
  const app = createSSRApp({
    render: () => h(DisclosureRoot, { defaultValue: false, contentId: 'advanced' }, {
      default: () => [
        h(DisclosureTrigger, null, () => 'Advanced options'),
        h(DisclosureContent, null, () => 'Configuration'),
      ],
    }),
  })
  const html = await renderToString(app)
  assert.match(html, /aria-expanded="false"/)
  assert.match(html, /aria-controls="advanced"/)
  assert.match(html, /id="advanced"/)
  assert.match(html, /hidden/)
  assert.match(html, /data-part="content"/)
})

test('Vue content parts report whether they are present to their slots', async () => {
  const { AccordionContent, AccordionItem, AccordionRoot } = await import('../.verification-dist/accordion.js')
  const { TabsContent, TabsRoot } = await import('../.verification-dist/tabs.js')
  const { CarouselRoot, CarouselSlide } = await import('../.verification-dist/carousel.js')
  const { TreeViewGroup, TreeViewRoot } = await import('../.verification-dist/tree-view.js')
  const seen = []
  const report = name => state => { seen.push([name, state.present]); return name }
  const parts = (open, forcePresent) => [
    h(DisclosureRoot, { defaultValue: open }, () => h(DisclosureContent, { forcePresent }, report('disclosure'))),
    h(AccordionRoot, { items: ['a', 'b'], defaultValue: open ? 'a' : 'b' }, () => h(AccordionItem, { value: 'a' }, () => h(AccordionContent, { forcePresent }, report('accordion')))),
    h(TabsRoot, { items: ['a', 'b'], defaultValue: open ? 'a' : 'b' }, () => h(TabsContent, { value: 'a', forcePresent }, report('tabs'))),
    h(CarouselRoot, { slides: ['a', 'b'], defaultValue: open ? 'a' : 'b' }, () => h(CarouselSlide, { value: 'a', forcePresent }, report('carousel'))),
    h(TreeViewRoot, { nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: 'a' }], defaultExpandedValues: open ? ['a'] : [] },
      () => h(TreeViewGroup, { for: 'a', forcePresent }, report('tree'))),
  ]
  for (const [open, forcePresent, present] of [[true, false, true], [false, false, false], [false, true, true]]) {
    seen.length = 0
    await renderToString(createSSRApp({ render: () => parts(open, forcePresent) }))
    assert.deepEqual(seen, ['disclosure', 'accordion', 'tabs', 'carousel', 'tree'].map(name => [name, present]), `${open} ${forcePresent}`)
  }
})

test('Vue disclosure owns uncontrolled open state and respects readonly', async () => {
  const renderer = createTestRenderer()
  const app = renderer.createApp({
    render: () => h(DisclosureRoot, { readonly: true }, {
      default: () => [
        h(DisclosureTrigger, null, () => 'Advanced'),
        h(DisclosureContent, null, () => 'Configuration'),
      ],
    }),
  })
  const container = createHostNode('root')
  app.mount(container)
  const root = container.children[0]
  const trigger = root.children.find((child) => child.type === 'button')
  const content = root.children.find((child) => child.type === 'div')
  trigger.props.onClick({ defaultPrevented: false })
  await nextTick()
  assert.equal(trigger.props['aria-expanded'], 'false')
  assert.equal(content.props.hidden, true)
})
