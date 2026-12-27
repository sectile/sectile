import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { Calendar, CheckboxTree, Disclosure, DisclosureContent, DisclosureTrigger, Editable, FileInput, FileUploadQueue, Form, FormField, Grid, GridCell, GridEditor, GridRow, PinInput, Select, SequenceReorder, SequenceReorderItem, TreeReorder, TreeReorderItem } from '@sectile/opus'
import { renderedElements } from './rendered.markup.mjs'

const render = (component, props, children) => renderToString(createSSRApp({ render: () => h(component, props, children) }))

test('PIN cells inherit readonly, keep their values and defer to disabled', async () => {
  const pin = { length: 4, modelValue: '2846' }
  const readonly = await render(Form, null, () => h(FormField, { name: 'pin', readonly: true }, () => h(PinInput, pin)))
  const cells = html => renderedElements(html).filter(({ tag, attrs }) => tag === 'input' && attrs.get('data-scope') === 'pin-input').map(({ attrs }) => attrs)
  assert.deepEqual(cells(readonly).map(input => input.get('value')), ['2', '8', '4', '6'])
  for (const input of cells(readonly)) {
    assert.ok(input.has('readonly'))
    assert.ok(!input.has('disabled'))
  }

  const disabled = await render(PinInput, { ...pin, readonly: true, disabled: true })
  const disabledCells = cells(disabled)
  assert.equal(disabledCells.length, 4)
  for (const input of disabledCells) {
    assert.ok(input.has('disabled'))
    assert.ok(!input.has('readonly'))
  }
})

test('a disabled editable value renders an inactive preview button', async () => {
  const disabled = await render(Editable, { modelValue: '확정 값', disabled: true })
  const preview = renderedElements(disabled).find(({ tag, text }) => tag === 'button' && text === '확정 값')
  assert.ok(preview?.attrs.has('disabled'))
})

for (const { name, Root, Item, props } of [
  { name: 'sequence', Root: SequenceReorder, Item: SequenceReorderItem, props: { items: ['fixed', 'movable', 'native'] } },
  { name: 'tree', Root: TreeReorder, Item: TreeReorderItem, props: { nodes: ['fixed', 'movable', 'native'].map(id => ({ id, parentID: null })) } },
]) {
  test(`${name} reorder items preserve accessible disabled state on the requested element`, async () => {
    const html = await render(Root, props, () => [
      h(Item, { value: 'fixed', disabled: true, asChild: true }, {
        default: ({ value }) => h('article', { class: 'custom-item' }, value),
      }),
      h(Item, { value: 'movable', disabled: false, as: 'article' }, {
        default: ({ value }) => value,
      }),
      h(Item, { value: 'native', asChild: true }, {
        default: () => h('button', { disabled: true, 'aria-disabled': 'true' }, 'native'),
      }),
    ])
    const elements = renderedElements(html)
    const fixed = elements.find(({ tag, text }) => tag === 'article' && text === 'fixed')
    const movable = elements.find(({ tag, text }) => tag === 'article' && text === 'movable')
    const native = elements.find(({ tag, text }) => tag === 'button' && text === 'native')
    assert.equal(fixed?.attrs.get('aria-disabled'), 'true')
    assert.ok(fixed.attrs.get('class')?.split(/\s+/).includes('custom-item'))
    assert.ok(movable, 'the enabled item still renders the requested element and slot')
    assert.notEqual(movable.attrs.get('aria-disabled'), 'true')
    assert.ok(native?.attrs.has('disabled'))
    assert.equal(native.attrs.get('aria-disabled'), 'true')
  })
}

test('grid cell editors expose native readonly and disabled without losing the displayed value', async () => {
  const GridEditorInCell = props => h(Grid, { rows: [['a']], label: 'Cells' }, () => h(GridRow, null, () => h(GridCell, { value: 'a' }, () => h(GridEditor, props))))
  const readonly = await render(GridEditorInCell, { modelValue: '예정', readonly: true })
  assert.match(readonly, /<input[^>]*\sreadonly[\s>]/)
  assert.match(readonly, /value="예정"/)

  const disabled = await render(GridEditorInCell, { modelValue: '확정', disabled: true })
  assert.match(disabled, /<input[^>]*\sdisabled[\s>]/)
  assert.match(disabled, /value="확정"/)
})

