import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import {
  CascadeSelect, CheckboxGroup as UICheckboxGroup, ColorPicker as UIColorPicker, ColorPickerChannel, ColorPickerChannels, ColorPickerCoordinateInput, Combobox as UICombobox, Editable as UIEditable, FileUpload as UIFileUpload, Listbox as UIListbox, NumberField as UINumberField,
  PinInput as UIPinInput, QuantityField as UIQuantityField, Rating as UIRating, SpinButton as UISpinButton, TagsInput as UITagsInput, ToggleGroup as UIToggleGroup, TreeSelect as UITreeSelect,
} from '@sectile/opus'

function render(component, props, slots) {
  return renderToString(createSSRApp({ render: () => h(component, props, slots) }))
}

test('PIN inputs render the configured length, masking and placeholders', async () => {
  const standard = await render(UIPinInput, { label: '인증 코드' })
  const standardInputs = renderedElements(standard).filter(({ tag, attrs }) => tag === 'input' && attrs.get('type') === 'text')
  assert.equal(standardInputs.length, 6)
  assert.ok(standardInputs.every(({ attrs }) => attrs.get('placeholder') === '◦'))
  const masked = await render(UIPinInput, { length: 4, defaultValue: '2846', mask: true, placeholder: '○' })
  const maskedInputs = renderedElements(masked).filter(({ tag, attrs }) => tag === 'input' && attrs.get('type') === 'password')
  assert.equal(maskedInputs.length, 4)
  assert.ok(maskedInputs.every(({ attrs }) => attrs.get('placeholder') === '○'))
  const custom = await render(UIPinInput, { length: 1, label: '보안 키' })
  assert.match(custom, /aria-label="보안 키 1 of 1"/)
  assert.ok([...standardInputs, ...maskedInputs].every(({ attrs }) => attrs.get('inputmode') === 'numeric'))
  // A phone shows no letters on its number pad.
  const letters = renderedElements(await render(UIPinInput, { length: 2, inputmode: 'text' }))
  assert.deepEqual(letters.map(({ attrs }) => attrs.get('inputmode')).filter(Boolean), ['text', 'text'])
})

test('quantity defaults render the input and unit, and allow custom unit presentation', async () => {
  const props = {
    unit: 'metre',
    unitSystem: 'metric',
    defaultValue: { value: '1.25', unit: 'metre' },
    label: '길이',
  }
  const standard = await render(UIQuantityField, {
    ...props, name: 'length', clearable: true,
  })
  assert.match(standard, /<input[^>]+name="length"[^>]+value="1.25"/)
  assert.match(standard, />m<\/span>/)
  assert.match(standard, /class="opus-quantity-control" data-opus-control-size="md" data-variant="outline">(?:(?!<\/div>)[\s\S])*aria-label="Clear quantity"/)
  const convertible = await render(UIQuantityField, { ...props, defaultDisplayUnit: 'centimetre', displayUnits: ['centimetre', 'metre'] })
  assert.match(convertible, /<input[^>]+value="125"/)
  assert.match(convertible, /aria-label="길이 display unit"/)
  const custom = await render(UIQuantityField, props, { unit: ({ unit }) => h('strong', unit) })
  assert.match(custom, /<input/)
  assert.match(custom, /<strong>metre<\/strong>/)
  assert.doesNotMatch(custom, />m<\/span>/)
})

test('simple choice roots render their options and preserve disabled choices', async () => {
  const options = [{ value: 'email', label: '이메일' }, { value: 'sms', label: '문자', disabled: true }]
  for (const component of [UICheckboxGroup, UIListbox, UIToggleGroup]) {
    const defaultValue = component === UICheckboxGroup ? ['email'] : 'email'
    const html = await render(component, { options, defaultValue })
    assert.match(html, /이메일/)
    assert.match(html, /문자/)
    assert.match(html, /aria-disabled="true"| disabled/)
    assert.match(html, /aria-checked="true"|aria-selected="true"|aria-pressed="true"|\schecked[\s>]/)
  }
  const combo = await render(UICombobox, { options: [{ value: 'email', label: '이메일' }], defaultOpen: true, portal: false, placeholder: '알림 검색' })
  assert.match(combo, /placeholder="알림 검색"/)
  assert.match(combo, /이메일/)
  const rating = await render(UIRating, { options: ['1', '2', '3'].map(value => ({ value, label: value })) })
  assert.equal([...rating.matchAll(/role="radio"/g)].length, 3)
})

