import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyNumberFieldEvent,
  createCalculatorExpression,
  createNumberFieldController,
  createNumberFieldState,
  tryCreateCalculatorExpression,
  tryCreateNumberFieldState,
} from '../../.verification-dist/number-field.js'
import { createNumberFieldFormat } from '../../.verification-dist/editing/number-field-format.js'
import { unwrap } from '../../.verification-dist/result.js'
import { createTextEditingState } from '../../.verification-dist/text.js'

const german = createNumberFieldFormat({ locale: 'de-DE' }), english = createNumberFieldFormat({ locale: 'en-US' })

test('a step adds to the typed number or to the value, and stops at a bound', () => {
  const step = (state, delta, policies) => applyNumberFieldEvent(state, { type: 'step', delta }, policies)
  for (const [value, typed, delta, policies, expected] of [
    ['0.1', null, '0.2', {}, '0.3'],
    ['9007199254740993', null, '1', {}, '9007199254740994'],
    // An empty field starts at 0, also when its owner requires a value.
    [null, null, '-0.1', {}, '-0.1'],
    ['3', '', '1', { required: true }, '1'],
    ['-0.2', '0.2', '0.1', {}, '0.3'],
    // Beyond a bound the number stops at it.
    ['9.5', null, '1', { max: '10' }, '10'],
    ['0.5', null, '-1', { min: '0' }, '0'],
    [null, null, '1', { min: '5' }, '5'],
    // Only the sum has to be allowed.
    ['3', '200', '-1', { max: '100' }, '100'],
    ['3', '-200', '1', { min: '-100' }, '-100'],
    // A step that would not go its own way is none.
    ['10', null, '1', { max: '10' }, 'number-field-value-above-maximum'],
    ['3', '200', '1', { max: '100' }, 'number-field-value-above-maximum'],
    ['0', null, '-1', { min: '0' }, 'number-field-value-below-minimum'],
    ['3', '-200', '-1', { min: '-100' }, 'number-field-value-below-minimum'],
    [null, null, '-1', { min: '5' }, 'number-field-value-below-minimum'],
    ['3', 'x', '1', {}, 'invalid-number-literal'],
  ]) {
    const state = createNumberFieldState(value, typed === null ? undefined : editing(typed)), result = step(state, delta, policies)
    const message = JSON.stringify([value, typed, delta, policies])
    assert.equal(result.ok ? result.value.state.value : result.error.code, expected, message)
    if (result.ok) {
      assert.equal(result.value.state.inputState.snapshot.text, expected, message)
      assert.deepEqual(result.value.commands, [{ type: 'value-committed', value: expected, expression: expected }], message)
    }
  }
  for (const delta of ['no', '', 1, 1n, null, undefined, '1'.repeat(1_025), { toString() { throw new Error('Decimal admission must not coerce objects') } }]) {
    assert.equal(step(createNumberFieldState('1'), delta).error?.code, 'invalid-number-field-value')
  }
  // A step of nothing takes the typed number.
  assert.equal(unwrap(step(createNumberFieldState('1', editing('2')), '0')).state.value, '2')
})

test('a set value takes the place of the typed text and is checked like a typed one', () => {
  const set = (value, policies, state = createNumberFieldState('1', editing('x'))) => applyNumberFieldEvent(state, { type: 'set-value', value }, policies)
  assert.deepEqual(unwrap(set('3.50', {})), {
    state: createNumberFieldState('3.5'), commands: [{ type: 'value-committed', value: '3.5', expression: '3.5' }],
  })
  assert.deepEqual(unwrap(set(null, {})).commands, [{ type: 'value-committed', value: null, expression: '' }])
  assert.equal(unwrap(set('1234.5', { format: german })).state.inputState.snapshot.text, '1234,5')
  // Another one in place of the same value says nothing.
  assert.deepEqual(unwrap(set('1.0', {})), { state: createNumberFieldState('1'), commands: [] })
  for (const [value, policies, code] of [
    ['3', { max: '2' }, 'number-field-value-above-maximum'],
    ['1', { min: '2' }, 'number-field-value-below-minimum'],
    [null, { required: true }, 'number-field-value-required'],
    ['x', {}, 'invalid-number-field-value'],
    ['', {}, 'invalid-number-field-value'],
    [5, {}, 'invalid-number-field-value'],
    [undefined, {}, 'invalid-number-field-value'],
    // The text of an event is no expression.
    ['1+1', { evaluator: createCalculatorExpression() }, 'invalid-number-field-value'],
  ]) {
    const { error } = set(value, policies)
    assert.deepEqual([error?.code, error?.class], [code, 'transition-rejection'], String(value))
  }
  assert.deepEqual([set('1'.repeat(1_025), {}).error.code, set('1'.repeat(1_025), {}).error.class], ['number-field-code-unit-ceiling-exceeded', 'resource-rejection'])
})