test('read-only file controls keep names and focus while disabled actions cannot be triggered', async () => {
  const file = new File(['memo'], 'memo.txt')
  const input = await render(FileInput, { defaultValue: [file], readonly: true })
  assert.match(input, /aria-description="Read-only" tabindex="0"/)
  assert.match(input, /memo\.txt/)
  assert.doesNotMatch(input, /<button/)

  const queue = await render(FileUploadQueue, {
    items: [{ id: 'memo', file }], adapter: () => ({ result: Promise.resolve() }), readonly: true,
  })
  assert.match(queue, /aria-description="Read-only" tabindex="0"/)
  assert.match(queue, /memo\.txt/)
  assert.doesNotMatch(queue, /<button/)

  const disabled = await render(FileUploadQueue, {
    items: [{ id: 'memo', file }], adapter: () => ({ result: Promise.resolve() }), disabled: true, readonly: true,
  })
  assert.match(disabled, /role="group"[^>]*aria-disabled="true"/)
  assert.match(disabled, /<button[^>]*\sdisabled[ >]/)
  assert.doesNotMatch(disabled, /tabindex="0"/)
})

test('single-file clear buttons use the supplied accessible name in both layouts', async () => {
  const file = new File(['memo'], 'memo.txt')
  for (const variant of ['compact', 'card']) {
    const html = await render(FileInput, { variant, defaultValue: [file], clearLabel: '첨부 지우기' })
    const clearButton = renderedElements(html).find(({ tag, attrs }) => tag === 'button' && attrs.get('aria-label') === '첨부 지우기')
    assert.ok(clearButton, `The ${variant} layout uses clearLabel on its clear button`)
  }
})

test('a compact file input draws the same field for one file and for several', async () => {
  const files = ['a.txt', 'b.txt'].map(name => new File([name], name))
  /** The elements of the field, without the icons and the text of the value, which differ. */
  const field = async (props) => {
    const elements = renderedElements(await render(FileInput, props))
    const frame = elements.find(({ attrs }) => attrs.get('class')?.includes('opus-file-row'))
    const inside = element => element === frame || !!element.parent && inside(element.parent)
    return elements.filter(element => inside(element) && !element.attrs.get('class')?.includes('opus-file-row__details') && !element.parent.attrs.get('class')?.includes('opus-file-row__details')
      && !/^(svg|path|small|strong|span)$/.test(element.tag)).map(({ tag, attrs }) => `${tag} ${attrs.get('class')} ${attrs.get('data-part')}`)
  }
  for (const state of [{}, { disabled: true }, { readonly: true }, { clearable: false }]) {
    assert.deepEqual(await field({ ...state, multiple: true }), await field(state), `Empty with ${JSON.stringify(state)}`)
    assert.deepEqual(await field({ ...state, multiple: true, defaultValue: files }), await field({ ...state, defaultValue: files.slice(0, 1) }), `Filled with ${JSON.stringify(state)}`)
  }
})

test('several files are cleared in the picker, which a read-only card replaces with their number', async () => {
  const files = ['a.txt', 'b.txt'].map(name => new File([name], name))
  const within = (element, name) => !!element && (element.attrs.get('class')?.split(' ').includes(name) || within(element.parent, name))
  for (const [variant, frame] of [['compact', 'opus-file-row'], ['card', 'opus-file-input__card']]) {
    const elements = renderedElements(await render(FileInput, { variant, multiple: true, defaultValue: files, clearLabel: '첨부 지우기' }))
    const named = elements.filter(({ attrs }) => attrs.get('aria-label') === '첨부 지우기')
    assert.equal(named.length, 1, `One button of the ${variant} layout has the label for all files`)
    assert.ok(within(named[0], frame) && !within(named[0], 'opus-file-input__files'), `It stands in the picker of the ${variant} layout`)
  }
  const both = renderedElements(await render(FileInput, { variant: 'card', multiple: true, defaultValue: files, readonly: true, disabled: true }))
  assert.equal(both.filter(({ attrs }) => attrs.get('data-part') === 'trigger').length, 1, 'A read-only and disabled card has one picker')
  const readonly = renderedElements(await render(FileInput, { variant: 'card', multiple: true, defaultValue: files, readonly: true }))
  assert.equal(readonly.filter(({ tag }) => tag === 'button').length, 0)
  assert.match(readonly.find(({ attrs }) => attrs.get('role') === 'status').text, /2 files selected/)
})

