import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/account' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement,
  HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLSelectElement: browserWindow.HTMLSelectElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  InputEvent: browserWindow.InputEvent,
  SubmitEvent: browserWindow.SubmitEvent,
  FormData: browserWindow.FormData,
  MutationObserver: browserWindow.MutationObserver,
})

const { KeepAlive, Teleport, createApp, createSSRApp, defineComponent, h, mergeProps, nextTick, ref, shallowRef } = await import('vue')
const {
  FormDescription,
  FormField,
  FormLabel,
  FormMessage,
  FormReset,
  FormRoot,
  FormSelector,
  FormFieldSelector,
  FormSubmit,
  FormSummary,
  provideFormControlOwner,
  useCompositeFormControl,
  useFormControl,
  useFormFieldController,
  useFormFieldSelector,
  useFormSelector,
  useNativeInputFormControl,
} = await import('../.verification-dist/form.js')
const { CheckboxRoot } = await import('../.verification-dist/checkbox.js')
const { CheckboxGroupRoot } = await import('../.verification-dist/checkbox-group.js')
const { CalendarContent, CalendarGrid, CalendarInput, CalendarRoot } = await import('../.verification-dist/temporal/calendar.js')
const { ColorPickerRoot, ColorPickerTextInput, ColorPickerChannelInput, ColorPickerFormatTrigger, ColorPickerCoordinateInput, ColorPickerNativeInput, ColorPickerHueSlider, ColorPickerAlphaSlider, ColorPickerArea, ColorPickerAreaSurface, ColorPickerSwatch } = await import('../.verification-dist/color-picker.js')
const { DateRangeFieldEndInput, DateRangeFieldRoot, DateRangeFieldStartInput } = await import('../.verification-dist/temporal/date-range-field.js')
const {
  DateRangePickerContent,
  DateRangePickerEndInput,
  DateRangePickerRoot,
  DateRangePickerStartInput,
  DateRangePickerTrigger,
} = await import('../.verification-dist/temporal/date-range-picker.js')
const { EditableInput, EditablePreview, EditableRoot } = await import('../.verification-dist/editable.js')
const { ComboboxRoot, ComboboxInput, ComboboxContent, ComboboxItem } = await import('../.verification-dist/combobox.js')
const { ListboxRoot, ListboxItem } = await import('../.verification-dist/listbox.js')
const { CascadeListRoot, CascadeListColumn, CascadeListItem } = await import('../.verification-dist/cascade-list.js')
const { CascadeSelectRoot, CascadeSelectTrigger, CascadeSelectContent, CascadeSelectColumn, CascadeSelectItem } = await import('../.verification-dist/cascade-select.js')
const { MultiThumbSliderRoot, MultiThumbSliderThumb } = await import('../.verification-dist/multi-thumb-slider.js')
const { FileInputInput, FileInputRoot, FileInputTrigger } = await import('../.verification-dist/form/file-input.js')
const { PinInputInput, PinInputRoot } = await import('../.verification-dist/pin-input.js')
const { RadioGroupRoot, RadioGroupItem } = await import('../.verification-dist/radio-group.js')
const { provideFormControlMessages, provideFormControlReset } = await import('../.verification-dist/form/control.js')
const {
  SelectContent: SelectSurface,
  SelectItem,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} = await import('../.verification-dist/select.js')
const { withList } = await import('./menu-content.mjs')
const SelectContent = withList(SelectSurface, SelectViewport)
const { SliderRoot, SliderThumb, SliderTrack } = await import('../.verification-dist/slider.js')
const { SpinButtonInput, SpinButtonRoot } = await import('../.verification-dist/spin-button.js')
const { SwitchRoot } = await import('../.verification-dist/switch.js')
const { TagsInputInput, TagsInputRoot, TagsInputItem, TagsInputItemDelete } = await import('../.verification-dist/tags-input.js')
const { TextField } = await import('../.verification-dist/text.js')
const { TimeRangeFieldEndInput, TimeRangeFieldRoot, TimeRangeFieldStartInput } = await import('../.verification-dist/temporal/time-range-field.js')
const { formValueControlInventory } = await import('../.verification-dist/form/control-inventory.js')

for (const controlled of [false, true]) test(`ColorPicker retains achromatic intent through owner sync and topology, and resets uncontrolled intent (${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const surfaceKey = shallowRef(0), options = shallowRef({ ...(controlled ? { modelValue: '#000000', format: 'hex' } : { defaultValue: '#000000' }) })
  const proposals = []; let state
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'accent' }, {
    default: () => h(ColorPickerRoot, { ...options.value, 'onUpdate:modelValue': value => proposals.push(value) }, {
      default: current => { state = current; return [h(ColorPickerHueSlider), h(ColorPickerArea, {}, { default: () => h(ColorPickerAreaSurface, { key: surfaceKey.value }) }), h(ColorPickerTextInput)] },
    }),
  }) }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); let hue = host.querySelector('[data-part="hue-slider"]')
    hue.value = '120'; hue.dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.equal(state.area.hue, 120); assert.equal(hue.value, '120'); assert.equal(proposals.length, 0)
    if (controlled) { options.value = { ...options.value, format: 'hsv' }; await drain(); assert.equal(state.area.hue, 120) }
    surfaceKey.value++; await drain(); assert.equal(state.area.hue, 120)
    host.querySelector('[data-part="area-surface"]').getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 })
    const area = host.querySelector('[data-part="area"]'), event = new Event('pointerdown', { bubbles: true })
    Object.assign(event, { button: 0, isPrimary: true, pointerId: 1, clientX: 33.3333, clientY: 54.3211 }); area.dispatchEvent(event); await drain()
    if (controlled) { assert.equal(state.area.y, 0); options.value = { ...options.value, modelValue: proposals.at(-1) }; await drain() }
    assert.ok(Math.abs(state.area.x - 0.333333) < 1e-12); assert.ok(Math.abs(state.area.y - 0.456789) < 1e-12); assert.equal(state.area.hue, 120)
    const count = proposals.length; host.querySelector('form').reset(); await drain()
    assert.equal(state.area.hue, controlled ? 120 : 0); assert.equal(proposals.length, count)
    app.unmount(); hue.value = '240'; hue.dispatchEvent(new Event('input', { bubbles: true })); await drain(); assert.equal(proposals.length, count)
  } finally { if (host.querySelector('[data-part="root"]')) app.unmount(); host.remove() }
})

test('ColorPicker measures the current surface through replacement and falls back after removal', async () => {
  const host = document.createElement('div'); document.body.append(host); const surfaceKey = shallowRef(0), visible = shallowRef(true); let state
  const app = createApp({ render: () => h(ColorPickerRoot, { defaultValue: '#ff0000' }, { default: current => { state = current; return h(ColorPickerArea, {}, {
    default: () => visible.value ? h(ColorPickerAreaSurface, { key: surfaceKey.value }) : null,
  }) } }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  const point = () => { const event = new Event('pointerdown', { bubbles: true }); Object.assign(event, { button: 0, isPrimary: true, pointerId: 1, clientX: 50, clientY: 30 }); return event }
  const release = () => { const event = new Event('pointerup', { bubbles: true }); Object.assign(event, { pointerId: 1, clientX: 50, clientY: 30 }); return event }
  let unmounted = false
  try {
    app.mount(host); await drain(); const area = host.querySelector('[data-part="area"]'); area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 })
    const first = host.querySelector('[data-part="area-surface"]'); first.getBoundingClientRect = () => ({ left: 20, top: 10, width: 60, height: 40 })
    area.dispatchEvent(point()); await drain(); assert.deepEqual(state.value, { red: 128, green: 64, blue: 64, alpha: 255 }); area.dispatchEvent(release())
    surfaceKey.value++; await drain(); const second = host.querySelector('[data-part="area-surface"]'); assert.notEqual(second, first); second.getBoundingClientRect = () => ({ left: 40, top: 20, width: 20, height: 20 })
    first.getBoundingClientRect = () => { throw Error('retired surface must not be measured') }; area.dispatchEvent(point()); await drain(); assert.equal(state.value.red, 128); area.dispatchEvent(release())
    visible.value = false; await drain(); second.getBoundingClientRect = () => { throw Error('removed surface must not be measured') }; area.dispatchEvent(point()); await drain(); assert.deepEqual(state.value, { red: 179, green: 89, blue: 89, alpha: 255 })
    app.unmount(); unmounted = true; area.getBoundingClientRect = () => { throw Error('unmounted area must not be measured') }; area.dispatchEvent(point()); await drain()
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

test('ColorPicker client projection preserves composing native text through accepted owner updates', async () => {
  const host = document.createElement('div'); document.body.append(host); const options = shallowRef({ modelValue: '#ff0000', draft: null })
  const app = createApp({ render: () => h(ColorPickerRoot, options.value, { default: () => h(ColorPickerTextInput) }) })
  try {
    app.mount(host); await nextTick(); const input = host.querySelector('[data-part="text-input"]')
    input.dispatchEvent(new Event('compositionstart', { bubbles: true })); input.value = '編集中'
    options.value = { ...options.value, modelValue: '#00ff00' }; await nextTick(); await nextTick(); assert.equal(input.value, '編集中')
    input.dispatchEvent(new Event('compositionend', { bubbles: true })); await nextTick(); await nextTick(); assert.equal(input.value, '#00ff00')
  } finally { app.unmount(); host.remove() }
})

test('ColorPicker keeps caller localized names through updates, reconnect and labelledby changes', async () => {
  const host = document.createElement('div'); document.body.append(host); const locale = shallowRef('ko'), labelled = shallowRef(false), options = shallowRef({ modelValue: '#ff0000', disabled: false })
  const parts = [ColorPickerChannelInput, ColorPickerCoordinateInput, ColorPickerArea, ColorPickerHueSlider, ColorPickerAlphaSlider, ColorPickerSwatch]
  const app = createApp({ render: () => h(ColorPickerRoot, { ...options.value, 'aria-label': '브랜드 색상' }, { default: () => parts.map((part, index) => h(part, {
    ...(index === 0 ? { channel: 'red' } : index === 1 ? { format: 'rgb', coordinate: 'red' } : {}),
    ...(labelled.value ? { 'aria-labelledby': 'color-label' } : { 'aria-label': `${locale.value}-${index}` }),
    // An area is a group, which has a description and no value.
    [index === 2 ? 'aria-description' : 'aria-valuetext']: `${locale.value}-value-${index}`,
  })) }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const nodes = [...host.querySelectorAll('[data-part]')].filter(node => node.dataset.part !== 'root')
    const check = () => nodes.forEach((node, index) => {
      assert.equal(node.getAttribute('aria-label'), `${locale.value}-${index}`)
      if (index === 2) {
        assert.equal(node.getAttribute('role'), 'group')
        assert.equal(node.getAttribute('aria-description'), `${locale.value}-value-${index}`)
        assert.equal(node.getAttribute('aria-valuetext'), null)
      } else assert.equal(node.getAttribute('aria-valuetext'), `${locale.value}-value-${index}`)
    })
    check(); assert.equal(host.querySelector('[data-part="root"]').getAttribute('aria-label'), '브랜드 색상')
    options.value = { ...options.value, modelValue: '#00ff00' }; locale.value = 'en'; await drain(); check()
    options.value = { ...options.value, disabled: true }; await drain(); check()
    labelled.value = true; await drain(); options.value = { ...options.value, disabled: false }; await drain()
    for (const node of nodes) { assert.equal(node.getAttribute('aria-label'), null); assert.equal(node.getAttribute('aria-labelledby'), 'color-label') }
  } finally { app.unmount(); host.remove() }
})

test('ColorPicker hydrates multiple independently projected swatches', { timeout: 5000 }, async () => {
  const { renderToString } = await import('vue/server-renderer')
  const host = document.body.appendChild(document.createElement('div'))
  const color = shallowRef('#112233')
  const render = () => h(ColorPickerRoot, { modelValue: color.value, readonly: true }, () => [
    h(ColorPickerSwatch),
    h(ColorPickerSwatch, { 'aria-hidden': 'true' }),
    h(ColorPickerSwatch, { asChild: true }, () => h('img', { alt: 'Brand color' })),
  ])
  const app = createSSRApp({ render })
  const assertSwatches = (value) => {
    const [sample, decorative, image] = host.querySelectorAll('[data-part="swatch"]')
    assert.equal(host.querySelector('[data-part="root"]').getAttribute('aria-readonly'), null)
    assert.equal(sample.getAttribute('role'), 'img')
    assert.equal(sample.getAttribute('aria-label'), value)
    assert.equal(decorative.getAttribute('aria-label'), null)
    assert.equal(image.getAttribute('alt'), 'Brand color')
    assert.equal(image.getAttribute('aria-label'), null)
    assert.equal(decorative.dataset.color, sample.dataset.color)
    assert.equal(image.dataset.color, sample.dataset.color)
  }
  host.innerHTML = await renderToString(createSSRApp({ render }))
  assertSwatches('#112233')
  try {
    app.mount(host)
    await nextTick()
    assertSwatches('#112233')
    color.value = '#445566'
    await nextTick()
    await nextTick()
    assertSwatches('#445566')
  } finally { app.unmount(); host.remove() }
})

test('ColorPicker connects the parts that come and releases those that go, and leaves the others alone', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const visible = shallowRef(true), channel = shallowRef('red'), coordinate = shallowRef({ format: 'rgb', coordinate: 'red' }), title = shallowRef('first')
  const updates = []; let state
  const app = createApp({ render: () => h(ColorPickerRoot, { defaultValue: '#ff0000', title: title.value, 'onUpdate:modelValue': value => updates.push(value), 'onUpdate:draft': value => updates.push(value) }, {
    default: current => { state = current; return [h(ColorPickerTextInput), ...(visible.value ? [h(ColorPickerNativeInput), h(ColorPickerChannelInput, { channel: channel.value }), h(ColorPickerCoordinateInput, coordinate.value), h(ColorPickerHueSlider), h(ColorPickerAlphaSlider)] : [])] },
  }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const text = host.querySelector('[data-part="text-input"]'); text.focus(); let connects = 0
    const originalAdd = text.addEventListener; text.addEventListener = function (type, ...args) { if (type === 'input') connects++; return originalAdd.call(this, type, ...args) }
    title.value = 'second'; await drain(); assert.equal(document.activeElement, text)
    channel.value = 'blue'; coordinate.value = { format: 'hsl', coordinate: 'lightness' }; await drain()
    assert.deepEqual([host.querySelector('[data-part="coordinate-input"]').max, host.querySelector('[data-part="coordinate-input"]').value], ['100', '50'])
    const slider = host.querySelector('[data-part="channel-input"]'); assert.equal(slider.value, '0')
    slider.value = '51'; slider.dispatchEvent(new Event('input', { bubbles: true })); await drain(); assert.deepEqual([state.value.red, state.value.blue, updates.length], [255, 51, 1])
    const old = [...host.querySelectorAll('input')].filter(input => input !== text); visible.value = false; await drain()
    const count = updates.length, accepted = state.value
    for (const input of old) { input.value = input.type === 'color' ? '#00ff00' : '30'; input.dispatchEvent(new Event('input', { bubbles: true })) }
    await drain(); assert.equal(updates.length, count); assert.deepEqual(state.value, accepted)
    for (let turn = 0; turn < 3; turn++) { visible.value = true; await drain(); visible.value = false; await drain() }
    assert.equal(connects, 0, 'the text stays connected throughout'); assert.equal(document.activeElement, text)
  } finally { app.unmount(); host.remove() }
})
test('ColorPicker leaves a composition alone while parts come and go, and lets go of a composing text that is removed', async () => {
  const host = document.createElement('div'); document.body.append(host); const extra = shallowRef(false), showText = shallowRef(true); let state
  const app = createApp({ render: () => h(ColorPickerRoot, { defaultValue: '#ff0000' }, { default: current => { state = current; return [
    ...(showText.value ? [h(ColorPickerTextInput)] : []), h(ColorPickerChannelInput, { channel: 'blue' }), ...(extra.value ? [h(ColorPickerCoordinateInput, { format: 'rgb', coordinate: 'red' })] : []),
  ] } }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const input = host.querySelector('[data-part="text-input"]'), channel = host.querySelector('[data-part="channel-input"]'); let connects = 0
    const originalAdd = channel.addEventListener; channel.addEventListener = function (type, ...args) { if (type === 'input') connects++; return originalAdd.call(this, type, ...args) }
    input.dispatchEvent(new Event('compositionstart', { bubbles: true })); input.value = 'unfinished'; extra.value = true; await drain(); assert.equal(connects, 0); assert.equal(input.value, 'unfinished')
    input.dispatchEvent(new Event('compositionend', { bubbles: true })); await drain(); assert.equal(state.draft, 'unfinished')
    input.dispatchEvent(new Event('compositionstart', { bubbles: true })); showText.value = false; await drain()
    const draft = state.draft; input.value = 'stale'; input.dispatchEvent(new Event('compositionend', { bubbles: true })); input.dispatchEvent(new Event('input', { bubbles: true })); await drain(); assert.equal(state.draft, draft)
    extra.value = false; app.unmount(); await drain(); assert.equal(connects, 0, 'the channel stays connected throughout')
  } finally { if (host.firstChild !== null) app.unmount(); host.remove() }
})

for (const shape of ['none', 'value', 'draft', 'format', 'all']) test(`ColorPicker registered reset restores independent mount axes (${shape})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const controlledValue = shape === 'value' || shape === 'all', controlledDraft = shape === 'draft' || shape === 'all', controlledFormat = shape === 'format' || shape === 'all'
  const options = shallowRef({ defaultValue: '#ff0000', defaultFormat: 'hex', ...(controlledValue ? { modelValue: '#ff0000' } : {}),
    ...(controlledDraft ? { draft: null } : {}), ...(controlledFormat ? { format: 'hex' } : {}) })
  const updates = [], errors = []; let state
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'accent' }, { default: () => h(ColorPickerRoot, {
    ...options.value, 'onUpdate:modelValue': value => updates.push(value), 'onUpdate:draft': value => updates.push(value), 'onUpdate:format': value => updates.push(value),
  }, { default: current => { state = current; return [h(ColorPickerTextInput), h(ColorPickerChannelInput, { channel: 'green' }), h(ColorPickerFormatTrigger, { format: 'rgb' })] } }) }) }) })
  app.config.errorHandler = error => errors.push(error)
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const channel = host.querySelector('[data-part="channel-input"]'); channel.value = '200'; channel.dispatchEvent(new Event('input', { bubbles: true }))
    host.querySelector('[data-part="format-trigger"]').click(); await drain()
    options.value = { ...options.value, ...(controlledValue ? { modelValue: '#00ff00' } : {}), ...(controlledDraft ? { draft: 'controlled draft' } : {}), ...(controlledFormat ? { format: 'rgb' } : {}) }; await drain()
    const input = host.querySelector('[data-part="text-input"]')
    if (!controlledDraft) { input.value = 'invalid draft'; input.dispatchEvent(new Event('input', { bubbles: true })); await drain() }
    let connects = 0; const originalAdd = input.addEventListener
    input.addEventListener = function (type, ...args) { if (type === 'input') connects += 1; return originalAdd.call(this, type, ...args) }
    const count = updates.length, form = host.querySelector('form'); form.reset(); form.reset(); form.reset(); await drain()
    assert.deepEqual(state.value, controlledValue ? { red: 0, green: 255, blue: 0, alpha: 255 } : { red: 255, green: 0, blue: 0, alpha: 255 })
    assert.equal(state.draft, controlledDraft ? 'controlled draft' : null); assert.equal(state.format, controlledFormat ? 'rgb' : 'hex'); assert.equal(updates.length, count)
    assert.equal(connects, 0, 'a reset puts back values and keeps the connection')
    if (!controlledDraft) assert.equal(input.value, controlledValue ? controlledFormat ? 'rgb(0, 255, 0)' : '#00ff00' : controlledFormat ? 'rgb(255, 0, 0)' : '#ff0000')
    // A form gets the color as an owner does, whatever format it is shown in.
    if (!controlledDraft) assert.deepEqual(new FormData(form).getAll('accent'), [controlledValue ? '#00ff00' : '#ff0000'])
    assert.deepEqual(errors, [])
  } finally { app.unmount(); host.remove() }
})
test('ColorPicker keeps an unfinished text through other rules, and shows its color while it is disabled', async () => {
  const host = document.createElement('div'); document.body.append(host); const options = shallowRef({ defaultValue: '#ff0000', disabled: false })
  const errors = []; let state
  const app = createApp({ render: () => h(ColorPickerRoot, options.value, { default: current => { state = current; return h(ColorPickerTextInput) } }) })
  app.config.errorHandler = error => errors.push(error)
  try {
    app.mount(host); await nextTick(); const input = host.querySelector('input'); input.value = 'invalid draft'; input.dispatchEvent(new Event('input', { bubbles: true })); await nextTick()
    options.value = { ...options.value, allowAlpha: true, channelStep: 5 }; await nextTick(); assert.deepEqual([state.draft, input.value], ['invalid draft', 'invalid draft'])
    options.value = { ...options.value, disabled: true }; await nextTick(); options.value = { ...options.value, disabled: false }; await nextTick()
    assert.deepEqual(errors, []); assert.deepEqual(state.value, { red: 255, green: 0, blue: 0, alpha: 255 }); assert.equal(state.draft, null); assert.equal(input.value, '#ff0000')
  } finally { app.unmount(); host.remove() }
})
test('ColorPicker model projections follow accepted color generations independently of display format', async () => {
  const host = document.createElement('div'); document.body.append(host); const options = shallowRef({ modelValue: '#ff0000', format: 'rgb' }); let state
  const app = createApp({ render: () => h(ColorPickerRoot, options.value, { default: current => { state = current; return [
    h(ColorPickerCoordinateInput, { format: 'rgb', coordinate: 'red' }), h(ColorPickerCoordinateInput, { format: 'hsv', coordinate: 'hue' }),
  ] } }) })
  try {
    app.mount(host); await nextTick(); assert.equal(state.coordinates.find(value => value.coordinate === 'red').value, 255)
    options.value = { ...options.value, modelValue: '#00ff00' }; await nextTick(); await nextTick()
    assert.equal(state.coordinates.find(value => value.coordinate === 'red').value, 0)
    options.value = { ...options.value, format: 'hsv' }; await nextTick(); await nextTick()
    assert.equal(state.coordinates.find(value => value.coordinate === 'hue').value, 120)
    assert.equal(host.querySelector('[data-coordinate="red"]').value, '0'); assert.equal(host.querySelector('[data-coordinate="hue"]').value, '120')
  } finally { app.unmount(); host.remove() }
})
test('ColorPicker cancels queued reset work and native handlers when unmounted before reset flush', async () => {
  const host = document.createElement('div'); document.body.append(host); const updates = []
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'color' }, { default: () => h(ColorPickerRoot, {
    defaultValue: '#ff0000', 'onUpdate:draft': value => updates.push(value),
  }, { default: () => h(ColorPickerTextInput) }) }) }) })
  let unmounted = false
  try {
    app.mount(host); await nextTick(); await nextTick(); const input = host.querySelector('[data-part="text-input"]'); let connects = 0
    const originalAdd = input.addEventListener; input.addEventListener = function (type, ...args) { if (type === 'input') connects += 1; return originalAdd.call(this, type, ...args) }
    host.querySelector('form').reset(); app.unmount(); unmounted = true; await nextTick(); await nextTick()
    input.value = 'stale'; input.dispatchEvent(new Event('input', { bubbles: true })); assert.equal(connects, 0); assert.deepEqual(updates, [])
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

for (const [Root, Item, initial, changed, stateAttribute] of [
  [RadioGroupRoot, RadioGroupItem, 'a', 'b', 'aria-checked'],
  [SwitchRoot, null, true, false, 'aria-checked'],
]) for (const controlled of [false, true]) test(`${Root.name} registered reset retains mount baseline and controlled ownership (${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const options = shallowRef({ items: ['a', 'b'], defaultValue: initial, ...(controlled ? { modelValue: initial } : {}) })
  const updates = []
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'choice' }, {
    default: () => h(Root, { ...options.value, 'onUpdate:modelValue': value => updates.push(value) },
      Item ? { default: () => options.value.items.map(value => h(Item, { value }, () => value)) } : {}),
  }) }) })
  try {
    app.mount(host); await nextTick(); await nextTick()
    const form = host.querySelector('form')
    const controls = [...host.querySelectorAll(Item ? '[data-part="item"]' : '[role="switch"]')]
    controls[Item ? 1 : 0].click(); await nextTick()
    assert.equal(controls[0].getAttribute(stateAttribute), controlled ? 'true' : 'false')
    if (controlled) { options.value = { ...options.value, modelValue: changed }; await nextTick() }
    options.value = { ...options.value, defaultValue: changed }; await nextTick()
    const count = updates.length; form.reset(); await nextTick(); await nextTick()
    assert.equal(controls[0].getAttribute(stateAttribute), controlled ? 'false' : 'true')
    assert.equal(updates.length, count, 'reset does not emit a selection proposal')
    assert.deepEqual(new FormData(form).getAll('choice'), controlled ? Item ? ['b'] : [] : Item ? ['a'] : ['on'])
    if (Item && !controlled) {
      options.value = { ...options.value, items: ['b'] }; await nextTick()
      form.reset(); await nextTick(); await nextTick()
      assert.deepEqual(new FormData(form).getAll('choice'), [], 'removed baseline identities are reconciled against the current domain')
    }
  } finally { app.unmount(); host.remove() }
})

test('TextField edit snapshots use one native Form value and retire after reset', async () => {
  const host = document.createElement('div'); document.body.append(host); let field
  const updates = [], app = createApp({ render: () => h(FormRoot, {}, {
    default: () => h(FormField, { name: 'query' }, { default: () => h(TextField, {
      defaultValue: 'Address', ref: value => { if (value) field = value }, 'onUpdate:modelValue': value => updates.push(value),
    }) }),
  }) })
  const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const form = host.querySelector('form')
    const result = await field.replaceText({ snapshot: field.getTextSnapshot(), startCodeUnitOffset: 0, endCodeUnitOffset: 7, text: 'Ada' })
    assert.equal(result.status, 'accepted'); assert.deepEqual(new FormData(form).getAll('query'), ['Ada'])
    assert.deepEqual(updates, ['Ada']); form.reset(); await drain()
    assert.deepEqual(new FormData(form).getAll('query'), ['Address']); assert.deepEqual(updates, ['Ada'])
    const stale = await field.replaceText({ snapshot: result.snapshot, startCodeUnitOffset: 0, endCodeUnitOffset: 3, text: 'Other' })
    assert.equal(stale.reason, 'stale'); assert.deepEqual(new FormData(form).getAll('query'), ['Address'])
  } finally { app.unmount(); host.remove() }
})

test('a control shows the messages of its wrapper, then of its FormField, and never those of an outer control', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const language = ref('ko')
  const Named = defineComponent({ props: { text: String }, setup(props, { slots }) {
    provideFormControlMessages(issue => props.text ? `${language.value}:${props.text}:${issue}` : '')
    return () => slots.default()
  } })
  const required = (name, props, control) => h(FormField, { name, required: true, ...props }, { default: () => [control, h(FormMessage)] })
  const field = { messages: issue => `field:${issue}` }
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => [
    required('own', field, h(Named, { text: 'own' }, () => h(TextField))),
    required('field', field, h(TextField)),
    required('native', field, h('input')),
    required('silent', field, h(Named, {}, () => h(TextField))),
    required('browser', { messages: () => '' }, h(Named, {}, () => h(TextField))),
    required('nested', {}, h(Named, { text: 'outer' }, () => h(FormField, { name: 'inner', required: true }, { default: () => [h(TextField), h(FormMessage)] }))),
  ] }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  const shown = () => Object.fromEntries([...host.querySelectorAll('[data-part="message"]')].map(message => [message.closest('[data-part="field"]').querySelector('input').name, message.textContent]))
  try {
    app.mount(host); await drain(); const form = host.querySelector('form')
    form.requestSubmit(); await drain()
    const browser = host.querySelector('input[name="browser"]').validationMessage || 'browser is invalid.'
    const messages = shown()
    assert.equal(messages.own, 'ko:own:missing'); assert.equal(messages.field, 'field:missing'); assert.equal(messages.native, 'field:missing')
    assert.equal(messages.silent, 'field:missing', 'an empty text leaves the issue to the field')
    assert.equal(messages.browser, browser, 'then to the browser')
    assert.equal(messages.inner.includes('outer'), false)
    assert.equal([...form.elements].some(element => element.validity.customError), false)
    language.value = 'en'; form.requestSubmit(); await drain(); assert.equal(shown().own, 'en:own:missing')
    form.reset(); await drain(); await new Promise(resolve => setTimeout(resolve)); await drain()
    assert.equal(shown().own ?? '', '')
  } finally { app.unmount(); host.remove() }
})

test('a control outside a FormField shows the messages of its wrapper in the native bubble', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const value = ref(''), checked = ref(false)
  const Named = defineComponent({ setup(_props, { slots }) { provideFormControlMessages(issue => `ko:${issue}`); return () => slots.default() } })
  const app = createApp({ render: () => h('form', {}, [
    h(Named, {}, () => h(TextField, { required: true, modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next } })),
    h(Named, {}, () => h(CheckboxRoot, { required: true, name: 'terms', modelValue: checked.value })),
  ]) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const [text, checkbox] = host.querySelectorAll('input')
    const invalid = element => element.dispatchEvent(new Event('invalid', { cancelable: true }))
    invalid(text); invalid(checkbox)
    assert.equal(text.validationMessage, 'ko:missing'); assert.equal(checkbox.validationMessage, 'ko:missing')
    value.value = 'filled by the application'; checked.value = true; await drain()
    assert.equal(text.validity.valid, true); assert.equal(checkbox.validity.valid, true)
    invalid(text); app.unmount(); assert.equal(text.validity.customError, false)
    invalid(text); assert.equal(text.validity.customError, false)
  } finally { host.remove() }
})

test('an empty required radio group takes focus at the item that Tab reaches', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'plan', required: true }, { default: () =>
    h(RadioGroupRoot, { items: ['a', 'b'], disabledItems: ['a'] }, () => ['a', 'b'].map(value => h(RadioGroupItem, { value }, () => value))) }) }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); host.querySelector('form').requestSubmit(); await drain()
    assert.equal(document.activeElement, host.querySelectorAll('[role="radio"]')[1])
  } finally { app.unmount(); host.remove() }
})

test('derived Form reset stays within its originating field and unregisters with its control', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const visible = shallowRef(true); let resets = 0
  const Wrapped = defineComponent({ setup() {
    provideFormControlReset(() => { resets += 1 })
    return () => [h(TextField, { defaultValue: 'Primary' }), h(FormField, { name: 'nested' }, { default: () => h(TextField, { defaultValue: 'Nested' }) })]
  } })
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'primary' }, { default: () => visible.value ? h(Wrapped) : null }) }) })
  try {
    app.mount(host); await nextTick(); await nextTick(); const form = host.querySelector('form')
    form.reset(); await nextTick(); await nextTick(); assert.equal(resets, 1)
    assert.deepEqual(new FormData(form).getAll('primary'), ['Primary']); assert.deepEqual(new FormData(form).getAll('nested'), ['Nested'])
    visible.value = false; await nextTick(); form.reset(); await nextTick(); assert.equal(resets, 1)
  } finally { app.unmount(); host.remove() }
})

for (const selectionMode of ['single', 'multiple']) test(`Listbox disabled submission follows its native owner while readonly preserves the selected value (${selectionMode})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const flags = shallowRef({ disabled: false, readonly: true }), proposals = []
  const app = createApp({ render: () => h('form', {}, [h(ListboxRoot, {
    items: ['a', 'b'], selectionMode, defaultValue: selectionMode === 'single' ? 'b' : ['b'],
    name: 'selection', ...flags.value, 'onUpdate:modelValue': value => proposals.push(value),
  }, { default: () => ['a', 'b'].map(value => h(ListboxItem, { value }, () => value)) })]) })
  try {
    app.mount(host); await nextTick(); const form = host.querySelector('form'), select = host.querySelector('select')
    assert.equal(select.multiple, selectionMode === 'multiple'); assert.deepEqual(new FormData(form).getAll('selection'), ['b'])
    flags.value = { disabled: true, readonly: false }; await nextTick()
    // Happy DOM does not omit disabled selects from FormData; inspect the real target flag.
    assert.equal(select.disabled, true); assert.equal(select.value, 'b')
    flags.value = { disabled: false, readonly: true }; await nextTick()
    assert.equal(select.disabled, false); assert.deepEqual(new FormData(form).getAll('selection'), ['b'])
    assert.equal(host.querySelector('select'), select); assert.deepEqual(proposals, [])
  } finally { app.unmount(); host.remove() }
})