test('a custom combobox editor still has the default results and accessible input', async () => {
  const html = await render(UICombobox, {
    options: [{ value: 'design', label: '디자인' }],
    label: '팀 검색',
    defaultOpen: true,
    portal: false,
  }, { editor: () => h('input', { placeholder: '팀 이름' }) })
  assert.match(html, /<input[^>]+role="combobox"[^>]+aria-label="팀 검색"/)
  assert.match(html, /role="option"[^>]*>[^]*디자인/)
})

test('an open combobox shows alternatives alongside the selected label and filters by default', async () => {
  const props = {
    options: [{ value: 'production', label: '운영' }, { value: 'staging', label: '검증' }],
    modelValue: 'production',
    open: true,
    portal: false,
  }
  const browsing = await render(UICombobox, { ...props, inputValue: '운영' })
  assert.match(browsing, /role="option"[^>]*aria-selected="true"[^>]*>[^]*운영/)
  assert.match(browsing, />검증/)

  const searching = await render(UICombobox, { ...props, inputValue: 'ㄱㅈ' })
  assert.match(searching, />검증/)
  assert.doesNotMatch(searching, />운영/)
})

test('combobox accepts a custom search rule or results filtered externally', async () => {
  const props = {
    options: [{ value: 'production', label: '운영' }, { value: 'staging', label: '검증' }],
    inputValue: 'staging',
    defaultOpen: true,
    portal: false,
  }
  const custom = await render(UICombobox, { ...props, matches: (_label, query, id) => id === query })
  assert.match(custom, />검증/)
  assert.doesNotMatch(custom, />운영/)

  const external = await render(UICombobox, { ...props, matches: false })
  assert.match(external, />검증/)
  assert.match(external, />운영/)
})

test('cascade selection submits the same selected node in the inline and popup layouts', async () => {
  const props = {
    nodes: [{ id: 'Korea', parentID: null }, { id: 'Seoul', parentID: 'Korea' }],
    name: 'region',
    defaultValue: 'Seoul',
    clearable: true,
    clearLabel: 'Clear region',
  }
  for (const inline of [true, false]) {
    const html = await render(CascadeSelect, { ...props, inline })
    const elements = renderedElements(html)
    const field = elements.find(({ tag, attrs }) => tag === 'select' && attrs.get('name') === 'region')
    assert.ok(field)
    assert.ok(elements.some(({ tag, attrs, parent }) => tag === 'option' && parent === field && attrs.get('value') === 'Seoul' && attrs.has('selected')))
    assert.ok(elements.some(({ tag, attrs }) => tag === 'button' && attrs.get('aria-label') === 'Clear region'))
    assert.equal(elements.some(({ tag, attrs }) => tag === 'button' && attrs.has('aria-expanded')), !inline)
  }
})

test('decorating tags preserves their text and individual delete actions', async () => {
  const props = { defaultValue: ['승인', '검토'], placeholder: '상태 추가' }
  const slots = { 'tag-icon': ({ tag }) => tag === '승인' ? h('svg', { 'data-status': 'approved' }) : null }
  for (const reorderable of [false, true]) {
    const html = await render(UITagsInput, { ...props, reorderable }, slots)
    assert.match(html, /<span[^>]*aria-hidden="true"[^>]*>(?:<!--.*?-->)*<svg data-status="approved"/)
    assert.match(html, />승인<\/span>/)
    assert.match(html, /aria-label="Remove 승인"/)
    assert.match(html, /aria-label="Remove 검토"/)
    assert.match(html, /<input[^>]+placeholder="상태 추가"/)
    assert.doesNotMatch(html, /aria-label="태그 모두 지우기"/)
    assert.equal(html.includes('aria-label="Move 승인"'), reorderable)
  }
  const readonly = await render(UITagsInput, { ...props, readonly: true }, slots)
  assert.match(readonly, /data-status="approved"/)
  assert.doesNotMatch(readonly, /aria-label="Remove 승인"|aria-label="Remove 검토"/)
})

test('spin buttons supply the numeric input and step actions', async () => {
  const spinButton = await render(UISpinButton, { min: 1, max: 9, defaultValue: 4, layout: 'field', unit: '개' })
  assert.match(spinButton, /role="spinbutton"/)
  assert.match(spinButton, /aria-label="Increase"/)
  assert.match(spinButton, /aria-label="Decrease"/)
})

