import assert from 'node:assert/strict'
import test from 'node:test'
import { applyNumberFieldEvent, createCalculatorExpression, createNumberFieldState } from '../../.verification-dist/number-field.js'
import { createNumberFieldFormat, tryCreateNumberFieldFormat } from '../../.verification-dist/editing/number-field-format.js'
import { applyQuantityFieldEvent, createQuantityFieldState } from '../../.verification-dist/quantity-field.js'
import { unwrap } from '../../.verification-dist/result.js'
import { createTextEditingState } from '../../.verification-dist/text.js'
import { createUnitRegistry } from '../../.verification-dist/units.js'

const won = { style: 'currency', currency: 'KRW' }
const euro = { style: 'currency', currency: 'EUR' }

function edit(text) {
  return createTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}

function commit(text, policies, value = null) {
  return applyNumberFieldEvent(createNumberFieldState(value, edit(text)), 'commit', policies)
}

test('a format shows a value in its locale and gives the editing text without groups or symbols', () => {
  for (const [locale, options, value, shown, edited] of [
    ['ko-KR', {}, '1234567.5', '1,234,567.5', '1234567.5'],
    ['de-DE', {}, '1234567.5', '1.234.567,5', '1234567,5'],
    ['en-IN', {}, '1234567.5', '12,34,567.5', '1234567.5'],
    ['ko-KR', won, '-1234567', '-₩1,234,567', '-1234567'],
    ['de-DE', euro, '1234.5', '1.234,50\u00a0€', '1234,5'],
    ['ko-KR', { useGrouping: false }, '2026', '2026', '2026'],
    ['ar-EG', {}, '1234.5', '١٬٢٣٤٫٥', '١٢٣٤٫٥'],
  ]) {
    const format = createNumberFieldFormat({ locale, ...options })
    assert.equal(format.format(value), shown, `${locale} ${value}`)
    assert.equal(format.edit(value), edited, `${locale} ${value}`)
    assert.equal(format.read(edited), value)
  }
})

test('a shown text keeps every digit of the value unless an option limits them', () => {
  assert.equal(createNumberFieldFormat({ locale: 'ko-KR', ...won }).format('1234.56'), '₩1,234.56')
  assert.equal(createNumberFieldFormat({ locale: 'en-US', minimumFractionDigits: 2 }).format('0.123456'), '0.123456')
  assert.equal(createNumberFieldFormat({ locale: 'en-US', minimumFractionDigits: 2 }).format('12.5'), '12.50')
  const limited = createNumberFieldFormat({ locale: 'en-US', maximumFractionDigits: 2 })
  assert.equal(limited.format('0.123456'), '0.12')
  assert.equal(limited.edit('0.123456'), '0.123456')
  assert.equal(createNumberFieldFormat({ locale: 'en-US', maximumSignificantDigits: 2 }).format('1234.5'), '1,200')
  // More digits than an engine can format show as the text that is edited.
  const long = `0.${'1'.repeat(120)}`
  assert.equal(createNumberFieldFormat({ locale: 'de-DE' }).format(long), long.replace('.', ','))
  assert.equal(createNumberFieldFormat({ locale: 'en-US' }).format('9'.repeat(310)), '9'.repeat(310))
  // Zeros that the options put in front are part of a shown text, not of a typed one.
  const filled = createNumberFieldFormat({ locale: 'en-US', minimumIntegerDigits: 4 })
  assert.deepEqual([filled.format('5'), filled.read('0,005'), filled.read('00,005')], ['0,005', '0005', null])
})

test('a shown amount is exact beyond the digits of a double', () => {
  const format = createNumberFieldFormat({ locale: 'ko-KR', ...won })
  assert.equal(format.format('999999999999999999'), '₩999,999,999,999,999,999')
  assert.equal(format.read('₩999,999,999,999,999,999'), '999999999999999999')
  assert.equal(createNumberFieldFormat({ locale: 'en-US' }).format('-9007199254740993.25'), '-9,007,199,254,740,993.25')
})