test('the calculator follows the rules of arithmetic', () => {
  const evaluator = createCalculatorExpression(), evaluate = (expression) => {
    const result = evaluator.evaluate(expression)
    return result.ok ? result.value.value : result.error.code
  }
  for (const [expression, expected] of [
    ['2 + 3 * 4', '14'], ['(2 + 3) * 4', '20'], ['10-4-3', '3'], ['16/4/2', '2'], ['2^3^2', '512'], ['10^-2', '0.01'], ['0^0', '1'],
    // A sign counts less than a power and more than a product.
    ['-2^2', '-4'], ['(-2)^2', '4'], ['2--2', '4'], ['--3', '3'], ['2*-3', '-6'], ['+5', '5'], ['5×4÷2−1', '9'],
    ['.5+5.', '5.5'], ['  7 ', '7'], ['((((1))))', '1'],
    // A percentage of the left side of a sum, and a hundredth anywhere else.
    ['50+20%', '60'], ['50-20%', '40'], ['50*20%', '10'], ['50/20%', '250'], ['20%', '0.2'], ['100*10%+5%', '10.5'], ['5%%', '0.0005'],
    ['50+-20%', '40'], ['50+(20%)', '60'], ['50+(-20%)', '40'], ['50+20%*2', '50.4'], ['50+(10%+10%)', '50.11'],
    ['0.000000000000001%', '0.00000000000000001'],
    ['', 'empty-calculator-expression'], ['1/0', 'calculator-division-by-zero'], ['0^-1', 'calculator-division-by-zero'],
    ['9^0.5', 'calculator-fractional-exponent'], ['2^1001', 'calculator-exponent-ceiling-exceeded'],
    ['1.2.3', 'invalid-calculator-number'], ['.', 'invalid-calculator-number'], ['1e5', 'unsupported-calculator-token'],
    ['*3', 'calculator-operand-expected'], ['3*', 'calculator-operand-expected'], ['()', 'calculator-operand-expected'], ['%', 'calculator-operand-expected'],
    ['   ', 'calculator-operand-expected'], ['(1+2', 'calculator-closing-parenthesis-expected'], ['(1 2)', 'calculator-closing-parenthesis-expected'],
    ['1+2)', 'unexpected-calculator-token'], ['1 2', 'unexpected-calculator-token'], ['2(3)', 'unexpected-calculator-token'],
  ]) assert.equal(evaluate(expression), expected, expression)
  assert.equal(evaluator.evaluate(5).error.code, 'invalid-calculator-expression')
  assert.deepEqual(evaluator.evaluate('1+x').error.details, { character: 'x', offset: 2 })
})