test('read-only calendars expose a readable grid and keep the month navigation usable', async () => {
  const grid = html => html.match(/<[^>]*role="grid"[^>]*>/)?.[0] ?? ''
  const readonly = await render(Calendar, { readonly: true })
  assert.match(grid(readonly), /aria-readonly="true"/)
  assert.match(readonly, /<button(?![^>]*\sdisabled[ >])[^>]*data-part="next-month"/)

  const disabled = await render(Calendar, { disabled: true, readonly: true })
  assert.match(grid(disabled), /aria-disabled="true"/)
  // The navigation keeps its place and reports that it cannot move.
  for (const part of ['previous-month', 'next-month']) {
    assert.match(disabled, new RegExp(`<button(?=[^>]*\\sdisabled[ >=])[^>]*data-part="${part}"`))
  }
})

test('initially open disclosures and checkbox branches expose visible content before hydration', async () => {
  const disclosure = renderedElements(await render(Disclosure, { modelValue: true }, () => [
    h(DisclosureTrigger, null, () => 'Details'),
    h(DisclosureContent, null, () => 'Notes'),
  ]))
  const trigger = disclosure.find(({ tag, text }) => tag === 'button' && text === 'Details')
  assert.equal(trigger?.attrs.get('aria-expanded'), 'true')
  assert.ok(trigger.attrs.get('aria-controls'))
  const content = disclosure.find(({ attrs }) => attrs.get('id') === trigger.attrs.get('aria-controls'))
  assert.equal(content?.text, 'Notes')
  assert.ok(!content.attrs.has('hidden'))

  const tree = await render(CheckboxTree, {
    nodes: [{ id: 'root', parentID: null, label: 'Root' }, { id: 'child', parentID: 'root', label: 'Child' }],
    defaultExpandedValues: ['root'],
  })
  const child = renderedElements(tree).find(({ attrs }) => attrs.get('role') === 'treeitem' && attrs.get('aria-level') === '2')
  assert.match(child?.text ?? '', /Child/)
  for (let element = child; element; element = element.parent) {
    assert.ok(!element.attrs.has('hidden'), 'the child and its containers must be visible')
  }
})

test('lazy disclosure renders its body on the server only when initially open', async () => {
  const body = () => h(DisclosureContent, { lazyMount: true }, () => 'Sharing permissions')
  const closed = await render(Disclosure, { contentID: 'permissions' }, body)
  const open = await render(Disclosure, { contentID: 'permissions', defaultValue: true }, body)

  assert.match(closed, /id="permissions"/)
  assert.doesNotMatch(closed, /Sharing permissions/)
  assert.match(open, /Sharing permissions/)
})

test('a disabled Select keeps the trigger disabled and its popup closed', async () => {
  const html = await render(Select, {
    options: [{ value: 'draft', label: 'Draft' }], open: true, disabled: true,
  })
  const elements = renderedElements(html)
  const trigger = elements.find(({ tag, attrs }) => tag === 'button' && attrs.get('aria-haspopup') === 'listbox')
  assert.ok(trigger?.attrs.has('disabled'))
  assert.equal(trigger.attrs.get('aria-expanded'), 'false')
  const content = elements.find(({ attrs }) => attrs.get('data-scope') === 'select' && attrs.get('data-part') === 'content')
  assert.ok(!content || content.attrs.has('hidden'))
})