for (const selectionMode of ['single', 'multiple']) for (const controlled of [false, true]) test(`Listbox registered reset reconciles its mount baseline against the current domain (${selectionMode}/${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const initial = selectionMode === 'single' ? 'a' : ['a', 'b']
  const options = shallowRef({ items: ['a', 'b'], selectionMode, required: true, defaultValue: initial, ...(controlled ? { modelValue: initial } : {}) })
  const updates = []; let state, unmounted = false
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'choice' }, {
    default: () => h(ListboxRoot, { ...options.value, 'onUpdate:modelValue': value => updates.push(value) }, {
      default: current => { state = current; return options.value.items.map(value => h(ListboxItem, { value }, () => value)) },
    }),
  }) }) })
  try {
    app.mount(host); await nextTick(); await nextTick(); const form = host.querySelector('form')
    if (controlled) { options.value = { ...options.value, modelValue: selectionMode === 'single' ? 'b' : ['b'] }; await nextTick() }
    options.value = { ...options.value, items: ['b'], defaultValue: selectionMode === 'single' ? 'b' : [] }; await nextTick()
    const proposals = updates.length; form.reset(); await nextTick(); await nextTick()
    const expected = selectionMode === 'single' && !controlled ? [''] : ['b']
    assert.deepEqual(new FormData(form).getAll('choice'), expected)
    assert.equal(host.querySelector('select').checkValidity(), !(selectionMode === 'single' && !controlled))
    assert.deepEqual(state.value, selectionMode === 'single' ? expected[0] || null : expected)
    assert.equal(state.highlightedValue, 'b'); assert.equal(updates.length, proposals)
    host.querySelector('[role="option"]').click(); await nextTick()
    const retainedValue = state.value
    form.reset(); app.unmount(); unmounted = true; await nextTick()
    assert.deepEqual(state.value, retainedValue, 'queued reset cannot publish after its owner unmounts')
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

for (const controlled of [0, 2, 5, 7]) test(`Combobox registered reset retains mount defaults and independent controlled axes (${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const items = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }]
  const options = shallowRef({ items, defaultValue: 'a', defaultInputValue: 'Alpha', defaultOpen: false,
    ...(controlled & 1 ? { modelValue: 'a' } : {}), ...(controlled & 2 ? { inputValue: 'Alpha' } : {}), ...(controlled & 4 ? { open: false } : {}) })
  const events = []; let state, unmounted = false
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'service' }, {
    default: () => h(ComboboxRoot, { ...options.value, position: false, label: 'Service',
      'onUpdate:modelValue': value => events.push(['value', value]), 'onUpdate:inputValue': value => events.push(['input', value]),
      'onUpdate:open': value => events.push(['open', value]),
    }, { default: current => { state = current; return [h(ComboboxInput), h(ComboboxContent, {}, {
      default: () => options.value.items.map(item => h(ComboboxItem, { value: item.id }, () => item.label)),
    })] } }),
  }) }) })
  try {
    app.mount(host); await drain(); const form = host.querySelector('form'), input = host.querySelector('input')
    options.value = { ...options.value, defaultValue: 'b', defaultInputValue: 'Later default', defaultOpen: true,
      ...(controlled & 1 ? { modelValue: 'b' } : {}), ...(controlled & 2 ? { inputValue: 'Beta' } : {}), ...(controlled & 4 ? { open: true } : {}) }; await drain()
    input.value = 'Beta'; input.setSelectionRange(4, 4); input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); await drain()
    input.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); await drain()
    host.querySelectorAll('[role="option"]')[1].click(); await drain()
    const count = events.length; form.reset(); await drain()
    assert.equal(state.value, controlled & 1 ? 'b' : 'a'); assert.equal(state.inputValue, controlled & 2 ? 'Beta' : 'Alpha')
    assert.equal(state.open, Boolean(controlled & 4)); assert.equal(input.value, state.inputValue)
    assert.deepEqual(new FormData(form).getAll('service'), [state.inputValue]); assert.equal(events.length, count, 'reset does not propose new controlled values')
    options.value = { ...options.value, items: [items[1]] }; await drain(); form.reset(); await drain()
    assert.equal(state.value, controlled & 1 ? 'b' : 'a', 'a value stays also while the candidates do not hold it')
    assert.equal(state.inputValue, controlled & 2 ? 'Beta' : 'Alpha')
    form.reset(); const retained = input.value; app.unmount(); unmounted = true; await drain(); assert.equal(input.value, retained)
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