test('any expression comes out as its parts do on their own', () => {
  const evaluator = createCalculatorExpression({ maxTokens: 1_024, maxOperations: 1_024 })
  let seed = 11
  const next = (limit) => { seed = seed * 48_271 % 2_147_483_647; return seed % limit }
  // Each entry is its text, its value as a fraction, and how tightly it holds together: 1 sum, 2 product, 3 sign, 4 power, 5 number.
  const operand = () => {
    const digits = next(200), decimals = next(3)
    return { text: decimals === 0 ? String(digits) : `${digits}.${String(next(10 ** decimals)).padStart(decimals, '0')}`, rank: 5 }
  }
  const valueOf = (text) => {
    const [whole, decimals = ''] = text.split('.')
    return [BigInt(whole + decimals), 10n ** BigInt(decimals.length)]
  }
  const around = ({ text, rank }, least) => rank < least ? `(${text})` : text
  const build = (depth) => {
    if (depth === 0) { const number = operand(); return { ...number, value: valueOf(number.text) } }
    const left = build(next(depth)), kind = next(5)
    if (kind === 0) return { text: `-${around(left, 3)}`, rank: 3, value: [-left.value[0], left.value[1]] }
    if (kind === 1) {
      const exponent = next(4)
      return { text: `${around(left, 5)}^${exponent}`, rank: 4, value: [left.value[0] ** BigInt(exponent), left.value[1] ** BigInt(exponent)] }
    }
    const right = build(next(depth)), [a, b] = left.value, [c, d] = right.value
    if (kind === 2) return { text: `${around(left, 2)}*${around(right, 3)}`, rank: 2, value: [a * c, b * d] }
    return kind === 3
      ? { text: `${around(left, 1)} + ${around(right, 2)}`, rank: 1, value: [a * d + c * b, b * d] }
      : { text: `${around(left, 1)}-${around(right, 2)}`, rank: 1, value: [a * d - c * b, b * d] }
  }
  let compared = 0
  for (let round = 0; round < 600; round += 1) {
    const { text, value: [numerator, denominator] } = build(1 + next(5)), result = evaluator.evaluate(text)
    // A number can become longer than the calculator lets it.
    if (!result.ok) { assert.equal(result.error.class, 'resource-rejection', text); continue }
    const negative = result.value.value.startsWith('-'), [n, d] = valueOf(result.value.value.replace('-', ''))
    assert.equal((negative ? -n : n) * denominator, numerator * d, text)
    compared += 1
  }
  assert.ok(compared > 500, `${compared} expressions were compared`)
})

test('the calculator stops at each of its limits and refuses limits that are none', () => {
  const code = (expression, options) => {
    const result = createCalculatorExpression(options).evaluate(expression)
    return result.ok ? result.value.value : result.error.code
  }
  assert.equal(code('1/3', { precision: 4 }), '0.3333')
  assert.equal(code('2/3', { precision: 0 }), '1')
  assert.equal(code('2/3', { precision: 2, rounding: 'toward-zero' }), '0.66')
  assert.deepEqual([code('((1))', { maxDepth: 2 }), code('(((1)))', { maxDepth: 2 })], ['1', 'calculator-depth-ceiling-exceeded'])
  // Signs and powers wait for their right side as well, but they do not nest.
  assert.equal(code(`${'-'.repeat(20)}1`, { maxDepth: 1 }), '1')
  assert.deepEqual([code('1+2', { maxTokens: 3 }), code('1+2+3', { maxTokens: 4 })], ['3', 'calculator-token-ceiling-exceeded'])
  assert.deepEqual([code('1+2', { maxOperations: 1 }), code('-1+2', { maxOperations: 1 })], ['3', 'calculator-operation-ceiling-exceeded'])
  assert.deepEqual([code('2^8', { maxExponent: 8 }), code('2^9', { maxExponent: 8 })], ['256', 'calculator-exponent-ceiling-exceeded'])
  assert.deepEqual([code('99+1', { maxCodeUnits: 4 }), code('99*99', { maxCodeUnits: 4 }), code('9^9', { maxCodeUnits: 4 })], ['100', 'calculator-code-unit-ceiling-exceeded', 'calculator-result-ceiling-exceeded'])
  // An expression as long as it may be is no danger to the call stack.
  const deep = 100_000, open = { maxDepth: deep, maxTokens: 3 * deep, maxCodeUnits: 3 * deep, maxOperations: deep }
  assert.equal(code(`${'('.repeat(deep)}1${')'.repeat(deep)}`, open), '1')
  assert.equal(code(`${'-'.repeat(deep)}1`, open), '1')
  for (const options of [{ precision: -1 }, { precision: 1.5 }, { precision: 1_001 }, { rounding: 'up' }, { maxDepth: 0 }, { maxTokens: 0 }, { maxOperations: 0 }, { maxCodeUnits: 0 }, { maxExponent: -1 }]) {
    assert.deepEqual(tryCreateCalculatorExpression(options).error?.class, 'construction', JSON.stringify(options))
  }
})