test('editable supplies optional confirmation controls', async () => {
  const props = { defaultValue: '배포 이름' }
  const basic = await render(UIEditable, props)
  assert.match(basic, /<button[^>]*>배포 이름<\/button>/)
  assert.match(basic, /<input/)
  assert.doesNotMatch(basic, /aria-label="Save changes"|aria-label="Cancel editing"/)

  // Without a locale, built-in labels fall back to English (D8).
  const custom = await render(UIEditable, {
    ...props,
    showActions: true,
    validate: () => false,
    invalidMessage: '세 글자 이상 입력하세요.',
  })
  assert.match(custom, /<button[^>]+hidden[^>]+aria-label="Save changes"|<button[^>]+aria-label="Save changes"[^>]+hidden/)
  assert.match(custom, /<button[^>]+hidden[^>]+aria-label="Cancel editing"|<button[^>]+aria-label="Cancel editing"[^>]+hidden/)
  assert.match(custom, /<small[^>]+aria-live="polite"><\/small>/)
  assert.doesNotMatch(custom, /aria-invalid="true"|세 글자 이상 입력하세요/)
})

test('composed editors pass placeholders to their inputs without using them as values', async () => {
  const editable = await render(UIEditable, { placeholder: '회의 제목' })
  assert.match(editable, /<button[^>]+data-placeholder[^>]*>회의 제목<\/button>/)
  assert.match(editable, /<input[^>]+placeholder="회의 제목"/)
  assert.doesNotMatch(editable, /value="회의 제목"/)
  const titled = await render(UIEditable, { defaultValue: '주간 회의', placeholder: '회의 제목' })
  assert.match(titled, /<button[^>]+>주간 회의<\/button>/)

  for (const [component, props] of [
    [UINumberField, {}], [UIQuantityField, { unit: 'metre' }], [UISpinButton, { min: '0', max: '100' }],
  ]) {
    const input = await render(component, { ...props, placeholder: '예: 12.5' })
    assert.match(input, /<input[^>]+placeholder="예: 12.5"/)
  }
  const color = await render(UIColorPicker, { defaultValue: '#4168be', defaultFormat: 'hex', draft: '' })
  assert.match(color, /<input[^>]+placeholder="e\.g\. #4168be"/i)
})

test('a color channel input name starts with its visible label', async () => {
  const channel = (label, coordinate, attrs) => h(ColorPickerChannel, { label }, () => h(ColorPickerCoordinateInput, { format: 'rgb', coordinate, ...attrs }))
  const elements = renderedElements(await render(UIColorPicker, { defaultValue: '#4168be' }, () => h(ColorPickerChannels, null, () => [
    channel('R', 'red', { 'aria-label': '빨강' }), channel('G', 'green'), channel('B', 'blue', { 'aria-labelledby': 'custom-blue' }),
  ])))
  const byID = new Map(elements.filter(({ attrs }) => attrs.has('id')).map(element => [element.attrs.get('id'), element]))
  // Follows aria-labelledby, reading a self reference by its aria-label as the accessible name computation does.
  const nameOf = input => input.attrs.get('aria-labelledby').split(' ')
    .map(id => byID.get(id) === input ? input.attrs.get('aria-label') : byID.get(id).text).join(' ')
  const [red, green, blue] = elements.filter(({ attrs }) => attrs.get('data-part') === 'coordinate-input')
  assert.equal(red.parent.tag, 'label')
  assert.equal(nameOf(red), 'R 빨강')
  assert.equal(nameOf(green), 'G')
  assert.equal(green.attrs.has('aria-label'), false)
  assert.equal(blue.attrs.get('aria-labelledby'), 'custom-blue')
})

test('empty search fields have a default prompt and accept an explicit override', async () => {
  for (const [component, props] of [
    [UICombobox, { options: [{ value: 'a', label: '디자인' }] }],
    [UITreeSelect, { nodes: [{ id: 'a', parentID: null, label: '디자인' }] }],
  ]) {
    assert.match(await render(component, props), /<input[^>]+placeholder="Search or select"/)
    assert.match(await render(component, { ...props, placeholder: '팀 검색' }), /<input[^>]+placeholder="팀 검색"/)
    assert.match(await render(component, { ...props, placeholder: '' }), /<input[^>]+\bplaceholder(?:="")?(?=[\s>])/)
  }
})

test('an empty file upload describes whether a file can be picked', async () => {
  const adapter = () => { throw new Error('An empty upload should not execute the adapter') }
  const pickers = elements => elements.filter(({ tag, attrs }) => tag === 'button' && attrs.get('aria-label') === 'Choose file')
  const initial = renderedElements(await render(UIFileUpload, { adapter }))
  assert.ok(initial.some(({ text }) => text === 'Choose file'))
  assert.ok(pickers(initial).some(({ attrs }) => !attrs.has('disabled')))
  for (const props of [{ file: null }, { readonly: true }]) {
    const elements = renderedElements(await render(UIFileUpload, { ...props, adapter }))
    assert.ok(elements.some(({ text }) => text === 'No file selected'))
    assert.equal(pickers(elements).length, 0)
  }
})