test('[HYD-08] Select FormField hydration preserves labels, explicit submission metadata, editing and reset', async () => {
  const { renderToString } = await import('vue/server-renderer')
  const warnings = []
  const originalWarn = console.warn
  const host = document.createElement('div'); document.body.append(host)
  const triggerKey = ref(0)
  const fields = new Map()
  const view = () => h(FormRoot, {}, {
    default: () => ['choice', 'other'].map((name, index) => h(FormField, { name, required: true }, {
      default: field => { fields.set(name, field); return [h(FormLabel, {}, () => name),
        h(SelectRoot, { items: ['a', 'b'], defaultValue: 'a', position: false,
          ...(index === 1 ? { name: 'explicit', required: false } : {}) }, {
          default: () => [h(SelectTrigger, { key: triggerKey.value }, () => h(SelectValue)),
            h(SelectContent, {}, () => ['a', 'b'].map(value => h(SelectItem, { value }, () => value)))],
        })] },
    })),
  })
  const app = createSSRApp({ render: view })
  try {
    host.innerHTML = await renderToString(createSSRApp({ render: view }))
    const ids = [...host.querySelectorAll('[id]')].map(element => element.id)
    assert.deepEqual([...new FormData(host.querySelector('form'))], [['choice', 'a'], ['explicit', 'a']])
    console.warn = (...args) => { warnings.push(args.join(' ')) }
    app.mount(host)
    for (let turn = 0; turn < 5; turn++) await nextTick()
    assert.deepEqual([...host.querySelectorAll('[id]')].map(element => element.id), ids)
    const labels = [...host.querySelectorAll('label')]
    const triggers = [...host.querySelectorAll('[data-part="trigger"]')]
    assert.equal(labels[0].control, triggers[0]); assert.equal(labels[1].control, triggers[1])
    assert.equal(host.querySelectorAll('select')[1].required, false)
    triggers[0].focus()
    triggers[0].dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await nextTick()
    host.querySelectorAll('[data-scope="select"][data-part="item"]')[1].click()
    for (let turn = 0; turn < 5; turn++) await nextTick()
    assert.deepEqual(new FormData(host.querySelector('form')).getAll('choice'), ['b'])
    assert.equal(fields.get('choice').dirty, true)
    host.querySelector('form').reset()
    for (let turn = 0; turn < 5; turn++) await nextTick()
    assert.deepEqual(new FormData(host.querySelector('form')).getAll('choice'), ['a'])
    assert.equal(fields.get('choice').dirty, false)
    triggerKey.value++
    for (let turn = 0; turn < 5; turn++) await nextTick()
    assert.equal(host.querySelector('label').control, host.querySelector('[data-part="trigger"]'))
    assert.deepEqual(new FormData(host.querySelector('form')).getAll('choice'), ['a'])
    assert.equal(warnings.some(message => /hydration|mismatch|multiple active/i.test(message)), false, warnings.join('\n'))
  } finally { console.warn = originalWarn; app.unmount(); host.remove() }
})

test('[HYD-09] composite labels and native metadata remain stable through hydration and field updates', async () => {
  const { renderToString } = await import('vue/server-renderer')
  const flags = ref(false), override = ref(false), label = ref('Choice'), warnings = []
  const fields = new Map()
  const originalWarn = console.warn
  let resets = 0, reentrantReset = false
  const controls = [
    [CheckboxRoot, { defaultValue: true }],
    [RadioGroupRoot, { items: ['a', 'b'], defaultValue: 'a' }],
    [ListboxRoot, { items: ['a', 'b'], defaultValue: 'a' }],
    [CheckboxGroupRoot, { items: ['a', 'b'], defaultValue: ['a'] }],
  ]
  const view = () => h(FormRoot, {
    onReset: () => {
      resets++
      if (reentrantReset && resets === 1) {
        reentrantReset = false
        queueMicrotask(() => host.querySelector('form').reset())
      }
    },
  }, () => controls.map(([Control, props], index) => h(FormField, {
    name: `choice${index}`, required: flags.value, disabled: flags.value,
  }, { default: field => { fields.set(index, field); return [h(FormLabel, {}, () => label.value), h(Control, { ...props, 'aria-label': `Authored ${index}`, ...(override.value ? { name: undefined, required: false, disabled: false } : {}) })] } })))
  const host = document.createElement('div'); document.body.append(host)
  const app = createSSRApp({ render: view })
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  try {
    host.innerHTML = await renderToString(createSSRApp({ render: view }))
    const before = host.innerHTML
    console.warn = (...args) => warnings.push(args.join(' '))
    app.mount(host); await drain()
    assert.equal(host.querySelectorAll('[data-part="label"]').length, 4)
    assert.equal(host.querySelectorAll('[data-part="label"][for]').length, 0)
    const names = [...host.querySelectorAll('input,select')].map(element => element.name)
    assert.deepEqual(names, ['choice0', 'choice1', 'choice1', 'choice2', 'choice3'])
    assert.ok(before.includes('aria-labelledby='))
    const checkboxGroup = host.querySelector('[data-scope="checkbox-group"]')
    assert.match(before, /aria-label="Authored 3"/)
    assert.equal(checkboxGroup.getAttribute('aria-label'), 'Authored 3')
    flags.value = true; label.value = 'Updated'; await drain()
    assert.ok([...host.querySelectorAll('input,select')].every(element => element.disabled))
    override.value = true; await drain()
    assert.ok([...host.querySelectorAll('input,select')].every(element => !element.disabled && !element.required && !element.hasAttribute('name')))
    override.value = false; flags.value = false; await drain()
    assert.deepEqual([...host.querySelectorAll('input,select')].map(element => element.name), names)
    const checkbox = host.querySelector('[data-scope="checkbox"][data-part="root"]')
    const listbox = host.querySelector('[role="listbox"]')
    const edit = () => {
      checkbox.click()
      for (const key of ['End', ' ']) listbox.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }
    edit(); await drain()
    assert.equal(fields.get(0).dirty, true); assert.equal(fields.get(2).dirty, true)
    reentrantReset = true; host.querySelector('form').reset(); await drain()
    assert.equal(resets, 2)
    assert.equal(fields.get(0).dirty, false); assert.equal(fields.get(2).dirty, false)
    edit(); await drain()
    assert.equal(fields.get(0).dirty, true); assert.equal(fields.get(2).dirty, true)
    assert.equal(warnings.some(message => /hydration|mismatch|multiple active/i.test(message)), false, warnings.join('\n'))
  } finally { console.warn = originalWarn; app.unmount(); host.remove() }
})

test('range fields inherit reactive constraints without replacing accepted endpoint values', async () => {
  const enabled = ref(false), host = document.createElement('div'); document.body.append(host)
  const initial = { start: { year: 2026, month: 10, day: 1 }, end: { year: 2026, month: 10, day: 2 } }
  const app = createApp({ render: () => h(FormRoot, {}, () => h(FormField, {
    name: 'dates', disabled: enabled.value, readonly: enabled.value, required: enabled.value,
  }, () => [h(FormLabel, {}, () => 'Dates'), h(DateRangeFieldRoot, { defaultValue: initial }, () => [h(DateRangeFieldStartInput), h(DateRangeFieldEndInput)])])) })
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const inputs = [...host.querySelectorAll('input')]
    inputs[0].value = '2026-09-30'; inputs[0].dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }))
    inputs[0].dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await drain()
    const accepted = inputs.map(element => element.value)
    enabled.value = true; await drain()
    assert.ok(inputs.every(element => element.disabled && element.readOnly && element.required))
    assert.deepEqual(inputs.map(element => element.value), accepted)
    enabled.value = false; await drain()
    assert.ok(inputs.every(element => !element.disabled && !element.readOnly && !element.required))
    assert.deepEqual(inputs.map(element => element.value), accepted)
  } finally { app.unmount(); host.remove() }
})

test('inherited interaction flags govern controllers and release cleanly with field updates', async () => {
  const { DateField } = await import('../.verification-dist/temporal/date-field.js')
  const readonly = ref(true), disabled = ref(false), overrides = ref(false), states = new Map(), proposals = []
  const host = document.createElement('div'); document.body.append(host)
  const controls = [
    ['check', CheckboxRoot, { defaultValue: false }, () => 'Check'],
    ['list', ListboxRoot, { items: ['a', 'b'], defaultValue: 'a' }, () => ['a', 'b'].map(value => h(ListboxItem, { value }, () => value))],
    ['select', SelectRoot, { items: ['a', 'b'], defaultValue: 'a', position: false }, () => [h(SelectTrigger, {}, () => 'Pick'), h(SelectContent, {}, () => ['a', 'b'].map(value => h(SelectItem, { value }, () => value)))]],
  ]
  const app = createApp({ render: () => h(FormRoot, {}, () => [
    ...controls.map(([name, Control, props, children]) => h(FormField, { id: name, name, disabled: disabled.value, readonly: readonly.value }, () =>
      h(Control, { ...props, ...(overrides.value ? { disabled: false, readonly: false } : {}), 'onUpdate:modelValue': value => proposals.push([name, value]) }, {
        default: current => { states.set(name, current); return children() },
      }))),
    h(FormField, { id: 'date', name: 'date', readonly: readonly.value, disabled: disabled.value }, () =>
      h(DateField, { defaultValue: { year: 2026, month: 10, day: 1 } })),
  ]) })
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const checkbox = host.querySelector('#check-control'), listItem = host.querySelectorAll('#list-control [role="option"]')[1]
    checkbox.click(); listItem.click()
    const date = host.querySelector('#date-control'); date.setSelectionRange(0, 0)
    date.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await drain()
    assert.equal(states.get('check').checked, false)
    assert.deepEqual(proposals, [])
    assert.equal(date.value, '2026-10-01')
    disabled.value = true; await drain()
    assert.equal(checkbox.disabled, true)
    assert.equal(host.querySelector('#select-control').disabled, true)
    assert.ok([...states.values()].every(state => state.disabled && state.readonly))
    overrides.value = true; await drain()
    assert.ok([...states.values()].every(state => !state.disabled && !state.readonly))
    checkbox.click(); listItem.click(); await drain()
    assert.equal(states.get('check').checked, true)
    assert.deepEqual(proposals, [['check', true], ['list', 'b']])
    readonly.value = false; disabled.value = false; await drain()
    date.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await drain()
    assert.equal(date.value, '2027-10-01')
  } finally { app.unmount(); host.remove() }
})

test('picker native parts preserve authored empty metadata through hydration, field updates and replacement', async () => {
  const { renderToString } = await import('vue/server-renderer')
  const { DatePickerRoot, DatePickerInput, DatePickerTrigger, DatePickerContent, DatePickerGrid } = await import('../.verification-dist/temporal/date-picker.js')
  const metadata = ref({ name: undefined, form: undefined }), fieldName = ref('when'), inputKey = ref(0)
  const date = { year: 2026, month: 10, day: 1 }, warnings = [], originalWarn = console.warn
  const view = () => h(FormRoot, { id: 'picker-form' }, () => h(FormField, { name: fieldName.value, form: 'picker-form', required: true }, () => [
    h(FormLabel, {}, () => 'When'), h(DatePickerRoot, { defaultValue: date, defaultHighlightedValue: date, position: false }, () => [
      h(DatePickerInput, { key: inputKey.value, ...metadata.value }), h(DatePickerTrigger, {}, () => 'Pick'), h(DatePickerContent, {}, () => h(DatePickerGrid)),
    ]),
  ]))
  const host = document.createElement('div'); document.body.append(host)
  const app = createSSRApp({ render: view })
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  try {
    host.innerHTML = await renderToString(createSSRApp({ render: view }))
    let input = host.querySelector('input')
    assert.equal(input.hasAttribute('name'), false); assert.equal(input.hasAttribute('form'), false)
    console.warn = (...args) => warnings.push(args.join(' '))
    app.mount(host); await drain(); input = host.querySelector('input')
    assert.equal(input.hasAttribute('name'), false); assert.equal(input.hasAttribute('form'), false)
    const value = input.value
    metadata.value = {}; await drain()
    assert.equal(input.name, 'when'); assert.equal(input.getAttribute('form'), 'picker-form')
    metadata.value = { name: 'override', form: undefined }; await drain()
    fieldName.value = 'later'; await drain()
    assert.equal(input.name, 'override'); assert.equal(input.hasAttribute('form'), false)
    metadata.value = { name: undefined, form: undefined }; await drain()
    fieldName.value = 'latest'; await drain()
    assert.equal(input.hasAttribute('name'), false); assert.equal(input.hasAttribute('form'), false)
    assert.equal(host.querySelector('input'), input); assert.equal(input.value, value)
    inputKey.value++; await drain()
    assert.notEqual(host.querySelector('input'), input)
    assert.equal(host.querySelector('input').hasAttribute('name'), false)
    assert.equal(host.querySelector('input').hasAttribute('form'), false)
    assert.equal(warnings.some(message => /hydration|mismatch|multiple active/i.test(message)), false, warnings.join('\n'))
  } finally { console.warn = originalWarn; app.unmount(); host.remove() }
})

test('native part registrations follow added and removed owner overrides', async () => {
  const overrides = ref({ disabled: false, readonly: false }), host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(FormRoot, {}, () => h(FormField, { name: 'amount', disabled: true, readonly: true }, () =>
    h(SpinButtonRoot, { min: 0, max: 10, defaultValue: 5, ...overrides.value }, () => h(SpinButtonInput)))) })
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const input = host.querySelector('input')
    for (const [props, expected] of [[{}, true], [{ disabled: false, readonly: false }, false], [{}, true]]) {
      overrides.value = props; await drain()
      assert.equal(input.disabled, expected); assert.equal(input.readOnly, expected)
      assert.equal(input.value, '5'); assert.equal(host.querySelector('input'), input)
    }
  } finally { app.unmount(); host.remove() }
})

for (const [initial, expected] of [[{ defaultValue: 'b' }, 'b'], [{ modelValue: 'b', defaultValue: 'a' }, 'b'], [{ modelValue: null, defaultValue: 'a' }, '']]) {
  test(`Select SSR encodes initial native selection for ${JSON.stringify(initial)}`, async () => {
    const { renderToString } = await import('vue/server-renderer')
    const html = await renderToString(createSSRApp({ render: () => h(SelectRoot, { ...initial, items: ['a', 'b'], name: 'service', label: 'Service', position: false }, {
      default: () => [h(SelectTrigger, {}, () => 'Choose'), h(SelectContent, {}, { default: () => ['a', 'b'].map(value => h(SelectItem, { value }, () => value)) })],
    }) }))
    const form = document.createElement('form'); form.innerHTML = html
    // Verify encoded defaults; physical initial FormData remains maintainer-owned.
    assert.equal(form.querySelector('select').getAttribute('name'), 'service')
    assert.equal(form.querySelector('option[selected]').getAttribute('value'), expected)
    assert.equal(form.querySelectorAll('select').length, 1); assert.equal(form.querySelectorAll('option[selected]').length, 1)
  })
}