test('a commit reads the typed text and names it with the value', () => {
  const evaluator = createCalculatorExpression()
  const state = type(createNumberFieldState('50'), '50-20%'), committed = unwrap(applyNumberFieldEvent(state, 'commit', { evaluator }))
  assert.equal(committed.state.value, '40')
  assert.equal(committed.state.inputState.snapshot.text, '40')
  assert.equal(committed.state.inputState.snapshot.selection.focusCodeUnitOffset, 2)
  assert.deepEqual(committed.commands, [{ type: 'value-committed', value: '40', expression: '50-20%' }])
  assert.deepEqual(unwrap(applyNumberFieldEvent(type(committed.state, 'bad'), 'cancel', { evaluator })), { state: committed.state, commands: [] })
  assert.equal(applyNumberFieldEvent(type(committed.state, 'bad'), 'commit', { evaluator }).ok, false)
  // The expression has plain decimals, whatever the person typed.
  const local = unwrap(applyNumberFieldEvent(type(createNumberFieldState(), '1.234,5+1'), 'commit', { evaluator, format: german }))
  assert.deepEqual(local.commands, [{ type: 'value-committed', value: '1235.5', expression: '1234.5+1' }])
  assert.equal(local.state.inputState.snapshot.text, '1235,5')
})

test('a commit that changes nothing tells nothing, and still checks the value', () => {
  const evaluator = { evaluate() { throw new Error('nothing was typed') } }
  for (const [value, format] of [['5', undefined], [null, undefined], ['1234.5', german]]) {
    const state = createNumberFieldState(value, undefined, format), result = unwrap(applyNumberFieldEvent(state, 'commit', { evaluator, format }))
    assert.equal(result.state, state)
    assert.deepEqual(result.commands, [])
  }
  // Another text of the same value takes the text of the value.
  const same = unwrap(applyNumberFieldEvent(type(createNumberFieldState('1.23'), '1.2300'), 'commit'))
  assert.deepEqual([same.state.value, same.state.inputState.snapshot.text, same.commands], ['1.23', '1.23', []])
  // Numbers beyond the digits of a double are not the same.
  assert.equal(unwrap(applyNumberFieldEvent(type(createNumberFieldState('9007199254740992'), '9007199254740993'), 'commit')).commands.length, 1)
  assert.equal(applyNumberFieldEvent(createNumberFieldState('5'), 'commit', { max: '4' }).error.code, 'number-field-value-above-maximum')
  assert.equal(applyNumberFieldEvent(createNumberFieldState(), 'commit', { required: true }).error.code, 'number-field-value-required')
})

test('a commit names what is wrong with a text', () => {
  const calculator = createCalculatorExpression()
  for (const [typed, policies, code, errorClass = 'transition-rejection'] of [
    ['-1', { min: '0' }, 'number-field-value-below-minimum'],
    ['11', { max: '10' }, 'number-field-value-above-maximum'],
    ['', { required: true }, 'number-field-value-required'],
    ['  ', { required: true }, 'number-field-value-required'],
    ['x', {}, 'invalid-number-literal'],
    ['1+1', {}, 'invalid-number-literal'],
    ['1.23,4', { format: german }, 'invalid-number-literal'],
    ['1/0', { evaluator: calculator }, 'calculator-division-by-zero'],
    ['1', { evaluator: { evaluate() { throw new Error('broken') } } }, 'number-evaluator-threw'],
    ['1', { evaluator: { evaluate: () => ({ ok: true, value: { expression: '1', value: 'NaN' } }) } }, 'invalid-number-field-evaluation'],
    ['1', { evaluator: { evaluate: () => ({ ok: true, value: { expression: '1', value: 1 } }) } }, 'invalid-number-field-evaluation'],
    ['1'.repeat(1_025), {}, 'number-field-code-unit-ceiling-exceeded', 'resource-rejection'],
    ['1', { min: 'x' }, 'invalid-number-field-minimum', 'construction'],
    ['1', { max: 5 }, 'invalid-number-field-maximum', 'construction'],
    ['1', { min: '2', max: '1' }, 'inverted-number-field-bounds', 'construction'],
  ]) {
    const { error } = applyNumberFieldEvent(type(createNumberFieldState('5'), typed), 'commit', policies)
    assert.deepEqual([error?.code, error?.class], [code, errorClass], `${typed.slice(0, 10)} ${JSON.stringify(policies)}`)
  }
  const emptied = unwrap(applyNumberFieldEvent(type(createNumberFieldState('5'), ' '), 'commit'))
  assert.deepEqual([emptied.state.value, emptied.state.inputState.snapshot.text], [null, ''])
  assert.deepEqual(emptied.commands, [{ type: 'value-committed', value: null, expression: '' }])
})