test('a group separator is read only where a group can stand', () => {
  const korean = createNumberFieldFormat({ locale: 'ko-KR' }), german = createNumberFieldFormat({ locale: 'de-DE' })
  const indian = createNumberFieldFormat({ locale: 'en-IN' }), french = createNumberFieldFormat({ locale: 'fr-FR' })
  assert.equal(korean.read('1,234,567.5'), '1234567.5')
  assert.equal(korean.read('12,34,567'), '1234567')
  assert.equal(indian.read('12,34,567.5'), '1234567.5')
  for (const text of ['1,5', '1,23', '1234,567', '1,2345', '0,123', '1,234,56', '1,23,4567']) assert.equal(korean.read(text), null, text)
  // A locale that groups with a point reads one as a group, never as a fraction.
  assert.equal(german.read('1.234'), '1234')
  assert.equal(german.read('1.234,5'), '1234.5')
  assert.equal(german.read('1.5'), null)
  // Where a point does not group, it starts the fraction beside the separator of the locale.
  assert.equal(french.read('1234,5'), '1234.5')
  assert.equal(french.read('1234.5'), '1234.5')
  for (const space of [' ', '\u00a0', '\u202f', '\u2009']) assert.equal(french.read(`1${space}234${space}567,5`), '1234567.5')
  assert.equal(french.read('1 5'), null)
})

test('a pasted text is read with its currency, sign and digits', () => {
  const korean = createNumberFieldFormat({ locale: 'ko-KR', ...won }), german = createNumberFieldFormat({ locale: 'de-DE', ...euro })
  for (const [text, value] of [['₩1,234', '1234'], [' ₩ 1,234 ', '1234'], ['-₩1,234', '-1234'], ['₩-1,234', '-1234'], ['−1,234', '-1234'], ['１，２３４', '1234'], ['￦1,234', '1234']]) {
    assert.equal(korean.read(text), value, text)
  }
  assert.equal(german.read('1.234,50 €'), '1234.50')
  assert.equal(german.read('-1.234,50\u00a0€'), '-1234.50')
  const accounting = createNumberFieldFormat({ locale: 'en-US', style: 'currency', currency: 'USD', currencySign: 'accounting' })
  assert.equal(accounting.format('-1234.5'), '($1,234.50)')
  assert.equal(accounting.read('($1,234.50)'), '-1234.50')
  assert.equal(accounting.read('(1+2)'), '(1+2)')
  // Around a calculation they would turn the sign of its first number only.
  assert.equal(accounting.read('($1,000+500)'), null)
  assert.equal(german.read('-5+3 €'), '-5+3')
  for (const [locale, currency, text] of [['nl-NL', 'EUR', '-€ 5'], ['nl-NL', 'EUR', '€ -5'], ['de-CH', 'CHF', '-CHF 5'], ['de-CH', 'CHF', 'CHF-5']]) {
    assert.equal(createNumberFieldFormat({ locale, style: 'currency', currency }).read(text), '-5', `${locale} ${text}`)
  }
  const named = createNumberFieldFormat({ locale: 'pl-PL', style: 'currency', currency: 'PLN', currencyDisplay: 'name' })
  for (const value of ['1', '3', '5', '-22.5']) assert.equal(Number(named.read(named.format(value))), Number(value))
  // Another currency is not taken for this one.
  assert.equal(commit('$5', { format: korean }).ok, false)
})

test('the digits and separators of an Arabic keyboard are read in every locale', () => {
  for (const [locale, text, value] of [
    ['ar-AE', '١٢٣', '123'], ['ar-AE', '١٬٢٣٤٫٥', '1234.5'], ['ar-MA', '١٬٢٣٤٫٥', '1234.5'], ['ur-PK', '۱۲۳', '123'],
    ['fa-IR', '١٢٣', '123'], ['ar-EG', '۱۲۳', '123'], ['en-US', '١٢٣', '123'],
  ]) assert.equal(createNumberFieldFormat({ locale }).read(text), value, `${locale} ${text}`)
  const policies = { format: createNumberFieldFormat({ locale: 'ar-EG' }), evaluator: createCalculatorExpression() }
  assert.equal(unwrap(commit('٥٠+٢٠٪', policies)).state.value, '60')
})

test('a text without a number is left to the evaluator', () => {
  const format = createNumberFieldFormat({ locale: 'en-US', style: 'currency', currency: 'USD' })
  assert.deepEqual([format.read('abc'), format.read('$abc'), format.read(''), format.read('1,23')], ['abc', 'abc', '', null])
})

