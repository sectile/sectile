import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { CheckboxGroupIndicator, CheckboxGroupItem, CheckboxGroupRoot } from '../.verification-dist/checkbox-group.js'
import { MultiThumbSliderRoot, MultiThumbSliderThumb, MultiThumbSliderTrack, MultiThumbSliderRange } from '../.verification-dist/multi-thumb-slider.js'
import { PaginationItem, PaginationRoot } from '../.verification-dist/pagination.js'
import { PinInputInput, PinInputRoot } from '../.verification-dist/pin-input.js'
import { TagsInputInput, TagsInputItem, TagsInputItemDelete, TagsInputItemText, TagsInputRoot } from '../.verification-dist/tags-input.js'
import { WindowSplitterHandle, WindowSplitterPane, WindowSplitterRoot } from '../.verification-dist/window-splitter.js'
import { MenuRoot, MenuItem, MenuButtonRoot, MenuButtonTrigger } from '../.verification-dist/menu.js'
import { SelectRoot, SelectTrigger } from '../.verification-dist/select.js'
import { CascadeSelectRoot, CascadeSelectTrigger } from '../.verification-dist/cascade-select.js'
import { ColorPickerRoot, ColorPickerFormatTrigger } from '../.verification-dist/color-picker.js'
import { SpinButtonIncrement, SpinButtonInput, SpinButtonRoot } from '../.verification-dist/spin-button.js'
import { QuantityFieldRoot, QuantityFieldUnitSelect, createStandardQuantityPolicies } from '../.verification-dist/quantity-field.js'
import { TagsInputClear } from '../.verification-dist/tags-input.js'

test('Vue menu SSR projects branch metadata from its shared canonical model', async () => {
  let model
  const html = await render(() => h(MenuRoot, { items: [{ id: 'file', parentID: null }, { id: 'open', parentID: 'file' }] }, {
    default: state => { model = state.model; assert.equal(state.presentation, undefined); return h(MenuItem, { value: 'file' }, {
      default: item => { assert.equal(item.branch, true); return 'File' },
    }) },
  }))
  assert.equal(model.tree.isLeaf('file'), false); assert.match(html, /aria-haspopup="menu"/); assert.match(html, /aria-expanded="false"/)
})

async function render(component) { return renderToString(createSSRApp({ render: component })) }
test('Vue MultiThumbSlider projects finite empty and crossed range extents', async () => {
  for (const [thumbs, values, start, end] of [[[], [], 0, 0], [['low', 'high'], [80, 20], 20, 80]]) {
    const html = await render(() => h(MultiThumbSliderRoot, { thumbs, defaultValue: values, policies: { allowCross: true } }, { default: () => h(MultiThumbSliderRange) }))
    assert.match(html, new RegExp(`--sectile-range-start:${start}%`)); assert.match(html, new RegExp(`--sectile-range-end:${end}%`))
  }
})

test('Vue MultiThumbSlider SSR exposes each exact constrained thumb value and caller name', async () => {
  const html = await render(() => h(MultiThumbSliderRoot, { thumbs: ['low', 'high'], min: '0', max: '10', step: '1', defaultValue: [2, 8],
    policies: { minGap: 2 }, readonly: true, getThumbLabel: id => 'Thumb ' + id, formatValue: value => value + ' units',
  }, { default: () => [h(MultiThumbSliderThumb, { value: 'low' }), h(MultiThumbSliderThumb, { value: 'high' })] }))
  const thumb = id => html.match(new RegExp(`<span\\b[^>]*data-sectile-multi-thumb="${id}"[^>]*>`))?.[0]
  assert.match(thumb('low'), /role="slider"/); assert.match(thumb('low'), /aria-valuenow="2"/); assert.match(thumb('low'), /aria-valuemax="6"/)
  assert.match(thumb('high'), /aria-valuenow="8"/); assert.match(thumb('high'), /aria-valuemin="4"/)
  assert.match(thumb('high'), /aria-label="Thumb high"/); assert.match(thumb('high'), /aria-valuetext="8 units"/); assert.match(thumb('high'), /aria-readonly="true"/)
})

test('Vue checkbox group keeps native form controls and projects readonly on the checkbox', async () => {
  const html = await render(() => h(CheckboxGroupRoot, { items: ['alpha'], defaultValue: ['alpha'], name: 'channels', readonly: true }, {
    default: () => h(CheckboxGroupItem, { value: 'alpha' }, { default: ({ checked }) => [String(checked), h(CheckboxGroupIndicator)] }),
  }))
  assert.match(html, /role="group"/)
  assert.doesNotMatch(html.match(/<[^>]+role="group"[^>]*>/)?.[0], /aria-readonly/)
  assert.match(html.match(/<[^>]+role="checkbox"[^>]*>/)?.[0], /aria-readonly="true"/)
  assert.match(html, /aria-checked="true"/)
  assert.match(html, /name="channels"/)
  assert.equal((html.match(/data-scope="checkbox-group"/g) ?? []).length, 3)
  assert.doesNotMatch(html, /data-scope="checkbox"/)
})