test('typing and giving up need none of the policies, so a wrong one does not lock the field', () => {
  const policies = { min: '2', max: '1' }, state = createNumberFieldState('5'), typed = type(state, '6', policies)
  assert.equal(typed.inputState.snapshot.text, '6')
  assert.equal(unwrap(applyNumberFieldEvent(typed, 'cancel', policies)).state.inputState.snapshot.text, '5')
  const canceled = unwrap(applyNumberFieldEvent(state, 'cancel'))
  assert.equal(canceled.state, state)
  assert.deepEqual(canceled.commands, [])
})

test('nothing takes a value while a text is being composed', () => {
  const composing = compose(createNumberFieldState('1'), '2')
  for (const event of ['commit', { type: 'set-value', value: '3' }, { type: 'step', delta: '1' }]) {
    assert.equal(applyNumberFieldEvent(composing, event).error?.code, 'number-field-composition-active')
  }
  assert.deepEqual(unwrap(applyNumberFieldEvent(composing, 'cancel')).state, createNumberFieldState('1'))
})

test('a number field refuses events and states that are none', () => {
  const state = createNumberFieldState('1')
  for (const event of [null, undefined, 'submit', {}, { type: 'other' }, 5]) {
    assert.equal(applyNumberFieldEvent(state, event).error?.code, 'invalid-number-field-event', JSON.stringify(event))
  }
  for (const event of [{ type: 'text' }, { type: 'text', event: null }, { type: 'text', event: { type: 'other' } }]) {
    assert.equal(applyNumberFieldEvent(state, event).error?.class, 'transition-rejection', JSON.stringify(event))
  }
  for (const value of ['x', 5, {}, '1e5', '']) assert.equal(tryCreateNumberFieldState(value).error?.code, 'invalid-number-field-value')
  assert.equal(applyNumberFieldEvent({ value: 'x', inputState: state.inputState }, 'commit').error.class, 'transition-rejection')
  // A state that somebody wrote by hand goes on with the value in its own form.
  assert.deepEqual(unwrap(applyNumberFieldEvent({ value: '01.0', inputState: editing('1') }, 'cancel')).state, state)
})

test('a controlled value is proposed, and the text follows the answer', () => {
  const heard = [], field = control({ value: '5', onValueChange: (details) => heard.push(details) })
  const shows = () => { const { value, inputState } = field.getSnapshot().state; return [value, inputState.snapshot.text] }
  field.type('7')
  assert.equal(field.handleEvent('commit').ok, true)
  assert.deepEqual(heard, [{ value: '7', expression: '7' }])
  assert.deepEqual(shows(), ['5', '7'])
  // The owner takes it, changes it, or keeps its value.
  for (const [answer, text] of [['7', '7'], ['8', '8'], ['5', '5']]) {
    const own = control({ value: '5' })
    own.type('7')
    own.handleEvent('commit')
    unwrap(own.syncControlledValues({ value: answer }))
    assert.deepEqual([own.getSnapshot().state.value, own.text()], [answer, text])
  }
  // Moving the caret in the proposed text does not make a draft of it.
  field.select(0)
  unwrap(field.syncControlledValues({ value: '5' }))
  assert.deepEqual(shows(), ['5', '5'])
  // A text that is still being typed is a draft, and stays with every answer.
  field.type('12')
  unwrap(field.syncControlledValues({ value: '6' }))
  assert.deepEqual(shows(), ['6', '12'])
  // The answer that says nothing new makes no new state.
  const { revision } = field.getSnapshot()
  unwrap(field.syncControlledValues({ value: '6.0' }))
  assert.equal(field.getSnapshot().revision, revision)
  // A step is an answer to wait for, too.
  field.handleEvent({ type: 'step', delta: '1' })
  assert.deepEqual([shows(), heard.at(-1)], [['6', '13'], { value: '13', expression: '13' }])
  unwrap(field.syncControlledValues({ value: '6' }))
  assert.deepEqual(shows(), ['6', '6'])
})