for (const unmountOnExit of [false, true]) for (const controlled of [0, 1, 2, 3]) test(`Select registered reset preserves mount defaults and independent controlled axes (${controlled}/${unmountOnExit})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const options = shallowRef({ items: ['a', 'b'], defaultValue: 'a', defaultOpen: false,
    ...(controlled & 1 ? { modelValue: 'a' } : {}), ...(controlled & 2 ? { open: false } : {}) })
  const events = []; let state, unmounted = false
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'service' }, {
    default: () => h(SelectRoot, { ...options.value, unmountOnExit, label: 'Service', position: false,
      'onUpdate:modelValue': value => events.push(['value', value]), 'onUpdate:open': value => events.push(['open', value]),
    }, { default: current => { state = current; return [h(SelectTrigger, {}, () => 'Choose'), h(SelectContent, {}, {
      default: () => options.value.items.map(value => h(SelectItem, { value }, () => value)),
    })] } }),
  }) }) })
  try {
    app.mount(host); await drain(); const form = host.querySelector('form'), trigger = host.querySelector('button'), select = host.querySelector('select')
    options.value = { ...options.value, defaultValue: 'b', defaultOpen: true,
      ...(controlled & 1 ? { modelValue: 'b' } : {}), ...(controlled & 2 ? { open: true } : {}) }; await drain()
    trigger.click(); await drain(); host.querySelectorAll('[role=option]')[1].click(); await drain()
    assert.deepEqual(new FormData(form).getAll('service'), ['b'])
    const count = events.length; form.reset(); form.reset(); form.reset(); await drain()
    assert.equal(state.value, controlled & 1 ? 'b' : 'a'); assert.equal(state.open, Boolean(controlled & 2))
    assert.deepEqual(new FormData(form).getAll('service'), [controlled & 1 ? 'b' : 'a']); assert.equal(events.length, count, 'reset does not propose controlled state changes')
    assert.equal(host.querySelector('select') === select, true); assert.equal(host.querySelector('button') === trigger, true)
    options.value = { ...options.value, items: ['b'] }; await drain(); form.reset(); await drain()
    assert.equal(state.value, controlled & 1 ? 'b' : null, 'the existing reconciliation owner removes unavailable mount identities')
    const retained = state.value; form.reset(); app.unmount(); unmounted = true; await drain(); assert.equal(state.value, retained)
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

for (const popup of [false, true]) for (const controlled of popup ? [0, 1, 2, 3] : [0, 1]) test(`Cascade registered reset preserves mount defaults and controlled ownership (${popup}/${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const nodes = [{ id: 'branch', parentID: null }, { id: 'a', parentID: 'branch' }, { id: 'b', parentID: 'branch' }]
  const options = shallowRef({ nodes, defaultValue: 'a', defaultOpen: false,
    ...(controlled & 1 ? { modelValue: 'a' } : {}), ...(controlled & 2 ? { open: false } : {}) })
  const Root = popup ? CascadeSelectRoot : CascadeListRoot
  const Column = popup ? CascadeSelectColumn : CascadeListColumn
  const Item = popup ? CascadeSelectItem : CascadeListItem
  const events = []; let state, unmounted = false
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  const columns = current => current.columns.map((_, depth) => h(Column, { depth, label: `Level ${depth + 1}` }, {
    default: ({ items }) => items.map(value => h(Item, { value }, () => value)),
  }))
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'choice' }, {
    default: () => h(Root, { ...options.value, position: false, label: 'Choice',
      'onUpdate:modelValue': value => events.push(['value', value]), 'onUpdate:open': value => events.push(['open', value]),
    }, { default: current => { state = current; return popup
      ? [h(CascadeSelectTrigger, {}, () => 'Choose'), h(CascadeSelectContent, {}, { default: columns })]
      : columns(current) } }),
  }) }) })
  try {
    app.mount(host); await drain(); const form = host.querySelector('form')
    options.value = { ...options.value, defaultValue: 'b', defaultOpen: true,
      ...(controlled & 1 ? { modelValue: 'b' } : {}), ...(controlled & 2 ? { open: true } : {}) }; await drain()
    if (popup && !(controlled & 2)) { host.querySelector('[data-part="trigger"]').click(); await drain() }
    host.querySelector(`[data-sectile-cascade-${popup ? 'select' : 'list'}-id="b"]`).click(); await drain()
    if (popup && !state.open) { host.querySelector('[data-part="trigger"]').click(); await drain() }
    const count = events.length; form.reset(); await drain()
    assert.equal(state.value, controlled & 1 ? 'b' : 'a')
    if (popup) assert.equal(state.open, Boolean(controlled & 2))
    assert.deepEqual(new FormData(form).getAll('choice'), [state.value])
    assert.equal(events.length, count, 'reset does not emit value/open proposals')
    options.value = { ...options.value, nodes: nodes.filter(node => node.id !== 'a') }; await drain()
    const beforeDomainReset = events.length; form.reset(); await drain()
    assert.equal(state.value, controlled & 1 ? 'b' : null)
    assert.deepEqual(new FormData(form).getAll('choice'), [state.value ?? ''])
    assert.equal(events.length, beforeDomainReset)
    const retained = state; form.reset(); app.unmount(); unmounted = true; await drain()
    assert.equal(state, retained, 'queued reset cannot publish after unmount')
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

for (const controlled of [false, true]) test(`PinInput registered reset restores native cells without taking controlled ownership (${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const options = shallowRef({ length: 4, defaultValue: '12', ...(controlled ? { modelValue: '12' } : {}) })
  const values = [], completions = []; let state, unmounted = false
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'code' }, {
    default: () => h(PinInputRoot, { ...options.value, label: 'Code', 'onUpdate:modelValue': value => values.push(value), onComplete: value => completions.push(value) }, {
      default: current => { state = current; return Array.from({ length: options.value.length }, (_, index) => h(PinInputInput, { index, key: index })) },
    }),
  }) }) })
  try {
    app.mount(host); await drain(); const form = host.querySelector('form'), inputs = [...host.querySelectorAll('[data-part="input"]')]
    inputs[2].focus(); inputs[2].value = '3'; inputs[2].dispatchEvent(new Event('input', { bubbles: true })); await drain()
    options.value = { ...options.value, defaultValue: '34', ...(controlled ? { modelValue: '34' } : {}) }; await drain()
    assert.deepEqual(inputs.map(input => input.value), controlled ? ['3', '4', '', ''] : ['1', '2', '3', ''])
    const beforeValues = values.length, beforeComplete = completions.length; form.reset(); await drain()
    assert.equal(state.value, controlled ? '34' : '12')
    assert.deepEqual(inputs.map(input => input.value), controlled ? ['3', '4', '', ''] : ['1', '2', '', ''])
    assert.deepEqual(new FormData(form).getAll('code'), [state.value])
    assert.equal(values.length, beforeValues); assert.equal(completions.length, beforeComplete)
    form.reset(); const retained = inputs.map(input => input.value); app.unmount(); unmounted = true; await drain()
    assert.deepEqual(inputs.map(input => input.value), retained, 'queued reset cannot rewrite retired inputs')
  } finally { if (!unmounted) app.unmount(); host.remove() }
})

test('TagsInput updates localized removal names without reconnecting native input or changing values', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const options = shallowRef({ defaultValue: ['서울', '부산'], removeLabel: (value, index) => `${index + 1}번째 ${value} 삭제` })
  const values = [], app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'places' }, {
    default: () => h(TagsInputRoot, { ...options.value, label: 'Places', 'onUpdate:modelValue': value => values.push(value) }, {
      default: state => [h(TagsInputInput), ...state.value.map((value, index) => h(TagsInputItem, { index, key: index }, { default: () => h(TagsInputItemDelete, {}, () => value) }))],
    }),
  }) }) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const input = host.querySelector('[data-part="input"]'), form = host.querySelector('form')
    let connections = 0; const originalAdd = input.addEventListener
    input.addEventListener = function (type, ...args) { if (type === 'input') connections += 1; return originalAdd.call(this, type, ...args) }
    const buttons = [...host.querySelectorAll('button')]; assert.equal(buttons[0].getAttribute('aria-label'), '1번째 서울 삭제')
    buttons[0].focus(); options.value = { ...options.value, removeLabel: value => `Delete ${value}` }; await drain()
    assert.equal(buttons[0].getAttribute('aria-label'), 'Delete 서울'); assert.equal(connections, 0); assert.ok(document.activeElement === buttons[0])
    assert.deepEqual(new FormData(form).getAll('places'), ['서울', '부산']); assert.deepEqual(values, [])
    buttons[0].click(); await drain(); assert.deepEqual(values, [['부산']])
    assert.equal(host.querySelector('[data-part="item-delete"]').getAttribute('aria-label'), 'Delete 부산')
  } finally { app.unmount(); host.remove() }
})

test('TagsInput splitPaste adds delimited pasted tags and tells what it added and skipped', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const values = [], changes = []
  const app = createApp({ render: () => h(TagsInputRoot, { defaultValue: ['서울'], splitPaste: true, label: 'Places',
    'onUpdate:modelValue': value => values.push(value), onAnnounce: ({ added, removed, skipped }) => changes.push([added, removed, skipped]) }, {
    default: () => h(TagsInputInput),
  }) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const input = host.querySelector('[data-part="input"]')
    const event = new window.Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => '부산,서울\n대구' } })
    input.dispatchEvent(event); await drain()
    assert.equal(event.defaultPrevented, true); assert.deepEqual(values, [['서울', '부산', '대구']]); assert.deepEqual(changes, [[['부산', '대구'], [], ['서울']]])
  } finally { app.unmount(); host.remove() }
})

test('native and composite Form callback slots are captured once', async () => {
  for (const composite of [false, true]) {
    const reads = { reset: 0, getValue: 0, isValueEqual: 0 }
    const host = document.createElement('div')
    const app = createApp({ setup() {
      const element = shallowRef(null)
      const options = {
        get reset() { reads.reset += 1; return () => {} },
        get getValue() { reads.getValue += 1; return () => 'owned' },
        get isValueEqual() { reads.isValueEqual += 1; return Object.is },
      }
      if (composite) useCompositeFormControl(Object.defineProperty(options, 'root', { value: element }))
      else useNativeInputFormControl(element, options)
      return () => h('input', { ref: (value) => { element.value = value } })
    } })
    app.mount(host)
    await nextTick()
    assert.deepEqual(reads, { reset: 1, getValue: 1, isValueEqual: 1 })
    app.unmount()
  }
})

test('a scoped inactive FormField retains registration and pauses its observer beneath an active Form', async () => {
  const { HostProvider } = await import('../.verification-dist/host-provider.js')
  const host = document.createElement('div'); document.body.append(host)
  const available = shallowRef(true), name = shallowRef('email'), errors = [], liveObservers = new Set()
  const NativeObserver = globalThis.MutationObserver
  globalThis.MutationObserver = class extends NativeObserver {
    observe(...args) { super.observe(...args); liveObservers.add(this) }
    disconnect() { super.disconnect(); liveObservers.delete(this) }
  }
  let controller
  const Observer = defineComponent({ setup() { controller = useFormFieldController('email'); return () => null } })
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => [h(Observer),
    h(HostProvider, { active: available }, { default: () => h(FormField, { id: 'email', name: name.value }, { default: () => h('input') }) }),
  ] }) })
  app.config.errorHandler = error => errors.push(error); app.mount(host)
  try {
    await drain(); const input = host.querySelector('input'), field = host.querySelector('[data-part=field]')
    input.value = 'accepted'; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('blur')); await drain()
    controller.upsertIssue({ id: 'retained', source: 'server', fieldID: 'email', message: 'Retained' }); await drain()
    for (let cycle = 0; cycle < 3; cycle++) {
      const accepted = controller.state.value; assert.equal(liveObservers.size, 1)
      available.value = false; await drain(); assert.equal(liveObservers.size, 0); assert.equal(field.inert, true)
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('blur')); await drain()
      assert.equal(controller.state.value, accepted)
      name.value = `email${cycle}`; await drain(); assert.equal(liveObservers.size, 0)
      available.value = true; await drain(); assert.equal(liveObservers.size, 1); assert.equal(field.inert, false)
      assert.equal(host.querySelector('input'), input); assert.equal(controller.state.value.dirty, true); assert.equal(controller.state.value.touched, true)
      assert.equal(controller.state.value.issues[0].id, 'retained'); assert.equal(controller.state.value.name, `email${cycle}`)
    }
    available.value = false; await drain(); const query = field.querySelectorAll, failure = new Error('Field discovery failed')
    field.querySelectorAll = () => { throw failure }
    try { available.value = true; await drain(); assert.equal(errors[0], failure); assert.equal(field.inert, true); assert.equal(liveObservers.size, 0) }
    finally { field.querySelectorAll = query }
    available.value = false; await drain(); available.value = true; await drain(); assert.equal(liveObservers.size, 1); assert.equal(field.inert, false)
    input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); await drain(); assert.equal(controller.state.value.dirty, false)
    available.value = false; await drain(); app.unmount(); assert.equal(liveObservers.size, 0)
  } finally { app.unmount(); globalThis.MutationObserver = NativeObserver; host.remove() }
})

test('cached Form retains field baselines while validators and selectors pause and resume current data', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const shown = shallowRef(true), api = shallowRef(), pending = [], signals = [], errors = []
  let selected, constructed = 0
  const drain = async () => { for (let turn = 0; turn < 8; turn++) await nextTick() }
  const validate = (_values, context) => { signals.push(context.signal); return new Promise(resolve => pending.push(resolve)) }
  const Observer = defineComponent({ setup() { constructed++; selected = useFormSelector(state => state); return () => h('span', selected.value.allIssues.length) } })
  const Cached = defineComponent({ render: () => h(FormRoot, { ref: api, validate, validateOn: ['input'] }, { default: () => [
    h(FormField, { id: 'email', name: 'email' }, { default: () => h('input') }), h(Observer),
  ] }) })
  const Empty = defineComponent({ render: () => null })
  const app = createApp({ render: () => h(KeepAlive, {}, { default: () => shown.value ? h(Cached) : h(Empty) }) })
  app.config.errorHandler = error => errors.push(error)
  app.mount(host)
  try {
    await drain(); const input = host.querySelector('input'), form = host.querySelector('form')
    for (let cycle = 0; cycle < 3; cycle++) {
      input.value = `accepted-${cycle}`; input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('blur')); await drain()
      assert.equal(selected.value.dirty, true); assert.equal(selected.value.touched, true)
      input.value = `accepted-${cycle}-pending`; input.dispatchEvent(new Event('input', { bubbles: true })); await drain()
      assert.equal(selected.value.validation.status, 'validating'); assert.equal(signals.at(-1).aborted, false)
      shown.value = false; await drain(); assert.equal(signals.at(-1).aborted, true)
      const paused = selected.value, action = api.value
      action.replaceIssues('form', [{ id: 'paused', source: 'form', message: `Paused ${cycle}` }]); await drain()
      assert.equal(selected.value, paused, 'inactive selector owns no native subscription')
      const count = pending.length
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('blur')); await drain(); assert.equal(pending.length, count)
      for (const resolve of pending) resolve({ issues: [{ message: 'Stale validation' }] }); await drain()
      shown.value = true; await drain(); assert.equal(host.querySelector('input'), input); assert.equal(constructed, 1)
      assert.equal(selected.value.allIssues[0].message, `Paused ${cycle}`); assert.equal(selected.value.dirty, true); assert.equal(selected.value.touched, true)
    }
    input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); await drain(); assert.equal(selected.value.dirty, false, 'reactivation retains the original field baseline')
    shown.value = false; await drain(); const add = form.addEventListener, failure = new Error('Form observation failed')
    form.addEventListener = function(type, ...args) { if (type === 'blur') throw failure; return add.call(this, type, ...args) }
    try {
      shown.value = true; await drain(); assert.equal(errors[0], failure); assert.equal(form.inert, true)
    } finally { form.addEventListener = add }
    shown.value = false; await drain(); shown.value = true; await drain(); assert.equal(form.inert, false); assert.equal(host.querySelector('input'), input)
    shown.value = false; await drain(); app.unmount(); assert.equal(signals.every(signal => signal.aborted), true)
  } finally { app.unmount(); host.remove() }
})

test('nested Form controls mount without a reactive render loop', () => {
  const fixture = fileURLToPath(new URL('./fixtures/form-nested-mount.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [fixture], {
    encoding: 'utf8',
    timeout: 3_000,
  })

  assert.equal(result.error?.code, undefined, result.error?.message)
  assert.equal(result.signal, null, `fixture terminated with ${result.signal}`)
  assert.equal(result.status, 0, result.stderr || result.stdout)
})

test('Vue Form value-control inventory is an explicit integration ratchet', () => {
  assert.deepEqual(Object.keys(formValueControlInventory), [
    'TextField',
    'NumberField',
    'CheckboxRoot',
    'SwitchRoot',
    'CheckboxGroupRoot',
    'RadioGroupRoot',
    'ListboxRoot',
    'SelectRoot',
    'ComboboxRoot',
    'TreeSelectRoot',
    'TransferRoot',
    'CascadeListRoot',
    'CascadeSelectRoot',
    'EditableRoot',
    'TagsInputRoot',
    'PinInputRoot',
    'SpinButtonRoot',
    'QuantityFieldRoot',
    'FileInputRoot',
    'DateField',
    'DateTimeField',
    'TimeField',
    'TimePickerRoot',
    'DateRangeFieldRoot',
    'TimeRangeFieldRoot',
    'DateTimeRangeFieldRoot',
    'SliderRoot',
    'MultiThumbSliderRoot',
    'ColorPickerRoot',
    'CalendarRoot',
    'RangeCalendarRoot',
    'DatePickerRoot',
    'DateRangePickerRoot',
    'DateTimePickerRoot',
    'DateTimeRangePickerRoot',
    'MonthPickerRoot',
    'MonthRangePickerRoot',
    'YearPickerRoot',
    'YearRangePickerRoot',
  ])
  assert.equal(
    Object.values(formValueControlInventory)
      .filter(({ phase }) => phase === 'simple')
      .every(({ family }) => family !== 'compound'),
    true,
  )
})

test('Vue Form selector hooks rerender only affected form and field channels', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const renders = { dirty: 0, email: 0, profile: 0 }
  let emailController
  const DirtyProbe = defineComponent({
    setup() {
      const dirty = useFormSelector((state) => state.dirty)
      return () => { renders.dirty += 1; return h('output', { 'data-probe': 'dirty' }, String(dirty.value)) }
    },
  })
  const FieldProbe = defineComponent({
    props: { id: { type: String, required: true } },
    setup(props) {
      const dirty = useFormFieldSelector(props.id, (field) => field?.dirty ?? false)
      if (props.id === 'email') emailController = useFormFieldController(props.id)
      return () => { renders[props.id] += 1; return h('output', { 'data-probe': props.id }, String(dirty.value)) }
    },
  })
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => [
        h(FormField, { id: 'email' }, { default: () => h('input') }),
        h(FormField, { id: 'profile' }, { default: () => h('input') }),
        h(DirtyProbe),
        h(FieldProbe, { id: 'email' }),
        h(FieldProbe, { id: 'profile' }),
      ],
    }),
  })
  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    renders.dirty = 0
    renders.email = 0
    renders.profile = 0

    assert.equal(emailController.setMeta({ dirty: true }), true)
    await nextTick()
    assert.deepEqual(renders, { dirty: 1, email: 1, profile: 0 })

    assert.equal(emailController.setMeta({ dirty: true }), true)
    await nextTick()
    assert.deepEqual(renders, { dirty: 1, email: 1, profile: 0 })
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Vue Form selector components honor equality and field isolation', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const renders = { form: 0, email: 0, profile: 0 }
  let emailController
  const ControllerProbe = defineComponent({
    setup() {
      emailController = useFormFieldController('email')
      return () => []
    },
  })
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => [
        h(FormField, { id: 'email' }, { default: () => h('input') }),
        h(FormField, { id: 'profile' }, { default: () => h('input') }),
        h(ControllerProbe),
        h(FormSelector, {
          select: (state) => ({ valid: state.valid }),
          equals: (left, right) => left.valid === right.valid,
        }, { default: ({ selected }) => { renders.form += 1; return h('output', String(selected.valid)) } }),
        h(FormFieldSelector, {
          id: 'email',
          select: (field) => field?.issues ?? [],
        }, { default: ({ selected }) => { renders.email += 1; return h('output', String(selected.length)) } }),
        h(FormFieldSelector, {
          id: 'profile',
          select: (field) => field?.issues ?? [],
        }, { default: ({ selected }) => { renders.profile += 1; return h('output', String(selected.length)) } }),
      ],
    }),
  })
  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    renders.form = 0
    renders.email = 0
    renders.profile = 0

    emailController.setMeta({ dirty: true })
    await nextTick()
    assert.deepEqual(renders, { form: 0, email: 0, profile: 0 })

    emailController.upsertIssue({ id: 'server-email', message: 'Unavailable', source: 'server', fieldID: 'email' })
    await nextTick()
    assert.deepEqual(renders, { form: 1, email: 1, profile: 0 })

    emailController.upsertIssue({ id: 'server-email', message: 'Unavailable', source: 'server', fieldID: 'email' })
    await nextTick()
    assert.deepEqual(renders, { form: 1, email: 1, profile: 0 })
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Vue Form coordinates native validation, focus, FormData, and reset without owning values', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const submissions = []
  const states = []
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: (event) => {
        event.preventDefault()
        submissions.push([...event.formData.entries()])
      },
      onStateChange: (state) => states.push(state),
    }, {
      default: () => [
        h(FormSummary),
        h(FormField, { id: 'email', name: ['account', 'email'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Email' }),
            h(FormDescription, null, { default: () => 'Account email' }),
            h('input', {
              type: 'email',
              defaultValue: 'initial@sectile.dev',
            }),
            h(FormMessage),
          ],
        }),
        h(FormReset, null, { default: () => 'Reset' }),
        h(FormSubmit, null, { default: () => 'Save' }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const form = host.querySelector('form')
  const input = host.querySelector('input')
  const summary = host.querySelector('[data-part="summary"]')
  assert.ok(form instanceof HTMLFormElement)
  assert.ok(input instanceof HTMLInputElement)
  assert.equal(input.id, 'email-control')
  assert.equal(input.name, 'account.email')
  assert.equal(input.required, true)
  assert.equal(input.getAttribute('aria-describedby'), 'email-description email-message')

  input.value = ''
  form.requestSubmit()
  await Promise.resolve()
  await nextTick()
  assert.equal(document.activeElement?.id, input.id)
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  assert.equal(summary.hidden, false)
  assert.equal(submissions.length, 0)
  assert.equal(states.some((state) => state.validation.status === 'invalid'), true)

  input.value = 'release@sectile.dev'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  form.requestSubmit()
  await nextTick()
  assert.deepEqual(submissions, [[['account.email', 'release@sectile.dev']]])

  const reset = host.querySelector('[data-part="reset"]')
  assert.ok(reset instanceof HTMLButtonElement)
  reset.click()
  await nextTick()
  assert.equal(input.value, 'initial@sectile.dev')
  assert.equal(states.at(-1).validation.status, 'idle')
  assert.equal(states.at(-1).submission.status, 'idle')

  app.unmount()
  host.remove()
})

test('native-only Form fields preserve textarea and select successful controls', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let submitted
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: (event) => { submitted = event },
    }, {
      default: () => [
        h(FormField, { id: 'bio', name: ['profile', 'bio'] }, {
          default: () => h('textarea', { defaultValue: 'Maintainer' }),
        }),
        h(FormField, { id: 'plan', name: ['billing', 'plan'] }, {
          default: () => h('select', { value: 'team' }, [
            h('option', { value: 'starter' }, 'Starter'),
            h('option', { value: 'team' }, 'Team'),
          ]),
        }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    host.querySelector('form').requestSubmit()

    assert.equal(submitted.values.profile.bio, 'Maintainer')
    assert.equal(submitted.values.billing.plan, 'team')
    assert.deepEqual([...submitted.formData.entries()], [
      ['profile.bio', 'Maintainer'],
      ['billing.plan', 'team'],
    ])
  } finally {
    app.unmount()
    host.remove()
  }
})

test('mixed native and Sectile controls serialize in one document-ordered FormData', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let entries
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: (event) => { entries = [...event.formData.entries()] },
    }, {
      default: () => [
        h(FormField, { name: 'native' }, {
          default: () => h('input', { defaultValue: 'first' }),
        }),
        h(FormField, { name: 'sectile' }, {
          default: () => h(TextField, { defaultValue: 'second' }),
        }),
        h(FormField, { name: 'enabled' }, {
          default: () => h(CheckboxRoot, { defaultValue: true, value: 'yes' }),
        }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    host.querySelector('form').requestSubmit()

    assert.deepEqual(entries, [
      ['native', 'first'],
      ['sectile', 'second'],
      ['enabled', 'yes'],
    ])
  } finally {
    app.unmount()
    host.remove()
  }
})

test('named controls outside FormField submit without enhanced field registration', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let state
  let submitted
  const app = createApp({
    render: () => h(FormRoot, {
      onStateChange: (next) => { state = next },
      onSubmit: (event) => { submitted = event.values },
    }, {
      default: () => [
        h('input', { name: 'direct', value: 'outside' }),
        h(FormField, { id: 'enhanced', name: 'enhanced' }, {
          default: () => h('input', { value: 'inside' }),
        }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    await nextTick()

    assert.deepEqual(state.fields.map((field) => field.id), ['enhanced'])
    host.querySelector('form').requestSubmit()
    assert.equal(submitted.direct, 'outside')
    assert.equal(submitted.enhanced, 'inside')
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Vue Form reset restores native and uncontrolled Sectile defaults without taking controlled ownership', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const controlledUpdates = []
  const controlledTextValue = shallowRef('controlled-default')
  const rootRef = ref(null)
  let state
  const app = createApp({
    render: () => h(FormRoot, {
      ref: rootRef,
      onStateChange: (next) => { state = next },
    }, {
      default: () => [
        h(FormField, { name: 'native' }, {
          default: () => h('input', { defaultValue: 'native-default' }),
        }),
        h(FormField, { name: 'text' }, {
          default: () => h(TextField, { defaultValue: 'sectile-default' }),
        }),
        h(FormField, { name: 'controlledText' }, {
          default: () => h(TextField, { modelValue: controlledTextValue.value }),
        }),
        h(FormField, { name: 'textarea' }, {
          default: () => h(TextField, { multiline: true, defaultValue: 'textarea-default' }),
        }),
        h(FormField, { name: 'uncontrolled' }, {
          default: () => h(CheckboxRoot, { defaultValue: true }),
        }),
        h(FormField, { name: 'controlled' }, {
          default: () => h(CheckboxRoot, {
            modelValue: true,
            'onUpdate:modelValue': (value) => controlledUpdates.push(value),
          }),
        }),
        h(FormReset, null, { default: () => 'Reset' }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const native = host.querySelector('input[name="native"]')
  const text = host.querySelector('input[name="text"]')
  const controlledText = host.querySelector('input[name="controlledText"]')
  const textarea = host.querySelector('textarea[name="textarea"]')
  const checkboxRoots = [...host.querySelectorAll('[data-scope="checkbox"][data-part="root"]')]
  assert.ok(native instanceof HTMLInputElement)
  assert.ok(text instanceof HTMLInputElement)
  assert.ok(controlledText instanceof HTMLInputElement)
  assert.ok(textarea instanceof window.HTMLTextAreaElement)
  assert.equal(text.defaultValue, 'sectile-default')
  assert.equal(controlledText.defaultValue, 'controlled-default')
  assert.equal(textarea.defaultValue, 'textarea-default')
  assert.equal(checkboxRoots.length, 2)

  native.value = 'changed-native'
  native.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  native.dispatchEvent(new Event('blur'))
  text.value = 'changed-sectile'
  text.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  checkboxRoots[0].click()
  checkboxRoots[1].click()
  await nextTick()
  assert.equal(checkboxRoots[0].getAttribute('data-state'), 'unchecked')
  assert.equal(checkboxRoots[1].getAttribute('data-state'), 'checked')
  assert.deepEqual(controlledUpdates, [false])
  assert.equal(state.dirty, true)
  assert.equal(state.touched, true)

  native.value = 'native-default'
  native.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  text.value = 'sectile-default'
  text.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  checkboxRoots[0].click()
  await nextTick()
  await Promise.resolve()
  assert.equal(state.dirty, false)
  assert.equal(state.touched, true)

  native.value = 'new-baseline'
  native.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  assert.equal(state.dirty, true)
  rootRef.value.reinitialize({ preserve: { touched: true } })
  assert.equal(state.dirty, false)
  assert.equal(state.touched, true)

  native.value = 'changed-native'
  native.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  text.value = 'changed-sectile'
  text.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  checkboxRoots[0].click()
  await nextTick()

  textarea.value = 'changed-textarea'
  textarea.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  controlledTextValue.value = 'controlled-latest'
  await nextTick()
  assert.equal(controlledText.defaultValue, 'controlled-default')
  host.querySelector('[data-part="reset"]').click()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(native.value, 'native-default')
  assert.equal(text.value, 'sectile-default')
  assert.equal(textarea.value, 'textarea-default')
  assert.equal(controlledText.value, 'controlled-latest')
  assert.equal(checkboxRoots[0].getAttribute('data-state'), 'checked')
  assert.equal(checkboxRoots[1].getAttribute('data-state'), 'checked')
  assert.deepEqual(controlledUpdates, [false])

  app.unmount()
  host.remove()
})

test('Vue Form owns async submission success and failure lifecycle', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let mode = 'pending'
  let resolveSubmission
  let state
  const handler = (event) => {
    event.preventDefault()
    if (mode === 'pending') {
      event.reinitialize()
      return new Promise((resolve) => { resolveSubmission = resolve })
    }
    if (mode === 'field-error') {
      return {
        ok: false,
        issues: [{ path: 'email', message: 'Email already in use.' }],
      }
    }
    return Promise.reject(new Error('Network unavailable.'))
  }
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: handler,
      onStateChange: (next) => { state = next },
    }, {
      default: () => [
        h(FormSummary),
        h(FormField, { id: 'email', name: 'email' }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Email' }),
            h(TextField, { defaultValue: 'mina@sectile.dev' }),
            h(FormMessage),
          ],
        }),
        h(FormSubmit, null, { default: () => 'Save' }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  const form = host.querySelector('form')
  const input = host.querySelector('input')
  const message = host.querySelector('[data-part="message"]')
  const summary = host.querySelector('[data-part="summary"]')
  assert.ok(form instanceof HTMLFormElement)
  assert.ok(input instanceof HTMLInputElement)
  assert.ok(message instanceof HTMLElement)
  assert.ok(summary instanceof HTMLElement)

  input.value = 'release@sectile.dev'
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  form.requestSubmit()
  await nextTick()
  assert.equal(form.dataset.submissionStatus, 'submitting')
  resolveSubmission()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
  assert.equal(form.dataset.submissionStatus, 'idle')
  assert.equal(state.dirty, false)

  mode = 'field-error'
  form.requestSubmit()
  await nextTick()
  assert.equal(form.dataset.submissionStatus, 'failed')
  assert.equal(message.textContent, 'Email already in use.')
  assert.equal(summary.hidden, false)
  assert.equal(document.activeElement, input)

  mode = 'reject'
  form.requestSubmit()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
  assert.equal(form.dataset.submissionStatus, 'failed')
  assert.match(summary.textContent ?? '', /Form submission failed/)
  assert.equal(state.valid, true)
  assert.deepEqual(state.submission.failure, { message: 'Form submission failed.' })
  assert.equal(message.hidden, true)
  assert.equal(document.activeElement, input)

  app.unmount()
  host.remove()
})

test('ISSUE-192: Vue Form maps PromiseLike inspection failures through mapSubmitError', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let state
  let mappedReason
  const thenable = {}
  Object.defineProperty(thenable, 'then', {
    get() { throw new Error('vue submit inspection failed') },
  })
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: () => thenable,
      mapSubmitError: (reason) => {
        mappedReason = reason
        return { message: 'Mapped Vue submission inspection failure.' }
      },
      onStateChange: (next) => { state = next },
    }, {
      default: () => [
        h(FormSummary),
        h(FormSubmit, null, { default: () => 'Save' }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  const form = host.querySelector('form')
  assert.ok(form instanceof HTMLFormElement)

  form.requestSubmit()
  await nextTick()

  assert.equal(mappedReason?.message, 'vue submit inspection failed')
  assert.equal(form.dataset.submissionStatus, 'failed')
  assert.deepEqual(state.submission.failure, { message: 'Mapped Vue submission inspection failure.' })

  app.unmount()
  host.remove()
})

test('Vue FormSummary keeps one multi-field issue and exposes related-field ARIA state', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let state
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: () => ({
        ok: false,
        issues: [{
          message: 'Check the order number and email.',
          relatedPaths: ['orderNumber', 'email'],
        }],
      }),
      onStateChange: (next) => { state = next },
    }, {
      default: () => [
        h(FormSummary, null, {
          default: ({ issues, submission, firstIssue }) => h(
            'span',
            { 'data-summary-slot': '' },
            `${submission.status}:${issues.length}:${firstIssue?.message ?? ''}`,
          ),
        }),
        h(FormField, { id: 'order-number', name: 'orderNumber' }, {
          default: () => h(TextField, { defaultValue: 'A-1' }),
        }),
        h(FormField, { id: 'email', name: 'email' }, {
          default: () => h(TextField, { defaultValue: 'wrong@example.com' }),
        }),
        h(FormSubmit, null, { default: () => 'Look up' }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  const form = host.querySelector('form')
  const summary = host.querySelector('[data-part="summary"]')
  const inputs = [...host.querySelectorAll('input')]
  assert.ok(form instanceof HTMLFormElement)
  assert.ok(summary instanceof HTMLElement)
  assert.equal(inputs.length, 2)

  form.requestSubmit()
  await nextTick()

  assert.equal(state.allIssues.length, 1)
  assert.equal(state.fields[0].valid, false)
  assert.equal(state.fields[1].valid, false)
  assert.equal(summary.textContent, 'failed:1:Check the order number and email.')
  assert.equal(inputs[0].getAttribute('aria-invalid'), 'true')
  assert.equal(inputs[1].getAttribute('aria-invalid'), 'true')
  assert.equal(inputs[0].getAttribute('aria-errormessage'), summary.id)
  assert.equal(inputs[1].getAttribute('aria-errormessage'), summary.id)

  inputs[1].value = 'correct@example.com'
  inputs[1].dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  await nextTick()

  assert.deepEqual(state.allIssues, [])
  assert.equal(state.submission.status, 'idle')
  assert.equal(summary.hidden, true)

  app.unmount()
  host.remove()
})

test('Vue Form live regions suppress stale semantics during retained exit and restore current messages on reopen', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const issues = ref([{ path: 'email', message: 'Email is already in use.' }])
  const motion = { transitionProperty: 'opacity', transitionDuration: '20ms' }
  const app = createApp({
    render: () => h(FormRoot, { issues: issues.value }, {
      default: () => [
        h(FormSummary, { style: motion }),
        h(FormField, { id: 'email', name: 'email' }, {
          default: () => [
            h(TextField, { defaultValue: 'team@sectile.dev' }),
            h(FormMessage, { style: motion }),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  try {
    await nextTick()
    await nextTick()
    const summary = host.querySelector('[data-part="summary"]')
    const message = host.querySelector('[data-part="message"]')
    assert.ok(summary instanceof HTMLElement)
    assert.ok(message instanceof HTMLElement)
    assert.equal(summary.hidden, false)
    assert.equal(message.hidden, false)
    assert.equal(summary.getAttribute('role'), 'alert')
    assert.equal(message.getAttribute('role'), 'alert')
    // Both stay registered alert regions in every state; inert and aria-hidden
    // keep a retained exit's stale text out of the accessibility tree.
    const assertLive = (live) => {
      assert.equal(live.getAttribute('role'), 'alert')
      assert.equal(live.getAttribute('aria-live'), null)
    }

    issues.value = []
    await nextTick()
    await nextTick()
    await nextTick()
    for (const live of [summary, message]) {
      assert.equal(live.dataset.state, 'hidden')
      assert.equal(live.hidden, false)
      assert.equal(live.inert, true)
      assertLive(live, false)
      assert.equal(live.getAttribute('aria-hidden'), 'true')
    }

    issues.value = [{ path: 'email', message: 'Use another address.' }]
    await nextTick()
    await nextTick()
    await nextTick()
    for (const live of [summary, message]) {
      assert.equal(live.dataset.state, 'visible')
      assert.equal(live.hidden, false)
      assert.equal(live.inert, false)
      assertLive(live, true)
      assert.equal(live.getAttribute('aria-hidden'), null)
      assert.match(live.textContent, /Use another address/)
    }

    issues.value = []
    await nextTick()
    await nextTick()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 25))
    summary.dispatchEvent(new Event('transitionend', { bubbles: true }))
    message.dispatchEvent(new Event('transitionend', { bubbles: true }))
    await nextTick()
    await nextTick()
    for (const live of [summary, message]) {
      assert.equal(live.hidden, true)
      assert.equal(live.inert, false)
      assertLive(live, false)
      assert.equal(live.getAttribute('aria-hidden'), null)
    }
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Vue FormField uses native fieldset semantics and preserves explicit child metadata', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => h(FormField, {
        id: 'channels',
        name: 'channels',
        required: true,
        disabled: true,
      }, {
        default: () => h('fieldset', null, [
          h(FormLabel, null, { default: () => 'Channels' }),
          h(FormDescription, null, { default: () => 'Choose notification channels.' }),
          h('input', { id: 'explicit-email', name: 'explicit-channel', type: 'checkbox', value: 'email' }),
          h('input', { type: 'checkbox', value: 'sms' }),
        ]),
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const fieldset = host.querySelector('fieldset')
  const legend = host.querySelector('legend')
  const inputs = [...host.querySelectorAll('input')]
  assert.ok(fieldset instanceof browserWindow.HTMLFieldSetElement)
  assert.ok(legend instanceof browserWindow.HTMLLegendElement)
  assert.equal(legend.hasAttribute('for'), false)
  assert.equal(fieldset.getAttribute('aria-required'), 'true')
  assert.equal(fieldset.getAttribute('aria-describedby'), 'channels-description channels-message')
  assert.equal(fieldset.disabled, true)
  assert.equal(inputs[0].id, 'explicit-email')
  assert.equal(inputs[0].name, 'explicit-channel')
  assert.equal(inputs[1].name, 'channels')

  app.unmount()
  host.remove()
})

test('native checkbox groups share one FormField path without requiring every choice', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let submitted
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: (event) => { submitted = event.values },
    }, {
      default: () => h(FormField, {
        id: 'channels',
        name: 'channels',
        required: true,
      }, {
        default: () => [
          h(FormLabel, null, { default: () => 'Channels' }),
          h('input', { type: 'checkbox', value: 'email', checked: true }),
          h('input', { type: 'checkbox', value: 'sms', checked: true }),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const field = host.querySelector('[data-part="field"]')
  const label = host.querySelector('[data-part="label"]')
  const inputs = [...host.querySelectorAll('input')]
  assert.ok(field instanceof HTMLElement)
  assert.ok(label instanceof HTMLElement)
  assert.equal(label.tagName, 'SPAN')
  assert.equal(field.getAttribute('aria-labelledby'), 'channels-label')
  assert.equal(field.getAttribute('aria-required'), 'true')
  assert.deepEqual(inputs.map((input) => input.name), ['channels', 'channels'])
  assert.deepEqual(inputs.map((input) => input.required), [false, false])

  host.querySelector('form').requestSubmit()
  assert.deepEqual(submitted.channels, ['email', 'sms'])

  app.unmount()
  host.remove()
})

test('fieldset checkbox groups keep group required semantics and focus an enabled control', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, {
      schema: {
        '~standard': {
          version: 1,
          vendor: 'test',
          validate: () => ({
            issues: [{ path: ['channels'], message: 'Review the channel selection.' }],
          }),
        },
      },
    }, {
      default: () => [
        h(FormSummary),
        h(FormField, { id: 'channels', name: 'channels', required: true }, {
          default: () => h('fieldset', null, [
            h(FormLabel, null, { default: () => 'Channels' }),
            h('input', { type: 'checkbox', value: 'email', disabled: true }),
            h('input', { type: 'checkbox', value: 'sms', checked: true }),
          ]),
        }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()

    const inputs = [...host.querySelectorAll('input[type="checkbox"]')]
    assert.deepEqual(inputs.map((input) => input.required), [false, false])

    host.querySelector('form').requestSubmit()

    assert.equal(document.activeElement, inputs[1])
  } finally {
    app.unmount()
    host.remove()
  }
})

test('fieldset fields retain focus on their first invalid native control', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => [
        h(FormSummary),
        h(FormField, { id: 'profile', name: 'profile' }, {
          default: () => h('fieldset', null, [
            h(FormLabel, null, { default: () => 'Profile' }),
            h('input', { name: 'profile.first', value: 'ready' }),
            h('input', { name: 'profile.second', required: true }),
          ]),
        }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()

    const inputs = [...host.querySelectorAll('input')]
    host.querySelector('form').requestSubmit()
    await Promise.resolve()

    assert.equal(document.activeElement, inputs[1])
  } finally {
    app.unmount()
    host.remove()
  }
})

test('native radio groups share one FormField path and serialize the checked choice', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let submitted
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: (event) => { submitted = event.values },
    }, {
      default: () => h(FormField, { id: 'contact', name: 'contact', required: true }, {
        default: () => h('fieldset', null, [
          h(FormLabel, null, { default: () => 'Contact method' }),
          h('input', { type: 'radio', value: 'email' }),
          h('input', { type: 'radio', value: 'phone', checked: true }),
        ]),
      }),
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()

    const radios = [...host.querySelectorAll('input[type="radio"]')]
    assert.deepEqual(radios.map((input) => input.name), ['contact', 'contact'])
    host.querySelector('form').requestSubmit()
    assert.equal(submitted.contact, 'phone')
  } finally {
    app.unmount()
    host.remove()
  }
})

test('unrelated native controls produce a field diagnostic instead of choosing one target', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let state
  let diagnostics = []
  const app = createApp({
    render: () => h(FormRoot, {
      onStateChange: (next) => { state = next },
      onDiagnosticsChange: (next) => { diagnostics = next },
    }, {
      default: () => [
        h(FormSummary),
        h(FormField, { id: 'ambiguous', name: 'ambiguous' }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Ambiguous' }),
            h('input', { type: 'text' }),
            h('select', null, [h('option', { value: 'one' }, 'One')]),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  await nextTick()
  await nextTick()

  const inputs = [...host.querySelectorAll('input, select')]
  assert.equal(state.valid, false)
  assert.equal(state.fields[0].valid, true)
  assert.equal(state.issues[0].source, 'configuration')
  assert.equal(diagnostics[0].code, 'multiple-native-controls')
  assert.equal(diagnostics[0].fieldID, 'ambiguous')
  assert.match(host.querySelector('[data-part="summary"]').textContent, /form is unavailable/)
  assert.deepEqual(inputs.map((input) => input.id), ['', ''])

  host.querySelector('form').requestSubmit()
  await nextTick()
  assert.equal(document.activeElement, host.querySelector('[data-part="summary"]'))

  app.unmount()
  host.remove()
})

test('multiple custom registrations and invalid paths become recoverable field diagnostics', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let state
  let diagnostics = []
  const AtomicInput = defineComponent({
    name: 'DiagnosticAtomicInput',
    setup() {
      const input = shallowRef(null)
      const participation = useFormControl({
        element: input,
        semanticControl: input,
        focusTarget: input,
        validationTarget: input,
        labelMode: 'for',
        capabilities: { id: true },
      })
      return () => h('input', mergeProps(participation.controlProps.value, { ref: input }))
    },
  })
  const app = createApp({
    render: () => h(FormRoot, {
      onStateChange: (next) => { state = next },
      onDiagnosticsChange: (next) => { diagnostics = next },
    }, {
      default: () => [
        h(FormField, { id: 'custom-ambiguous', name: 'custom' }, {
          default: () => [h(AtomicInput), h(AtomicInput)],
        }),
        h(FormField, { id: 'invalid-path', name: 'profile..email' }, {
          default: () => h('input'),
        }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    await nextTick()
    await nextTick()

    assert.deepEqual(diagnostics.map(({ fieldID, code }) => [fieldID, code]), [
      ['custom-ambiguous', 'multiple-controls'], ['invalid-path', 'invalid-field-path'],
    ])
    assert.equal(state.issues.length, 1)
    assert.deepEqual(state.fields.flatMap((field) => field.issues), [])
    assert.equal(host.querySelectorAll('[data-part="field"]')[1].querySelector('input').name, '')
  } finally {
    app.unmount()
    host.remove()
  }
})

test('an unregistered picker blocks submitting and the root supplies a safe fallback without FormSummary', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const picker = shallowRef('unregistered')
  const diagnostics = []
  const submissions = []
  const RegisteredPicker = defineComponent({
    setup() {
      const button = shallowRef(null)
      const hidden = shallowRef(null)
      const participation = useCompositeFormControl({ root: button, submissions: [{ element: hidden }] })
      return () => [
        h('button', { ...participation.controlProps.value, ref: button, type: 'button' }, 'Find order'),
        h('input', { ref: hidden, name: 'orderID', type: 'hidden', value: 'A1' }),
      ]
    },
  })
  const app = createApp({ render: () => h(FormRoot, {
    onDiagnosticsChange: (next) => diagnostics.push(next),
    onSubmit: ({ values }) => { submissions.push(values.orderID) },
  }, { default: () => picker.value === 'absent' ? [] : [h(FormField, { id: 'picker', name: 'orderID' }, {
    default: () => [
      h(FormLabel, {}, () => 'Order'),
      ...(picker.value === 'registered' ? [h(RegisteredPicker)] : [
        h('button', { type: 'button' }, 'Find order'),
        h('input', { name: 'orderID', type: 'hidden', value: 'A1' }),
      ]),
      h(FormMessage),
    ],
  })] }) })
  const settle = async () => { for (let tick = 0; tick < 8; tick += 1) await nextTick() }
  const fallback = () => host.querySelector('[data-part="configuration-message"]')
  try {
    app.mount(host)
    await settle()
    const form = host.querySelector('form')
    assert.equal(diagnostics.length, 1)
    assert.equal(diagnostics[0][0].code, 'missing-native-target')
    assert.equal(fallback(), null)
    form.requestSubmit()
    await settle()
    assert.deepEqual(submissions, [])
    assert.equal(fallback().getAttribute('role'), 'alert')
    assert.equal(fallback().textContent, 'This form is unavailable. Please contact support.')
    assert.doesNotMatch(host.textContent, /no visible native/)
    picker.value = 'registered'
    await settle()
    assert.deepEqual(diagnostics.at(-1), [])
    assert.equal(fallback(), null)
    form.requestSubmit()
    await settle()
    assert.deepEqual(submissions, ['A1'])
    picker.value = 'unregistered'
    await settle()
    assert.equal(diagnostics.at(-1)[0].code, 'missing-native-target')
    picker.value = 'absent'
    await settle()
    assert.deepEqual(diagnostics.at(-1), [])
  } finally { app.unmount(); host.remove() }
})

test('custom control keystrokes refresh only that field value as an input interaction', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const contexts = []
  let state
  const Stepper = defineComponent({
    setup() {
      const button = shallowRef(null)
      const count = shallowRef(0)
      const participation = useCompositeFormControl({ root: button, getValue: () => count.value })
      return () => h('button', mergeProps(participation.controlProps.value, {
        ref: button, type: 'button', onKeydown: () => { count.value += 1 },
      }), String(count.value))
    },
  })
  const app = createApp({ render: () => h(FormRoot, {
    validateOn: ['input'],
    validate: (_values, context) => { contexts.push(context); return { issues: [] } },
    onStateChange: (next) => { state = next },
  }, { default: () => [
    ...Array.from({ length: 20 }, (_, index) => h(FormField, { id: `native-${index}`, name: `native${index}` }, {
      default: () => h('input', { defaultValue: String(index) }),
    })),
    h(FormField, { id: 'stepper', name: 'stepper' }, { default: () => [h(FormLabel, {}, () => 'Quantity'), h(Stepper)] }),
  ] }) })
  const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick() }
  try {
    app.mount(host)
    await drain()
    const form = host.querySelector('form')
    const stepper = host.querySelector('button')
    assert.equal(state.fields.length, 21)
    // Every target-observation pass checks each target against the form root;
    // a value refresh observes no targets and does no ordering work.
    let targetChecks = 0
    form.contains = function contains(node) { targetChecks += 1; return Node.prototype.contains.call(this, node) }
    for (let key = 0; key < 5; key += 1) {
      stepper.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
      await drain()
    }
    assert.equal(targetChecks, 0)
    assert.equal(stepper.textContent, '5')
    assert.equal(state.fields.at(-1).dirty, true)
    assert.deepEqual(state.fields.map(({ id }) => id), [...Array.from({ length: 20 }, (_, index) => `native-${index}`), 'stepper'])
    assert.deepEqual(contexts.map(({ trigger, intent, changedFieldID }) => [trigger, intent, changedFieldID]),
      Array.from({ length: 5 }, () => ['input', 'interaction', 'stepper']))
  } finally { delete host.querySelector('form')?.contains; app.unmount(); host.remove() }
})

test('configured descendant issues use the longest FormField path and summary fallback', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, {
      issues: [
        { path: ['profile', 'email', 'domain'], message: 'Use an approved domain.' },
        { path: ['unowned'], message: 'Review the complete form.' },
      ],
    }, {
      default: () => [
        h(FormSummary),
        h(FormField, { id: 'profile', name: 'profile' }, {
          default: () => [h('input')],
        }),
        h(FormField, { id: 'email', name: 'profile.email' }, {
          default: () => [h('input'), h(FormMessage)],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  await nextTick()

  const fields = [...host.querySelectorAll('[data-part="field"]')]
  assert.equal(fields[0].hasAttribute('data-invalid'), false)
  assert.equal(fields[1].hasAttribute('data-invalid'), true)
  assert.equal(fields[1].querySelector('[data-part="message"]').textContent, 'Use an approved domain.')

  host.querySelector('form').requestSubmit()
  await nextTick()
  assert.equal(document.activeElement, fields[1].querySelector('input'))
  assert.match(host.querySelector('[data-part="summary"]').textContent, /Review the complete form/)

  app.unmount()
  host.remove()
})

test('native fallback prefers a visible control over hidden submission elements', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => h(FormField, { id: 'search', name: 'query' }, {
        default: () => [
          h(FormLabel, null, { default: () => 'Search' }),
          h('input', { name: 'source', type: 'hidden', value: 'metadata' }),
          h('input', { type: 'search' }),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const hidden = host.querySelector('input[type="hidden"]')
  const search = host.querySelector('input[type="search"]')
  const label = host.querySelector('label')
  assert.ok(hidden instanceof HTMLInputElement)
  assert.ok(search instanceof HTMLInputElement)
  assert.ok(label instanceof browserWindow.HTMLLabelElement)
  assert.equal(search.id, 'search-control')
  assert.equal(label.htmlFor, search.id)
  assert.equal(hidden.id, '')
  assert.equal(hidden.name, 'source')
  assert.equal(search.name, 'query')

  app.unmount()
  host.remove()
})

test('teleported custom controls keep FormField context, form association, and interaction state', async () => {
  const host = document.createElement('div')
  const portal = document.createElement('div')
  document.body.append(host, portal)
  let state
  let submitted
  const AtomicInput = defineComponent({
    name: 'AtomicInput',
    inheritAttrs: false,
    setup(_, { attrs }) {
      const input = shallowRef(null)
      const participation = useFormControl({
        element: input,
        semanticControl: input,
        focusTarget: input,
        validationTarget: input,
        labelMode: 'for',
        capabilities: {
          id: true,
          describedBy: true,
          invalid: true,
          required: true,
          disabled: true,
          readonly: true,
        },
      })
      return () => h('input', mergeProps(attrs, participation.controlProps.value, {
        ref: input,
        value: 'portal@sectile.dev',
      }))
    },
  })
  const app = createApp({
    render: () => h(FormRoot, {
      id: 'teleport-form',
      onStateChange: (next) => { state = next },
      onSubmit: (event) => { submitted = event.values },
    }, {
      default: () => h(FormField, {
        id: 'teleported-email',
        name: ['profile', 'email'],
        form: 'teleport-form',
        required: true,
      }, {
        default: () => [
          h(FormLabel, null, { default: () => 'Email' }),
          h(Teleport, { to: portal }, h(AtomicInput)),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  await nextTick()

  const input = portal.querySelector('input')
  assert.ok(input instanceof HTMLInputElement)
  assert.equal(input.name, 'profile.email')
  assert.equal(input.getAttribute('form'), 'teleport-form')
  assert.equal(input.required, true)

  input.value = 'changed@sectile.dev'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('blur'))
  assert.equal(state.fields[0].dirty, true)
  assert.equal(state.fields[0].touched, true)

  host.querySelector('form').requestSubmit()
  assert.equal(submitted.profile.email, 'changed@sectile.dev')

  app.unmount()
  host.remove()
  portal.remove()
})

test('dynamic custom-control replacement preserves field metadata and refreshes targets', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const variant = ref('first')
  let state
  let submitted
  const AtomicInput = defineComponent({
    name: 'ReplaceableAtomicInput',
    inheritAttrs: false,
    props: { value: { type: String, required: true } },
    setup(props, { attrs }) {
      const input = shallowRef(null)
      const participation = useFormControl({
        element: input,
        semanticControl: input,
        focusTarget: input,
        validationTarget: input,
        labelMode: 'for',
        capabilities: { id: true, describedBy: true, invalid: true },
      })
      return () => h('input', mergeProps(attrs, participation.controlProps.value, {
        ref: input,
        value: props.value,
      }))
    },
  })
  const app = createApp({
    render: () => h(FormRoot, {
      onStateChange: (next) => { state = next },
      onSubmit: (event) => { submitted = event.values },
    }, {
      default: () => h(FormField, { id: 'dynamic', name: 'dynamic' }, {
        default: () => h(AtomicInput, {
          key: variant.value,
          value: variant.value,
        }),
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  let input = host.querySelector('input')
  input.value = 'changed'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('blur'))
  assert.equal(state.fields[0].dirty, true)
  assert.equal(state.fields[0].touched, true)

  variant.value = 'second'
  await nextTick()
  await nextTick()
  input = host.querySelector('input')
  assert.equal(input.value, 'second')
  assert.equal(input.name, 'dynamic')
  assert.equal(state.fields[0].dirty, true)
  assert.equal(state.fields[0].touched, true)

  host.querySelector('form').requestSubmit()
  assert.equal(submitted.dynamic, 'second')

  app.unmount()
  host.remove()
})

test('useFormControl maps compound semantics and nested submission names to separate elements', async () => {
  const CompoundControl = defineComponent({
    name: 'CompoundControl',
    inheritAttrs: false,
    setup(_, { attrs }) {
      const semantic = shallowRef(null)
      const hidden = shallowRef(null)
      const participation = useFormControl({
        element: semantic,
        semanticControl: semantic,
        focusTarget: semantic,
        labelMode: 'labelledby',
        capabilities: {
          id: true,
          describedBy: true,
          invalid: true,
          labelledBy: true,
        },
        submissions: [{
          element: hidden,
          relativeName: 'value',
          capabilities: { name: true, form: true, disabled: true },
        }],
      })
      return () => h('div', mergeProps(participation.controlProps.value, attrs, {
        ref: semantic,
        role: 'group',
        tabindex: 0,
      }), [h('input', { ref: hidden, type: 'hidden', value: 'release' })])
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => h(FormField, {
        id: 'channel',
        name: ['notifications', 0],
        required: true,
        readonly: true,
      }, {
        default: () => [
          h(FormLabel, null, { default: () => 'Channel' }),
          h(FormDescription, null, { default: () => 'Primary notification channel.' }),
          h(CompoundControl),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const semantic = host.querySelector('[role="group"]')
  const hidden = host.querySelector('input[type="hidden"]')
  const label = host.querySelector('[data-part="label"]')
  assert.ok(semantic instanceof HTMLElement)
  assert.ok(hidden instanceof HTMLInputElement)
  assert.ok(label instanceof HTMLElement)
  assert.equal(label.tagName, 'SPAN')
  assert.equal(label.hasAttribute('for'), false)
  assert.equal(semantic.id, 'channel-control')
  assert.equal(semantic.getAttribute('aria-labelledby'), 'channel-label')
  assert.equal(semantic.getAttribute('aria-describedby'), 'channel-description channel-message')
  assert.equal(semantic.getAttribute('aria-required'), 'true')
  assert.equal(semantic.getAttribute('aria-readonly'), 'true')
  assert.equal(semantic.hasAttribute('name'), false)
  assert.equal(hidden.name, 'notifications[0].value')
  assert.equal(hidden.required, false)

  app.unmount()
  host.remove()
})

test('a FormField without a Form names, describes and disables its control', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const disabled = ref(false)
  let state
  const parts = control => ({ default: slot => {
    state = slot
    return [h(FormLabel, () => 'Notifications'), h(FormDescription, () => 'When a task ends.'), control(), h(FormMessage)]
  } })
  const app = createApp({ render: () => [
    h(FormField, { id: 'native', required: true, disabled: disabled.value }, parts(() => h('input', { value: 'on' }))),
    h(FormField, { id: 'group' }, parts(() => h(RadioGroupRoot, { items: ['a'], modelValue: 'a' }, () => h(RadioGroupItem, { value: 'a' }, () => 'A')))),
  ] })
  try {
    app.mount(host)
    await nextTick(); await nextTick()
    const input = host.querySelector('input')
    assert.equal(host.querySelector('label').htmlFor, input.id)
    assert.match(input.getAttribute('aria-describedby'), /native-description/u)
    assert.equal(input.required, true)
    assert.equal(input.disabled, false)
    assert.equal(host.querySelector('[role="radiogroup"]').getAttribute('aria-labelledby'), 'group-label')
    assert.equal(state.valid, true)
    assert.equal(state.setMeta({ touched: true }), false, 'no Form keeps the state of the field')
    disabled.value = true
    await nextTick()
    assert.equal(input.disabled, true)
  } finally { app.unmount(); host.remove() }
})

test('a FormField without anything to label writes its label as text', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const control = ref('button')
  const app = createApp({ render: () => h(FormField, { id: 'export' }, { default: ({ controlID }) => [
    h(FormLabel, () => 'Export the data'),
    control.value === 'custom' ? h('x-picker', { id: controlID }) : h(control.value, control.value === 'button' ? { type: 'button' } : {}),
  ] }) })
  const label = () => host.querySelector('[data-part="label"]').tagName
  const shown = async next => { control.value = next; for (let turn = 0; turn < 4; turn++) await new Promise(resolve => setTimeout(resolve)); return label() }
  try {
    app.mount(host)
    assert.equal(await shown('button'), 'SPAN')
    assert.equal(await shown('input'), 'LABEL')
    assert.equal(await shown('button'), 'SPAN')
    assert.equal(await shown('custom'), 'LABEL', 'an element that takes the ID of the control is the control')
  } finally { app.unmount(); host.remove() }
})

test('useFormControl is inert outside FormField while the native control still submits', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let participation
  let state
  let submitted
  const AtomicControl = defineComponent({
    name: 'UnwrappedAtomicControl',
    setup() {
      const input = shallowRef(null)
      participation = useFormControl({
        element: input,
        semanticControl: input,
        focusTarget: input,
        validationTarget: input,
        labelMode: 'for',
        capabilities: { id: true, describedBy: true, invalid: true },
      })
      return () => h('input', {
        ...participation.controlProps.value,
        ref: input,
        name: 'direct-custom',
        value: 'available',
      })
    },
  })
  const app = createApp({
    render: () => h(FormRoot, {
      onStateChange: (next) => { state = next },
      onSubmit: (event) => { submitted = event.values },
    }, { default: () => h(AtomicControl) }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()

    assert.equal(participation.participating, false)
    assert.deepEqual(participation.controlProps.value, {})
    assert.deepEqual(state.fields, [])
    host.querySelector('form').requestSubmit()
    assert.equal(submitted['direct-custom'], 'available')
  } finally {
    app.unmount()
    host.remove()
  }
})

test('custom composite ownership prevents nested duplicate registration and resets once', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  let childParticipation
  let resetCount = 0
  let state
  const NestedInput = defineComponent({
    name: 'OwnedNestedInput',
    setup() {
      const input = shallowRef(null)
      childParticipation = useNativeInputFormControl(input)
      return () => h('input', {
        ...childParticipation.controlProps.value,
        ref: input,
        value: 'focus-only',
      })
    },
  })
  const CompositeControl = defineComponent({
    name: 'OwnedCompositeControl',
    setup() {
      const root = shallowRef(null)
      const hidden = shallowRef(null)
      const participation = useCompositeFormControl({
        root,
        submissions: [{
          element: hidden,
          relativeName: 'choice',
          capabilities: { name: true, form: true, disabled: true },
        }],
        reset: () => { resetCount += 1 },
      })
      provideFormControlOwner()
      return () => h('div', {
        ...participation.controlProps.value,
        ref: root,
        tabindex: 0,
      }, [
        h(NestedInput),
        h('input', { ref: hidden, type: 'hidden', value: 'nested' }),
      ])
    },
  })
  const app = createApp({
    render: () => h(FormRoot, {
      onStateChange: (next) => { state = next },
    }, {
      default: () => [
        h(FormField, { id: 'custom-composite', name: 'profile' }, {
          default: () => h(CompositeControl),
        }),
        h(FormReset, null, { default: () => 'Reset' }),
      ],
    }),
  })

  try {
    app.mount(host)
    await nextTick()
    await nextTick()
    await nextTick()

    assert.equal(childParticipation.participating, false)
    assert.deepEqual(state.fields.map((field) => field.id), ['custom-composite'])
    assert.deepEqual([...new FormData(host.querySelector('form')).entries()], [
      ['profile.choice', 'nested'],
    ])
    host.querySelector('[data-part="reset"]').click()
    await nextTick()
    assert.equal(resetCount, 1)
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Sectile scalar and boolean controls inherit FormField metadata through their actual targets', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, { id: 'settings-form' }, {
      default: () => [
        h(FormField, { id: 'display-name', name: ['profile', 'displayName'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Display name' }),
            h(TextField, { defaultValue: 'Mina' }),
          ],
        }),
        h(FormField, { id: 'analytics', name: ['preferences', 'analytics'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Analytics' }),
            h(CheckboxRoot, { defaultValue: true, value: 'enabled' }),
          ],
        }),
        h(FormField, { id: 'notifications', name: ['preferences', 'notifications'] }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Notifications' }),
            h(SwitchRoot, { defaultValue: true, value: 'enabled' }),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const text = host.querySelector('[data-scope="text"]')
  const checkbox = host.querySelector('[role="checkbox"]')
  const switchControl = host.querySelector('[role="switch"]')
  const hiddenInputs = [...host.querySelectorAll('input[type="checkbox"]')]
  assert.ok(text instanceof HTMLInputElement)
  assert.ok(checkbox instanceof HTMLElement)
  assert.ok(switchControl instanceof HTMLElement)
  assert.equal(text.id, 'display-name-control')
  assert.equal(text.name, 'profile.displayName')
  assert.equal(text.required, true)
  assert.equal(checkbox.getAttribute('aria-labelledby'), 'analytics-label')
  assert.equal(switchControl.getAttribute('aria-labelledby'), 'notifications-label')
  assert.deepEqual(hiddenInputs.map((input) => [input.name, input.value]), [
    ['preferences.analytics', 'enabled'],
    ['preferences.notifications', 'enabled'],
  ])

  app.unmount()
  host.remove()
})

test('Sectile group and selection controls keep semantics separate from successful controls', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => [
        h(FormField, { id: 'channels', name: ['preferences', 'channels'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Channels' }),
            h(CheckboxGroupRoot, { items: ['email', 'sms'], defaultValue: ['email', 'sms'] }),
          ],
        }),
        h(FormField, { id: 'plan', name: ['billing', 'plan'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Plan' }),
            h(RadioGroupRoot, { items: ['starter', 'team'], defaultValue: 'team' }),
          ],
        }),
        h(FormField, { id: 'regions', name: ['deployment', 'regions'] }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Regions' }),
            h(ListboxRoot, {
              items: ['icn', 'fra'],
              selectionMode: 'multiple',
              defaultValue: ['icn', 'fra'],
            }),
          ],
        }),
        h(FormField, { id: 'environment', name: ['deployment', 'environment'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Environment' }),
            h(SelectRoot, { items: ['preview', 'production'], defaultValue: 'production' }),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const roots = [...host.querySelectorAll('[data-part="root"]')]
  assert.equal(roots.every((root) => !root.hasAttribute('name')), true)
  assert.equal(host.querySelector('[data-scope="checkbox-group"]')?.getAttribute('aria-labelledby'), 'channels-label')
  assert.equal(host.querySelector('[data-scope="radio-group"]')?.getAttribute('aria-labelledby'), 'plan-label')
  assert.deepEqual(
    [...host.querySelectorAll('input[type="hidden"]')].map((input) => [input.name, input.value]),
    [
      ['preferences.channels', 'email'],
      ['preferences.channels', 'sms'],
    ],
  )
  assert.deepEqual(
    [...host.querySelectorAll('input[type="radio"]')].map((input) => [input.name, input.value, input.checked]),
    [
      ['billing.plan', 'starter', false],
      ['billing.plan', 'team', true],
    ],
  )
  assert.deepEqual(
    [...host.querySelectorAll('select')].map((select) => [select.name, select.value, select.multiple]),
    [
      ['deployment.regions', 'icn', true],
      ['deployment.environment', 'production', false],
    ],
  )

  app.unmount()
  host.remove()
})

test('TextField and Select remain editable inside a reactive FormField', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const submissions = []
  const roles = ['member', 'admin']
  const app = createApp({
    render: () => h(FormRoot, {
      onSubmit: (event) => {
        event.preventDefault()
        submissions.push(event.values)
      },
    }, {
      default: () => [
        h(FormField, { name: ['invitation', 'email'] }, {
          default: () => h(TextField, { defaultValue: 'alex@example.com' }),
        }),
        h(FormField, { name: ['invitation', 'role'] }, {
          default: () => h(SelectRoot, { items: roles, defaultValue: 'member' }, {
            default: () => [
              h(SelectTrigger, null, { default: () => h(SelectValue) }),
              h(SelectContent, null, {
                default: () => roles.map((role) => h(SelectItem, { value: role }, {
                  default: () => role,
                })),
              }),
            ],
          }),
        }),
        h(FormSubmit, null, { default: () => 'Invite' }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const form = host.querySelector('form')
  const email = host.querySelector('input[type="text"]')
  const trigger = host.querySelector('[data-scope="select"][data-part="trigger"]')
  const content = host.querySelector('[data-scope="select"][data-part="content"]')
  const admin = host.querySelector('[data-sectile-select-id="admin"]')
  assert.ok(form instanceof HTMLFormElement)
  assert.ok(email instanceof HTMLInputElement)
  assert.ok(trigger instanceof browserWindow.HTMLButtonElement)
  assert.ok(content instanceof HTMLElement)
  assert.ok(admin instanceof HTMLElement)

  email.value = 'mina@sectile.dev'
  email.dispatchEvent(new InputEvent('input', {
    bubbles: true,
    inputType: 'insertReplacementText',
  }))
  await nextTick()
  assert.equal(email.value, 'mina@sectile.dev')

  trigger.click()
  await nextTick()
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  assert.equal(content.hidden, false)

  admin.click()
  await nextTick()
  assert.equal(trigger.textContent, 'admin')
  assert.equal(content.hidden, true)

  form.requestSubmit()
  await nextTick()
  assert.equal(submissions[0]?.invitation?.email, 'mina@sectile.dev')
  assert.equal(submissions[0]?.invitation?.role, 'admin')

  app.unmount()
  host.remove()
})

for (const [name, control, selector, own] of [
  ['Select', () => h(SelectRoot, { items: ['a', 'b'], defaultValue: 'a', position: false }, () => [
    h(SelectTrigger, {}, () => h(SelectValue)), h(SelectContent, {}, () => [h('input', { 'aria-label': 'Filter' }), h(SelectItem, { value: 'a' }, () => 'a')]),
  ]), '[data-part="trigger"]', true],
  ['Cascade Select', () => h(CascadeSelectRoot, { nodes: [{ id: 'a', parentID: null }], defaultValue: 'a', position: false }, () => [
    h(CascadeSelectTrigger, {}, () => 'a'), h(CascadeSelectContent, {}, () => h(TextField, { 'aria-label': 'Filter' })),
  ]), '[data-part="trigger"]', true],
  ['Editable', () => h(EditableRoot, { defaultValue: 'a' }, () => [
    h(EditablePreview, { as: 'button' }, () => 'a'), h(EditableInput),
  ]), '[data-part="preview"]', true],
  ['File Input', () => h(FileInputRoot, {}, () => [h(FileInputInput, { tabindex: -1 }), h(FileInputTrigger, {}, () => 'Choose')]), 'button[data-part="trigger"]', true],
  ['Pin Input', () => h(PinInputRoot, { length: 2, defaultValue: '1' }, () => [0, 1].map(index => h(PinInputInput, { index }))), '[data-part="input"]', false],
  ['Slider', () => h(SliderRoot, {}, () => h(SliderTrack, {}, () => h(SliderThumb))), '[role="slider"]', true],
]) test(`A refused ${name} says so where the focus is`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const issues = shallowRef([])
  const app = createApp({ render: () => h(FormRoot, { issues: issues.value }, () => h(FormField, { id: 'plan', name: 'plan' }, () => [
    h(FormLabel, {}, () => 'Plan'), control(), h(FormMessage),
  ])) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const read = attribute => [...host.querySelectorAll(selector)].map(element => element.getAttribute(attribute))
    assert.ok(read('aria-invalid').every(value => value === null))
    const [element] = host.querySelectorAll(selector)
    if (own) {
      assert.equal(element.getAttribute('aria-labelledby'), ['plan-label', element.id].filter(Boolean).join(' '), 'the label names it, and its text if it has one')
      assert.match(element.getAttribute('aria-describedby'), /plan-message/u)
    }
    issues.value = [{ path: 'plan', message: 'Taken.' }]; await drain()
    assert.ok(read('aria-invalid').length > 0 && read('aria-invalid').every(value => value === 'true'))
    if (own) assert.equal(element.getAttribute('aria-errormessage'), 'plan-message')
    assert.equal(host.querySelector('#plan-message').textContent, 'Taken.')
    issues.value = []; await drain()
    assert.ok(read('aria-invalid').every(value => value === null))
  } finally { app.unmount(); host.remove() }
})

for (const [name, control, selector] of [
  ['native input', described => h('input', described), 'input'],
  ['Text Field', described => h(TextField, described), 'input'],
  ['Slider', described => h(SliderRoot, described, () => h(SliderTrack, {}, () => h(SliderThumb))), '[role="slider"]'],
  ['Select', described => h(SelectRoot, { items: ['a'], position: false }, () => h(SelectTrigger, described, () => h(SelectValue))), '[data-part="trigger"]'],
]) test(`A description of a ${name} of its own joins that of the field`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const own = shallowRef('hint')
  const app = createApp({ render: () => h(FormRoot, {}, () => h(FormField, { id: 'plan', name: 'plan' }, () => [
    h(FormLabel, {}, () => 'Plan'), control({ 'aria-describedby': own.value }), h(FormMessage),
  ])) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  const read = () => host.querySelector(selector).getAttribute('aria-describedby').split(' ').filter(id => !id.startsWith('plan-'))
  try {
    app.mount(host); await drain()
    assert.deepEqual(read(), ['hint'])
    assert.match(host.querySelector(selector).getAttribute('aria-describedby'), /plan-description plan-message/u)
    own.value = 'other'; await drain()
    assert.deepEqual(read(), ['other'])
    own.value = undefined; await drain()
    assert.equal(host.querySelector(selector).getAttribute('aria-describedby'), 'plan-description plan-message')
  } finally { app.unmount(); host.remove() }
})

for (const controlled of [false, true]) test(`Select selected Form options retain accepted values and registered reset (${controlled})`, async () => {
  const items = shallowRef(['a', 'b']), mode = shallowRef('selected'), disabled = shallowRef(false), proposals = [], errors = []
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'service', required: true, disabled: disabled.value }, {
    default: () => h(SelectRoot, { items: items.value, formOptions: mode.value, ...(controlled ? { modelValue: 'a' } : { defaultValue: 'a' }),
      position: false, disabled: disabled.value, label: 'Service', 'onUpdate:modelValue': value => proposals.push(value) }, {
      default: () => [h(SelectTrigger), h(SelectContent, null, { default: () => ['a', 'b'].filter(id => items.value.includes(id)).map(id => h(SelectItem, { value: id }, () => id)) })],
    }),
  }) }) })
  app.config.errorHandler = error => errors.push(error)
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const form = host.querySelector('form'), select = host.querySelector('select'), trigger = host.querySelector('[data-part=trigger]'), content = host.querySelector('[data-part=content]')
    assert.equal(select.options.length, 2); assert.equal(select.required, true); assert.deepEqual(new FormData(form).getAll('service'), ['a'])
    trigger.click(); await drain(); host.querySelector('[data-sectile-select-id=b]').click(); await drain()
    assert.deepEqual(proposals, ['b']); assert.deepEqual(new FormData(form).getAll('service'), [controlled ? 'a' : 'b'])
    assert.equal(select.options.length, 2)
    mode.value = 'all'; await drain(); assert.equal(select.options.length, 3)
    mode.value = 'selected'; await drain(); assert.equal(select.options.length, 2)
    assert.equal(host.querySelector('[data-part=trigger]'), trigger); assert.equal(host.querySelector('[data-part=content]'), content)
    form.reset(); await drain(); assert.deepEqual(new FormData(form).getAll('service'), ['a'])
    items.value = ['b']; await drain(); assert.equal(select.options.length, 1); assert.deepEqual(new FormData(form).getAll('service'), [''])
    disabled.value = true; await drain()
    assert.equal(select.disabled, true, select.outerHTML)
    // Happy DOM serializes disabled SELECT elements; native successful-control
    // exclusion remains part of maintainer-owned physical acceptance.
    assert.deepEqual(errors, [])
  } finally { app.unmount(); host.remove() }
})

async function defaultsReaderFixture() {
  const { useFormFieldDefaults, provideFormBoundary } = await import('../.verification-dist/form-boundary.js')
  const flags = shallowRef({ disabled: true, readonly: true, required: true }), name = shallowRef(['amount']), readers = {}
  const Reader = defineComponent({ props: { location: String }, setup(props) {
    const defaults = useFormFieldDefaults(); readers[props.location] = defaults
    return () => h('output', { 'data-defaults': props.location }, defaults === undefined ? 'none' : String(defaults.value.disabled))
  } })
  const Owner = defineComponent({ setup() { provideFormControlOwner(); return () => h(Reader, { location: 'owned' }) } })
  const Boundary = defineComponent({ setup() { provideFormBoundary(); return () => h(Reader, { location: 'boundary' }) } })
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => [h(Reader, { location: 'outside' }),
    h(FormField, { name: name.value, ...flags.value }, { default: () => [
      h(Reader, { location: 'inside' }), h(TextField, { defaultValue: 'a' }), h(Owner), h(Boundary),
    ] }),
  ] }) })
  app.mount(host); await nextTick(); await nextTick()
  return { host, flags, name, readers, dispose() { app.unmount(); host.remove() } }
}

test('Form field defaults are scoped readonly scalar snapshots without another control registration', async () => {
  const fixture = await defaultsReaderFixture()
  const view = fixture.readers.inside
  try {
    assert.equal(fixture.readers.outside, undefined); assert.equal(fixture.readers.owned, undefined); assert.equal(fixture.readers.boundary, undefined)
    assert.deepEqual(view.value, { disabled: true, readonly: true, required: true }); assert.equal(Object.isFrozen(view.value), true)
    assert.equal(Reflect.set(view.value, 'disabled', false), false)
    const input = fixture.host.querySelector('input'); assert.equal(input.name, 'amount'); assert.equal(fixture.host.querySelectorAll('input').length, 1)
    const original = view.value
    fixture.flags.value = { disabled: true, readonly: true, required: true }; await nextTick(); await nextTick()
    assert.equal(view.value, original, 'equivalent defaults preserve snapshot identity')
    fixture.flags.value = { disabled: false, readonly: false, required: false }; await nextTick(); await nextTick()
    assert.deepEqual(view.value, fixture.flags.value); assert.notEqual(view.value, original)
    assert.deepEqual(new FormData(fixture.host.querySelector('form')).getAll('amount'), ['a'])
    const retired = view.value; fixture.dispose()
    fixture.flags.value = { disabled: true, readonly: true, required: true }; await nextTick()
    assert.equal(view.value, retired, 'a retained view keeps only the last retired scalar snapshot')
  } finally { if (fixture.host.isConnected) fixture.dispose() }
})

test('a retained field-default view does not retain disposed field metadata', { skip: typeof global.gc !== 'function' }, async () => {
  let fixture = await defaultsReaderFixture()
  const view = fixture.readers.inside, borrowedName = new WeakRef(fixture.name.value)
  fixture.dispose(); fixture.name.value = undefined; fixture = null
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise(resolve => setImmediate(resolve)); global.gc()
    await new Promise(resolve => setImmediate(resolve))
    if (borrowedName.deref() === undefined) break
  }
  assert.equal(borrowedName.deref(), undefined); assert.deepEqual(view.value, { disabled: true, readonly: true, required: true })
})

test('explicit control metadata wins over inherited FormField defaults', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => h(FormField, {
        id: 'inherited',
        name: 'inherited-name',
        required: true,
        disabled: true,
        readonly: true,
      }, {
        default: () => [
          h(FormLabel, null, { default: () => 'Explicit control' }),
          h(TextField, {
            id: 'explicit-control',
            name: 'explicit-name',
            required: false,
            disabled: false,
            readonly: false,
          }),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const input = host.querySelector('[data-scope="text"]')
  const label = host.querySelector('label')
  assert.ok(input instanceof HTMLInputElement)
  assert.ok(label instanceof browserWindow.HTMLLabelElement)
  assert.equal(input.id, 'explicit-control')
  assert.equal(input.name, 'explicit-name')
  assert.equal(input.required, false)
  assert.equal(input.disabled, false)
  assert.equal(input.readOnly, false)
  assert.equal(label.htmlFor, input.id)

  app.unmount()
  host.remove()
})

test('token and toggle controls inherit metadata without naming their focus inputs', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => [
        h(FormField, { id: 'skills', name: ['profile', 'skills'] }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Skills' }),
            h(TagsInputRoot, { defaultValue: ['TypeScript', 'Accessibility'] }, {
              default: () => h(TagsInputInput),
            }),
          ],
        }),
        h(FormField, { id: 'verification', name: ['security', 'code'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Verification code' }),
            h(PinInputRoot, { length: 4, defaultValue: '7291' }, {
              default: () => Array.from({ length: 4 }, (_, index) => h(PinInputInput, { index })),
            }),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const tagsRoot = host.querySelector('[data-scope="tags-input"]')
  const tagsDraft = host.querySelector('[data-scope="tags-input"][data-part="input"]')
  const pinRoot = host.querySelector('[data-scope="pin-input"]')
  const pinDigits = [...host.querySelectorAll('[data-scope="pin-input"][data-part="input"]')]
  assert.ok(tagsRoot instanceof HTMLElement)
  assert.ok(tagsDraft instanceof HTMLInputElement)
  assert.ok(pinRoot instanceof HTMLElement)
  assert.equal(tagsRoot.getAttribute('aria-labelledby'), 'skills-label')
  assert.equal(tagsDraft.name, '')
  assert.equal(pinRoot.getAttribute('aria-required'), 'true')
  assert.equal(pinDigits.every((input) => input instanceof HTMLInputElement && input.name === ''), true)
  assert.deepEqual(
    [...host.querySelectorAll('input[type="hidden"]')].map((input) => [input.name, input.value]),
    [
      ['profile.skills', 'TypeScript'],
      ['profile.skills', 'Accessibility'],
      ['security.code', '7291'],
    ],
  )

  app.unmount()
  host.remove()
})

test('Editable reports whether the draft would be rejected on commit', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const seen = []
  const app = createApp({
    render: () => h(EditableRoot, { defaultValue: 'Alpha', policies: { validate: value => value.length >= 3 } }, {
      default: (state) => { seen.push(state.invalid); return [h(EditablePreview), h(EditableInput)] },
    }),
  })
  app.mount(host)
  await nextTick()
  const preview = host.querySelector('[data-part="preview"]')
  const input = host.querySelector('[data-part="input"]')
  assert.equal(seen.at(-1), false)
  preview.click()
  await nextTick()
  input.value = 'Al'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  await nextTick()
  assert.equal(seen.at(-1), true)
  input.value = 'Alp'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  await nextTick()
  assert.equal(seen.at(-1), false)
  app.unmount()
  host.remove()
})

test('numeric and editable controls register the actual native input', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => [
        h(FormField, { id: 'quantity', name: ['order', 'quantity'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Quantity' }),
            h(SpinButtonRoot, { min: 1, max: 20, defaultValue: 4 }, {
              default: () => h(SpinButtonInput),
            }),
          ],
        }),
        h(FormField, { id: 'title', name: ['release', 'title'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Release title' }),
            h(EditableRoot, { defaultValue: 'Version 0.3' }, {
              default: () => [
                h(EditablePreview),
                h(EditableInput),
              ],
            }),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const quantity = host.querySelector('[data-scope="spin-button"][data-part="input"]')
  const title = host.querySelector('[data-scope="editable"][data-part="input"]')
  assert.ok(quantity instanceof HTMLInputElement)
  assert.ok(title instanceof HTMLInputElement)
  assert.equal(quantity.id, 'quantity-control')
  assert.equal(quantity.name, 'order.quantity')
  assert.equal(quantity.required, true)
  assert.equal(title.id, 'title-control')
  assert.equal(title.name, 'release.title')
  assert.equal(title.required, true)

  app.unmount()
  host.remove()
})

test('compound range fields inherit one FormField path and submit named endpoints', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, { id: 'schedule-form' }, {
      default: () => [
        h(FormField, { id: 'dates', name: ['availability', 'dates'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Available dates' }),
            h(DateRangeFieldRoot, {
              defaultValue: {
                start: { year: 2026, month: 8, day: 22 },
                end: { year: 2026, month: 8, day: 25 },
              },
            }, {
              default: () => [h(DateRangeFieldStartInput), h(DateRangeFieldEndInput)],
            }),
          ],
        }),
        h(FormField, { id: 'hours', name: ['availability', 'hours'], required: true }, {
          default: () => [
            h(FormLabel, null, { default: () => 'Available hours' }),
            h(TimeRangeFieldRoot, {
              defaultValue: {
                start: { hour: 9, minute: 30, second: 0, millisecond: 0 },
                end: { hour: 17, minute: 30, second: 0, millisecond: 0 },
              },
            }, {
              default: () => [h(TimeRangeFieldStartInput), h(TimeRangeFieldEndInput)],
            }),
          ],
        }),
      ],
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const dateGroup = host.querySelector('[data-scope="date-range-field"][data-part="root"]')
  const timeGroup = host.querySelector('[data-scope="time-range-field"][data-part="root"]')
  const dateInputs = [...host.querySelectorAll('[data-scope="date-range-field"] input')]
  const timeInputs = [...host.querySelectorAll('[data-scope="time-range-field"] input')]
  assert.ok(dateGroup instanceof HTMLElement)
  assert.ok(timeGroup instanceof HTMLElement)
  assert.equal(dateGroup.getAttribute('aria-labelledby'), 'dates-label')
  assert.equal(timeGroup.getAttribute('aria-labelledby'), 'hours-label')
  assert.deepEqual(dateInputs.map((input) => input.name), [
    'availability.dates.start',
    'availability.dates.end',
  ])
  assert.deepEqual(timeInputs.map((input) => input.name), [
    'availability.hours.start',
    'availability.hours.end',
  ])
  assert.equal(dateInputs.every((input) => input.form?.id === 'schedule-form'), true)
  assert.equal(timeInputs.every((input) => input.form?.id === 'schedule-form'), true)
  assert.equal(dateInputs.every((input) => input.required), true)
  assert.equal(timeInputs.every((input) => input.required), true)

  app.unmount()
  host.remove()
})

test('compound picker inputs inherit endpoint paths without duplicating the field name', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, null, {
      default: () => h(FormField, {
        id: 'booking-dates',
        name: ['booking', 'dates'],
        required: true,
      }, {
        default: () => [
          h(FormLabel, null, { default: () => 'Booking dates' }),
          h(DateRangePickerRoot, {
            defaultOpen: true,
            defaultValue: {
              start: { year: 2026, month: 8, day: 22 },
              end: { year: 2026, month: 8, day: 25 },
            },
          }, {
            default: () => [
              h(DateRangePickerTrigger, null, { default: () => 'Choose dates' }),
              h(DateRangePickerStartInput),
              h(DateRangePickerEndInput),
              h(DateRangePickerContent),
            ],
          }),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()

  const content = host.querySelector('[data-scope="date-range"][data-part="content"]')
  const start = host.querySelector('[data-part="start-input"]')
  const end = host.querySelector('[data-part="end-input"]')
  assert.ok(content instanceof HTMLElement)
  assert.ok(start instanceof HTMLInputElement)
  assert.ok(end instanceof HTMLInputElement)
  assert.equal(start.getAttribute('aria-labelledby'), 'booking-dates-label')
  assert.equal(content.getAttribute('aria-labelledby'), 'booking-dates-label')
  assert.equal(start.name, 'booking.dates.start')
  assert.equal(end.name, 'booking.dates.end')
  assert.equal(start.required, true)
  assert.equal(end.required, true)

  app.unmount()
  host.remove()
})

const mountCompoundField = async ({ id, name, label, control }) => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(FormRoot, { id: 'filters-form' }, {
      default: () => h(FormField, { id, name, required: true }, {
        default: () => [
          h(FormLabel, null, { default: () => label }),
          control(),
        ],
      }),
    }),
  })

  app.mount(host)
  await nextTick()
  await nextTick()
  return { app, host }
}

for (const controlled of [false, true]) test(`Slider registered reset restores mount baseline without proposals (${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host); const updates = []
  const options = shallowRef({ defaultValue: 40, ...(controlled ? { modelValue: 40 } : {}) })
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'volume' }, {
    default: () => h(SliderRoot, { ...options.value, 'onUpdate:modelValue': value => updates.push(value) }, { default: () => [h(SliderTrack), h(SliderThumb)] }),
  }) }) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const thumb = host.querySelector('[data-part="thumb"]')
    thumb.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await drain()
    assert.equal(updates.at(-1), '41')
    if (controlled) { options.value = { ...options.value, modelValue: 50 }; await drain() }
    options.value = { ...options.value, defaultValue: 70 }; await drain()
    const count = updates.length; host.querySelector('form').reset(); await drain()
    assert.deepEqual(new FormData(host.querySelector('form')).getAll('volume'), [controlled ? '50' : '40'])
    assert.equal(updates.length, count)
    host.querySelector('form').reset(); app.unmount(); await drain()
    thumb.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await drain(); assert.equal(updates.length, count)
  } finally { if (host.querySelector('[data-part="root"]')) app.unmount(); host.remove() }
})