test('Vue pagination exposes the calculated item model through its default slot', async () => {
  const html = await render(() => h(PaginationRoot, { total: 120, defaultItemsPerPage: 10 }, {
    default: ({ items, pageCount }) => [String(pageCount), ...items.map((item) => h(PaginationItem, {
      item: item.type === 'page' ? { ...item, selected: false } : item,
    }, { default: () => item.type }))],
  }))
  assert.match(html, /role="navigation"/)
  assert.match(html, />12</)
  assert.match(html, /data-part="page"/)
  assert.match(html, /aria-label="Page 1"/)
  assert.match(html, /aria-label="Next page"/)
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1)
})

test('Vue pagination SSR renders the connection availability and Tab stops', async () => {
  const html = await render(() => h(PaginationRoot, { total: 60, label: 'Pages' }, {
    default: ({ items }) => items.map((item) => h(PaginationItem, { item }, { default: () => item.type })),
  }))
  const previous = html.match(/<button[^>]+aria-label="Previous page"[^>]*>/)?.[0]
  // A boundary control is not natively disabled: the browser would drop the focus of the reader who pressed it.
  assert.doesNotMatch(previous, /\sdisabled[\s>]/)
  assert.match(previous, /aria-disabled="true"/)
  assert.match(previous, /tabindex="-1"/)
  assert.match(html.match(/<button[^>]+aria-label="Page 1"[^>]*>/)?.[0], /tabindex="0"/)
  assert.match(html.match(/<button[^>]+aria-label="Next page"[^>]*>/)?.[0], /tabindex="0"/)
})

test('Vue PIN and tags inputs render persistent native inputs', async () => {
  const pin = await render(() => h(PinInputRoot, { length: 4, defaultValue: '12' }, {
    default: () => [0, 1, 2, 3].map((index) => h(PinInputInput, { index })),
  }))
  const otp = await render(() => h(PinInputRoot, { length: 4, otp: true }, {
    default: () => [0, 1, 2, 3].map((index) => h(PinInputInput, { index })),
  }))
  const adopted = await render(() => h(PinInputRoot, { length: 2 }, () => [
    h(PinInputInput, { asChild: true, index: 0 }, () => h('input')),
    h(PinInputInput, { asChild: true, index: 1 }, () => h('input', { 'aria-labelledby': 'second-digit' })),
  ]))
  const tags = await render(() => h(TagsInputRoot, { defaultValue: ['Vue', 'DOM'], removeLabel: (value, index) => index === 0 ? `${index + 1}: ${value} 삭제` : undefined }, {
    default: ({ value }) => [
      ...value.map((_tag, index) => h(TagsInputItem, { index }, { default: () => [h(TagsInputItemText), h(TagsInputItemDelete)] })),
      h(TagsInputInput),
    ],
  }))
  assert.equal((pin.match(/data-part="input"/g) ?? []).length, 4)
  assert.doesNotMatch(pin, /autocomplete="one-time-code"/)
  assert.equal((otp.match(/autocomplete="one-time-code"/g) ?? []).length, 1)
  assert.match(adopted, /aria-label="PIN digit 1 of 2"/)
  assert.match(adopted, /aria-labelledby="second-digit"/)
  assert.doesNotMatch(adopted, /aria-label="PIN digit 2 of 2"/)
  assert.match(tags, /data-part="item-text"/)
  assert.match(tags, /data-part="item-delete"/)
  assert.match(tags, /aria-label="1: Vue 삭제"/)
  assert.match(tags, /aria-label="Remove DOM"/)
})

test('Vue PIN and tags inputs SSR render the connection Tab stops', async () => {
  const pin = await render(() => h(PinInputRoot, { length: 4, defaultValue: '12' }, {
    default: () => [0, 1, 2, 3].map((index) => h(PinInputInput, { index })),
  }))
  const tags = await render(() => h(TagsInputRoot, { defaultValue: ['Vue', 'DOM'] }, {
    default: ({ value }) => [
      ...value.map((_tag, index) => h(TagsInputItem, { index }, { default: () => h(TagsInputItemDelete) })),
      h(TagsInputInput),
    ],
  }))
  const inputs = pin.match(/<input[^>]+data-part="input"[^>]*>/g) ?? []
  assert.deepEqual(inputs.map((input) => input.match(/tabindex="(-?\d+)"/)?.[1]), ['-1', '-1', '0', '-1'])
  const deletes = tags.match(/<button[^>]+data-part="item-delete"[^>]*>/g) ?? []
  assert.equal(deletes.length, 2)
  for (const button of deletes) {
    assert.match(button, /role="button"/)
    assert.match(button, /tabindex="-1"/)
  }
})

