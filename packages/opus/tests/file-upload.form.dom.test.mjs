import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/uploads' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, SVGElement: window.SVGElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, nextTick } = await import('vue')
const { FileUpload, FileUploadQueue, Form, FormField } = await import('@sectile/opus')

const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }
const adapter = () => ({ result: new Promise(() => {}) })

test('a form field labels and describes upload groups without reporting a missing control', async t => {
  const file = new File(['memo'], 'memo.txt')
  let diagnostics = []
  const container = document.createElement('div')
  document.body.append(container)
  const errors = []
  const app = createApp({
    render: () => h(Form, { onDiagnosticsChange: next => { diagnostics = next } }, () => [
      h(FormField, { id: 'single', label: 'Transfer', description: 'One file' }, () => h(FileUpload, { file, adapter })),
      h(FormField, { id: 'queue', label: 'Queue', readonly: true }, () => h(FileUploadQueue, { items: [{ id: 'memo', file }], adapter })),
      h(FormField, { id: 'picker', name: 'picked', label: 'Picker' }, () => h(FileUpload, { adapter })),
      h(FormField, { id: 'loose', label: 'Loose' }, () => h('div', 'No control')),
    ]),
  })
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await drain()

  assert.deepEqual(diagnostics.map(({ fieldId, code }) => [fieldId, code]), [['loose', 'missing-native-target']],
    'only the field without any control is reported')
  for (const id of ['single', 'queue', 'picker']) {
    const label = container.querySelector(`#${id}-label`)
    assert.equal(label?.tagName, 'SPAN', `${id} labels a group rather than a native input`)
    const group = container.querySelector(`[role="group"][aria-labelledby="${id}-label"]`)
    assert.ok(group, `${id} names its upload group`)
    assert.ok(group.getAttribute('aria-describedby').split(/\s+/).includes(`${id}-description`))
    assert.equal(group.hasAttribute('aria-required'), false)
  }
  assert.equal(container.querySelector('[aria-labelledby="queue-label"]').getAttribute('aria-description'), 'Read-only',
    'the queue follows the field state')
  const picker = container.querySelector('[aria-labelledby="picker-label"] input[type="file"]')
  assert.ok(picker)
  assert.equal(picker.hasAttribute('name'), false, 'the internal picker is not form data')
  assert.deepEqual(errors, [])
})