test('Slider reconnects live orientation, range and track without retaining retired pointer targets', async () => {
  const host = document.createElement('div'); document.body.append(host); const updates = [], trackKey = shallowRef(0)
  const options = shallowRef({ defaultValue: 40, orientation: 'horizontal', label: 'Before', min: 0, max: 100, step: 1 })
  const app = createApp({ render: () => h(SliderRoot, { ...options.value, 'onUpdate:modelValue': value => updates.push(value) }, {
    default: () => [h(SliderTrack, { key: trackKey.value }), h(SliderThumb)],
  }) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  const pointer = (target, x, y) => { const event = new Event('pointerdown', { bubbles: true }); Object.assign(event, { pointerId: 1, button: 0, isPrimary: true, clientX: x, clientY: y }); target.dispatchEvent(event) }
  const bounds = { left: 0, top: 0, bottom: 100, width: 100, height: 100 }
  try {
    app.mount(host); await drain(); const oldTrack = host.querySelector('[data-part="track"]'); oldTrack.getBoundingClientRect = () => bounds
    options.value = { ...options.value, orientation: 'vertical', label: 'After' }; await drain(); pointer(oldTrack, 90, 75); await drain()
    assert.equal(updates.at(-1), '25'); assert.equal(host.querySelector('[data-part="thumb"]').getAttribute('aria-label'), 'After')
    trackKey.value++; await drain(); const track = host.querySelector('[data-part="track"]'); track.getBoundingClientRect = () => bounds
    pointer(track, 80, 60); await drain(); assert.equal(updates.at(-1), '40'); const count = updates.length
    pointer(oldTrack, 0, 0); await drain(); assert.equal(updates.length, count)
    options.value = { ...options.value, max: 200, step: 2 }; await drain()
    const thumb = host.querySelector('[data-part="thumb"]'); thumb.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await drain()
    assert.equal(updates.at(-1), '42'); assert.equal(thumb.getAttribute('aria-valuemax'), '200')
    app.unmount(); const finalCount = updates.length; pointer(track, 100, 0); thumb.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await drain(); assert.equal(updates.length, finalCount)
  } finally { if (host.querySelector('[data-part="root"]')) app.unmount(); host.remove() }
})

test('Slider settles simultaneous controlled range and value updates against the new exact range', async () => {
  const host = document.createElement('div'); document.body.append(host); const updates = []
  const options = shallowRef({ modelValue: 40, min: 0, max: 100, step: 1 })
  const app = createApp({ render: () => h(SliderRoot, { ...options.value, 'onUpdate:modelValue': value => updates.push(value) }, { default: () => h(SliderThumb) }) })
  try {
    app.mount(host); await nextTick(); options.value = { modelValue: 150, min: 0, max: 200, step: 2 }; await nextTick(); await nextTick()
    const thumb = host.querySelector('[data-part="thumb"]'); assert.equal(thumb.getAttribute('aria-valuenow'), '150'); assert.equal(thumb.getAttribute('aria-valuemax'), '200')
    thumb.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await nextTick()
    assert.deepEqual(updates, ['152']); assert.equal(thumb.getAttribute('aria-valuenow'), '150')
  } finally { app.unmount(); host.remove() }
})

test('slider submits a scalar value through a FormField path', async () => {
  const { app, host } = await mountCompoundField({
    id: 'traffic',
    name: ['filters', 'traffic'],
    label: 'Traffic',
    control: () => h(SliderRoot, { defaultValue: 40 }),
  })

  const root = host.querySelector('[data-scope="slider"][data-part="root"]')
  const input = host.querySelector('input[name="filters.traffic"]')
  assert.equal(root?.getAttribute('aria-labelledby'), 'traffic-label')
  assert.deepEqual([input?.name, input?.value, input?.form?.id], [
    'filters.traffic', '40', 'filters-form',
  ])

  app.unmount()
  host.remove()
})

for (const controlled of [false, true]) test(`MultiThumbSlider registered reset restores its mount vector without proposals (${controlled})`, async () => {
  const host = document.createElement('div'); document.body.append(host); const updates = [], thumbs = ['low', 'high']
  const options = shallowRef({ defaultValue: [20, 80], ...(controlled ? { modelValue: [20, 80] } : {}) }); let state
  const app = createApp({ render: () => h(FormRoot, {}, { default: () => h(FormField, { name: 'limits' }, {
    default: () => h(MultiThumbSliderRoot, { thumbs, ...options.value, 'onUpdate:modelValue': values => updates.push([...values]) }, {
      default: current => { state = current; return thumbs.map(value => h(MultiThumbSliderThumb, { value })) },
    }),
  }) }) })
  const drain = async () => { for (let turn = 0; turn < 4; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); const low = host.querySelector('[data-sectile-multi-thumb="low"]')
    low.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await drain()
    assert.deepEqual(updates.at(-1), ['21', '80'])
    if (controlled) { options.value = { ...options.value, modelValue: [30, 70] }; await drain() }
    options.value = { ...options.value, defaultValue: [40, 60] }; await drain()
    const count = updates.length; host.querySelector('form').reset(); await drain()
    const expected = controlled ? ['30', '70'] : ['20', '80']
    assert.deepEqual(state.values, expected)
    assert.equal(low.getAttribute('aria-valuenow'), expected[0])
    assert.deepEqual([...new FormData(host.querySelector('form')).values()], expected)
    assert.equal(updates.length, count)
    const retained = state; host.querySelector('form').reset(); app.unmount(); await drain()
    low.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await drain()
    assert.equal(state, retained); assert.equal(updates.length, count)
  } finally { if (host.querySelector('[data-part="root"]')) app.unmount(); host.remove() }
})

test('multi-thumb slider submits indexed values through a FormField path', async () => {
  const { app, host } = await mountCompoundField({
    id: 'price',
    name: ['filters', 'price'],
    label: 'Price range',
    control: () => h(MultiThumbSliderRoot, {
      thumbs: ['minimum', 'maximum'],
      defaultValue: [47, 95],
    }),
  })

  const root = host.querySelector('[data-scope="multi-thumb-slider"][data-part="root"]')
  assert.equal(root?.getAttribute('aria-labelledby'), 'price-label')
  assert.equal(root?.getAttribute('aria-required'), 'true')
  assert.deepEqual(
    [...host.querySelectorAll('input[type="hidden"]')].map((input) => [input.name, input.value]),
    [['filters.price[0]', '47'], ['filters.price[1]', '95']],
  )

  app.unmount()
  host.remove()
})

test('calendar submits a scalar value through a FormField path', async () => {
  const { app, host } = await mountCompoundField({
    id: 'release-date',
    name: ['release', 'date'],
    label: 'Release date',
    control: () => h(CalendarRoot, {
      defaultValue: { year: 2026, month: 8, day: 22 },
      defaultHighlightedValue: { year: 2026, month: 8, day: 22 },
    }, {
      default: () => h(CalendarContent, null, {
        default: () => [h(CalendarInput), h(CalendarGrid)],
      }),
    }),
  })

  const root = host.querySelector('[data-scope="calendar"][data-part="content"]')
  const input = host.querySelector('input[type="hidden"]')
  assert.equal(root?.getAttribute('aria-labelledby'), 'release-date-label')
  assert.deepEqual([input?.name, input?.value, input?.form?.id], [
    'release.date', '2026-08-22', 'filters-form',
  ])

  app.unmount()
  host.remove()
})

test('color picker submits a scalar value through a FormField path', async () => {
  const { app, host } = await mountCompoundField({
    id: 'accent',
    name: ['theme', 'accent'],
    label: 'Accent color',
    control: () => h(ColorPickerRoot, { defaultValue: '#5b6df6' }),
  })

  const root = host.querySelector('[data-scope="color-picker"][data-part="root"]')
  const input = host.querySelector('input[type="hidden"]')
  assert.equal(root?.getAttribute('aria-labelledby'), 'accent-label')
  assert.deepEqual([input?.name, input?.value, input?.form?.id], [
    'theme.accent', '#5b6df6', 'filters-form',
  ])

  app.unmount()
  host.remove()
})
