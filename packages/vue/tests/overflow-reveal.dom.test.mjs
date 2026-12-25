import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement, Event: window.Event, MutationObserver: window.MutationObserver,
})

const { createApp, createSSRApp, h, nextTick, ref, useTemplateRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { useOverflowReveal } = await import('../.verification-dist/overflow-reveal.js')

const settle = async () => { await nextTick(); await new Promise((resolve) => { setTimeout(resolve, 5) }) }

test('a component shows its cut-off text while it is mounted, enabled and rested on', async (t) => {
  const disabled = ref(false), shown = ref(0), key = ref('first')
  let reveal
  const Text = {
    setup() {
      const box = useTemplateRef('box')
      reveal = useOverflowReveal({
        root: box, disabled, delay: 0,
        show({ hidden }) { shown.value = hidden; return { hide() { shown.value = 0 } } },
      })
      return () => h('p', { ref: 'box', key: key.value, 'data-shown': shown.value }, 'a long text')
    },
  }
  assert.equal(await renderToString(createSSRApp(Text)), '<p data-shown="0">a long text</p>')
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(Text)
  app.mount(host)
  let mounted = true
  t.after(() => { if (mounted) app.unmount(); host.remove() })
  const rest = async () => {
    const box = host.querySelector('p')
    Object.defineProperties(box, { clientWidth: { value: 100, configurable: true }, scrollWidth: { value: 140, configurable: true } })
    box.dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
    await settle()
    return host.querySelector('p')?.dataset.shown
  }
  await nextTick()
  assert.equal(await rest(), '40')
  disabled.value = true
  await settle()
  assert.equal(shown.value, 0, 'what is shown ends with it')
  assert.equal(await rest(), '0')
  disabled.value = false
  key.value = 'second'
  await settle()
  assert.equal(await rest(), '40', 'another element takes its place')
  reveal.refresh()
  assert.equal(shown.value, 0)
  await settle()
  assert.equal(shown.value, 40)
  app.unmount()
  mounted = false
  assert.equal(shown.value, 0)
  reveal.refresh()
})