test('the texts of many locales read back to the same value', () => {
  for (const locale of ['ga', 'br', 'ko-KR', 'ja-JP', 'de-DE', 'de-CH', 'de-AT', 'en-IN', 'fr-FR', 'fr-CH', 'es-ES', 'pt-PT', 'sv-SE', 'ar-EG', 'fa-IR', 'hi-IN', 'he-IL', 'bn-BD', 'pt-CV', 'zh-CN-u-nu-hanidec']) {
    for (const options of [{}, { minimumIntegerDigits: 5 }, won, euro, { style: 'currency', currency: 'CVE' }, { ...euro, currencySign: 'accounting' }, { ...euro, currencyDisplay: 'name' }]) {
      const format = createNumberFieldFormat({ locale, ...options })
      for (const value of ['0', '7', '-7', '1234', '1000000', '-1234567.891', '0.05', '12345678901234567890.123']) {
        const policies = { format }, message = `${locale} ${JSON.stringify(options)} ${value}`
        assert.equal(unwrap(commit(format.edit(value), policies)).state.value, value, message)
        assert.equal(unwrap(commit(format.format(value), policies)).state.value, value, message)
      }
    }
  }
})

test('a format of another notation, unit or locale is refused', () => {
  for (const options of [undefined, {}, { locale: '' }, { locale: 'not a locale' }, { locale: 'ko-KR', style: 'percent' }, { locale: 'ko-KR', style: 'unit', unit: 'meter' },
    { locale: 'ko-KR', notation: 'compact' }, { locale: 'ko-KR', style: 'currency' }, { locale: 'ko-KR', minimumFractionDigits: 3, maximumFractionDigits: 1 }]) {
    const result = tryCreateNumberFieldFormat(options)
    assert.equal(result.ok, false, JSON.stringify(options))
    assert.equal(result.error.code, 'invalid-number-field-format')
  }
})

test('number field states and events take their texts from the format and keep a plain value', () => {
  const format = createNumberFieldFormat({ locale: 'de-DE', ...euro }), policies = { format, evaluator: createCalculatorExpression(), max: '2000' }
  const state = createNumberFieldState('1234.5', undefined, format)
  assert.equal(state.inputState.snapshot.text, '1234,5')
  const committed = unwrap(commit('1.200,5/2', policies))
  assert.equal(committed.state.value, '600.25')
  assert.equal(committed.state.inputState.snapshot.text, '600,25')
  assert.deepEqual(committed.commands.at(-1), { type: 'value-committed', value: '600.25', expression: '1200.5/2' })
  assert.equal(unwrap(commit('50,5+20%', policies)).state.value, '60.6')
  assert.equal(unwrap(applyNumberFieldEvent(state, { type: 'step', delta: '0.25' }, policies)).state.inputState.snapshot.text, '1234,75')
  assert.equal(unwrap(applyNumberFieldEvent(state, { type: 'set-value', value: '-0.5' }, policies)).state.inputState.snapshot.text, '-0,5')
  assert.equal(unwrap(applyNumberFieldEvent({ ...state, inputState: edit('x') }, 'cancel', policies)).state.inputState.snapshot.text, '1234,5')
  assert.equal(commit('2.000,01', policies).error.code, 'number-field-value-above-maximum')
  const refused = commit('1.5', policies, '7')
  assert.equal(refused.error.code, 'invalid-number-literal')
  assert.deepEqual(refused.error.details, { expression: '1.5' })
  assert.equal(unwrap(commit('  ', policies)).state.value, null)
})

test('quantity field reads its number in the format, beside a unit too', () => {
  const registry = createUnitRegistry([
    { id: 'gram', symbol: 'g', dimension: { mass: 1 }, scale: '1' },
    { id: 'kilogram', symbol: 'kg', dimension: { mass: 1 }, scale: '1000' },
  ])
  const policies = { registry, canonicalUnit: 'gram', evaluator: createCalculatorExpression(), format: createNumberFieldFormat({ locale: 'de-DE', minimumFractionDigits: 2 }) }
  const state = createQuantityFieldState(policies, { quantity: { value: '1234500', unit: 'gram' }, displayUnit: 'kilogram' })
  assert.equal(state.inputState.snapshot.text, '1234,5')
  const typed = unwrap(applyQuantityFieldEvent({ ...state, inputState: edit('1.500,25 g') }, 'commit', policies))
  assert.deepEqual(typed.state.quantity, { value: '1500.25', unit: 'gram' })
  assert.equal(typed.state.displayUnit, 'gram')
  assert.equal(typed.state.inputState.snapshot.text, '1500,25')
  assert.equal(unwrap(applyQuantityFieldEvent(typed.state, { type: 'set-display-unit', unit: 'kilogram' }, policies)).state.inputState.snapshot.text, '1,50025')
  assert.equal(unwrap(applyQuantityFieldEvent({ ...state, inputState: edit('x') }, 'cancel', policies)).state.inputState.snapshot.text, '1234,5')
  assert.equal(applyQuantityFieldEvent({ ...state, inputState: edit('1.5 kg') }, 'commit', policies).ok, false)
})