test('an owner may hold a value that a person could not enter', () => {
  const field = control({ value: '500', policies: { max: '100', required: true } })
  assert.equal(field.getSnapshot().state.value, '500')
  unwrap(field.syncControlledValues({ value: null }))
  assert.equal(field.getSnapshot().state.value, null)
  unwrap(field.syncControlledValues({ value: '-3.50' }))
  assert.equal(field.getSnapshot().state.value, '-3.5')
  for (const value of ['x', 5]) assert.equal(field.syncControlledValues({ value }).error.code, 'invalid-number-field-value')
  assert.equal(field.syncControlledValues({}).error.code, 'controlled-shape-mismatch')
})

test('an owner of the text hears of each text that takes the place of its own', () => {
  const heard = [], field = control({ value: '5', inputState: editing('5'), onInputStateChange: (next, previous) => heard.push([next.snapshot.text, previous.snapshot.text]) })
  field.type('7')
  assert.deepEqual([heard.splice(0), field.text()], [[['7', '5']], '5'])
  unwrap(field.syncControlledValues({ value: '5', inputState: editing('7') }))
  assert.deepEqual([heard, field.text()], [[], '7'])
  // Its value moves on and the text of the old one does not stay.
  unwrap(field.syncControlledValues({ value: '5', inputState: editing('5') }))
  unwrap(field.syncControlledValues({ value: '9', inputState: editing('5') }))
  assert.deepEqual([heard.splice(0), field.text()], [[['9', '5']], '9'])
  // A caret of the host is not one of the owner.
  unwrap(field.syncControlledValues({ value: '9', inputState: editing('9'), selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 } }))
  assert.equal(field.getSnapshot().state.inputState.snapshot.selection.focusCodeUnitOffset, 1)
})

test('the caret keeps its place beside the same digits', () => {
  const field = control({ value: '1234' })
  unwrap(field.syncControlledValues({ value: '91234', selection: { anchorCodeUnitOffset: 2, focusCodeUnitOffset: 2 } }))
  assert.equal(field.getSnapshot().state.inputState.snapshot.selection.focusCodeUnitOffset, 3)
  field.type('55')
  unwrap(field.syncControlledValues({ value: '1', selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 } }))
  assert.deepEqual([field.text(), field.getSnapshot().state.inputState.snapshot.selection.focusCodeUnitOffset], ['55', 1])
})

test('another format rewrites a draft, and one that cannot be edited is none', () => {
  const field = control({ defaultValue: '1234.5', policies: { format: german, evaluator: createCalculatorExpression() } })
  assert.equal(field.text(), '1234,5')
  field.type('1.234,5+0,5')
  unwrap(field.configure({ policies: { format: english, evaluator: createCalculatorExpression() } }))
  assert.equal(field.text(), '1234.5+0.5')
  field.type('nothing')
  unwrap(field.configure({ policies: { format: german } }))
  assert.equal(field.text(), 'nothing')
  field.type('7')
  unwrap(field.configure({ policies: { format: german }, readOnly: true }))
  assert.deepEqual([field.text(), field.readDraft()], ['1234,5', null])
  assert.equal(field.type('8').ok, false)
  // The caret still moves where the text cannot be changed.
  assert.equal(field.select(0).ok, true)
  unwrap(field.configure({ policies: { format: german }, disabled: true }))
  assert.equal(field.select(1).error.code, 'interaction-disabled')
  const locked = control({ readOnly: true, defaultValue: '1', defaultInputState: editing('2') })
  assert.equal(locked.text(), '1')
})