test('Vue multi-thumb slider and window splitter project structural sizing hooks', async () => {
  const slider = await render(() => h(MultiThumbSliderRoot, { thumbs: ['min', 'max'], defaultValue: [20, 80] }, {
    default: () => h(MultiThumbSliderTrack, null, { default: () => [
      h(MultiThumbSliderThumb, { value: 'min' }), h(MultiThumbSliderThumb, { value: 'max' }),
    ] }),
  }))
  const splitter = await render(() => h(WindowSplitterRoot, { defaultValue: 40 }, {
    default: () => [h(WindowSplitterPane, { side: 'before' }), h(WindowSplitterHandle), h(WindowSplitterPane, { side: 'after' })],
  }))
  assert.match(slider, /--sectile-thumb-0-percentage:20%/)
  assert.match(slider, /data-sectile-multi-thumb="max"/)
  assert.match(splitter, /--sectile-slider-percentage:40%/)
  assert.match(splitter, /--sectile-window-splitter-percentage:40%/)
  assert.match(splitter, /data-constraint-track(?:="")?/)
  assert.match(splitter, /data-side="after"/)
  assert.equal((splitter.match(/data-scope="window-splitter"/g) ?? []).length, 5)
  assert.match(splitter, /data-part="handle"/)
  assert.doesNotMatch(splitter, /data-scope="slider"|data-part="thumb"/)
})

test('an input or select part keeps the caller disabled state and adds the root disabled state', async () => {
  const cases = [
    ['tags input', 'input', (rootDisabled, own) => h(TagsInputRoot, { defaultValue: [], disabled: rootDisabled }, { default: () => h(TagsInputInput, own) })],
    ['spin button input', 'input', (rootDisabled, own) => h(SpinButtonRoot, { defaultValue: '1', min: 0, max: 9, disabled: rootDisabled }, { default: () => h(SpinButtonInput, own) })],
    ['quantity unit select', 'select', (rootDisabled, own) => h(QuantityFieldRoot, { policies: createStandardQuantityPolicies('metre'), disabled: rootDisabled }, { default: () => h(QuantityFieldUnitSelect, own) })],
  ]
  for (const [name, tag, render] of cases) {
    for (const caller of [true, false, undefined]) {
      for (const rootDisabled of [true, false]) {
        const html = await renderToString(createSSRApp({ render: () => render(rootDisabled, caller === undefined ? {} : { disabled: caller }) }))
        const element = html.match(new RegExp(`<${tag}\\b[^>]*>`, 'u'))?.[0]
        assert.ok(element, `${name} renders ${tag}`)
        assert.equal(/ disabled(?=[\s>=])/u.test(element), rootDisabled || caller === true, `${name} caller=${caller} root=${rootDisabled}: ${element}`)
      }
    }
  }
})

test('a trigger or button part keeps the caller disabled state and adds the root disabled state', async () => {
  const nodes = [{ id: 'asia', parentID: null, label: 'Asia' }]
  const cases = [
    ['select trigger', 'select', (rootDisabled, own) => h(SelectRoot, { items: ['a'], disabled: rootDisabled }, { default: () => h(SelectTrigger, own, { default: () => 'Pick' }) })],
    ['menu button trigger', 'menu-button', (rootDisabled, own) => h(MenuButtonRoot, { items: [], disabled: rootDisabled }, { default: () => h(MenuButtonTrigger, own, { default: () => 'Actions' }) })],
    ['cascade select trigger', 'cascade-select', (rootDisabled, own) => h(CascadeSelectRoot, { nodes, disabled: rootDisabled }, { default: () => h(CascadeSelectTrigger, own, { default: () => 'City' }) })],
    ['color picker format trigger', 'color-picker', (rootDisabled, own) => h(ColorPickerRoot, { defaultValue: '#336699', disabled: rootDisabled }, { default: () => h(ColorPickerFormatTrigger, { format: 'hex', ...own }, { default: () => 'Hex' }) })],
    ['tags input clear', 'tags-input', (rootDisabled, own) => h(TagsInputRoot, { defaultValue: ['a'], disabled: rootDisabled }, { default: () => h(TagsInputClear, own, { default: () => 'Clear' }) })],
    ['spin button increment', 'spin-button', (rootDisabled, own) => h(SpinButtonRoot, { defaultValue: '1', min: 0, max: 9, disabled: rootDisabled }, { default: () => h(SpinButtonIncrement, own, { default: () => '+' }) })],
  ]
  for (const [name, scope, render] of cases) {
    for (const caller of [true, false, undefined]) {
      for (const rootDisabled of [true, false]) {
        const html = await renderToString(createSSRApp({ render: () => render(rootDisabled, caller === undefined ? {} : { disabled: caller }) }))
        const element = html.match(new RegExp(`<button[^>]*data-scope="${scope}"[^>]*>`, 'u'))?.[0]
          ?? html.match(new RegExp(`<button[^>]*>`, 'u'))?.[0]
        assert.ok(element, `${name} renders a button`)
        assert.equal(/ disabled(?=[\s>=])/u.test(element), rootDisabled || caller === true, `${name} caller=${caller} root=${rootDisabled}: ${element}`)
      }
    }
  }
})