test('a text that is being composed stays with the input method', () => {
  const field = control({ value: '1' })
  field.handleEvent({ type: 'text', event: { type: 'composition-start', startCodeUnitOffset: 1, endCodeUnitOffset: 1, text: '2', selection: { anchorCodeUnitOffset: 2, focusCodeUnitOffset: 2 } } })
  unwrap(field.syncControlledValues({ value: '9', selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 } }))
  assert.deepEqual([field.text(), field.getSnapshot().state.inputState.composition !== null], ['12', true])
  unwrap(field.configure({ disabled: true }, { value: '9' }))
  assert.deepEqual([field.text(), field.getSnapshot().state.inputState.composition], ['9', null])
})

test('a field checks its policies once, before anybody types', () => {
  for (const [policies, code] of [
    [{ min: 'x' }, 'invalid-number-field-minimum'], [{ max: 'x' }, 'invalid-number-field-maximum'], [{ min: '2', max: '1' }, 'inverted-number-field-bounds'],
    [{ evaluator: {} }, 'invalid-number-evaluator'], [{ evaluator: null }, 'invalid-number-evaluator'], [{ format: {} }, 'invalid-number-field-format'],
  ]) {
    assert.deepEqual([create({ policies }).error?.code, create({ policies }).error?.class], [code, 'construction'])
    const field = control({ defaultValue: '1' }), before = field.getSnapshot()
    assert.equal(field.configure({ policies }).error?.code, code)
    assert.equal(field.getSnapshot(), before)
  }
})

test('the draft can be read without committing it, and Escape is only for a draft', () => {
  const field = control({ defaultValue: '5', policies: { max: '10', evaluator: createCalculatorExpression() } })
  assert.deepEqual([field.readDraft(), field.getValueText()], [null, '5'])
  assert.equal(field.handleKeyboardInput('Escape').error?.code, 'unsupported-dom-key')
  field.type('20+1')
  assert.deepEqual([unwrap(field.readDraft()), field.getValueText()], ['21', '5'])
  field.type('')
  assert.equal(unwrap(field.readDraft()), null)
  field.type('2+')
  assert.equal(field.readDraft().error.code, 'calculator-operand-expected')
  assert.equal(field.handleKeyboardInput('Escape').ok, true)
  assert.deepEqual([field.text(), field.readDraft()], ['5', null])
})

function create(options) {
  return createNumberFieldController(options, {
    toEvent: (key) => key === 'Escape' ? 'cancel' : key === 'Enter' ? 'commit' : null,
    toEffect: (command) => command,
    unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: 'The key means nothing here.' }),
  })
}

function control(options) {
  const controller = unwrap(create(options)), text = () => controller.getSnapshot().state.inputState.snapshot.text
  const edit = (event) => controller.handleEvent({ type: 'text', event })
  return {
    ...controller,
    text,
    type: (typed) => edit(replace(text(), typed)),
    select: (offset) => edit({ type: 'select', selection: { anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset } }),
  }
}

function editing(text) {
  return createTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}

function replace(previous, text) {
  return {
    type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: previous.length, text,
    selection: { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length },
  }
}

function type(state, text, policies = {}) {
  return unwrap(applyNumberFieldEvent(state, { type: 'text', event: replace(state.inputState.snapshot.text, text) }, policies)).state
}

function compose(state, text) {
  const { length } = state.inputState.snapshot.text, end = length + text.length
  return unwrap(applyNumberFieldEvent(state, { type: 'text', event: {
    type: 'composition-start', startCodeUnitOffset: length, endCodeUnitOffset: length, text,
    selection: { anchorCodeUnitOffset: end, focusCodeUnitOffset: end },
  } })).state
}
