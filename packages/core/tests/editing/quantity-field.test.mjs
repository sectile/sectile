import assert from 'node:assert/strict'
import test from 'node:test'
import { createNumberFieldFormat } from '../../.verification-dist/editing/number-field-format.js'
import { createCalculatorExpression } from '../../.verification-dist/number-field.js'
import {
  applyQuantityFieldEvent,
  createQuantityFieldController,
  createQuantityFieldState,
  getQuantityFieldDisplayUnits,
  parseQuantityInput,
  tryCreateQuantityFieldState,
} from '../../.verification-dist/quantity-field.js'
import { unwrap } from '../../.verification-dist/result.js'
import { createTextEditingState } from '../../.verification-dist/text.js'
import {
  createMetricUnitSystem,
  createStandardUnitRegistry,
  createUnitRegistry,
  createUSCustomaryUnitSystem,
} from '../../.verification-dist/units.js'

const registry = createStandardUnitRegistry(), evaluator = createCalculatorExpression()
const german = createNumberFieldFormat({ locale: 'de-DE' }), english = createNumberFieldFormat({ locale: 'en-US' })
const mass = { registry, canonicalUnit: 'kilogram' }

test('quantity display units preserve preference order, deduplicate and include the active unit', () => {
  const small = createUnitRegistry([
    { id: 'meter', symbol: 'm', dimension: { length: 1 }, scale: '1' },
    { id: 'centimeter', symbol: 'cm', dimension: { length: 1 }, scale: '0.01' },
    { id: 'inch', symbol: 'in', dimension: { length: 1 }, scale: '0.0254' },
    { id: 'second', symbol: 's', dimension: { time: 1 }, scale: '1' },
  ]), policies = { registry: small, canonicalUnit: 'meter' }
  assert.deepEqual(getQuantityFieldDisplayUnits(policies, 'centimeter'), ['meter', 'centimeter', 'inch'])
  const preferred = ['inch', 'inch']
  const units = getQuantityFieldDisplayUnits({ ...policies, unitSystem: { getUnits: () => preferred } }, 'centimeter')
  assert.deepEqual(units, ['inch', 'centimeter'])
  assert.deepEqual(preferred, ['inch', 'inch'])
  assert.equal(Object.isFrozen(units), true)
})

test('a quantity is kept in the canonical unit and shown in another one', () => {
  const state = createQuantityFieldState(mass, { quantity: { value: '500', unit: 'gram' }, displayUnit: 'gram' })
  assert.deepEqual([state.quantity, shown(state)], [{ value: '0.5', unit: 'kilogram' }, '500 gram'])
  const moved = unwrap(applyQuantityFieldEvent(state, { type: 'set-display-unit', unit: 'pound' }, mass))
  assert.equal(moved.state.quantity, state.quantity)
  assert.deepEqual([shown(moved.state), moved.commands], ['1.102311310924 pound', []])
  assert.equal(shown(createQuantityFieldState({ ...mass, unitSystem: createUSCustomaryUnitSystem(registry) }, { quantity: { value: '1', unit: 'pound' } })), '1 pound')
  assert.equal(shown(createQuantityFieldState({ ...mass, unitSystem: createMetricUnitSystem(registry) })), ' kilogram')
  assert.equal(shown(createQuantityFieldState({ ...mass, unitSystem: createUSCustomaryUnitSystem(registry) }, { displayUnit: 'gram' })), ' gram')
})

test('a typed number comes back as it was typed, in every unit and with every rounding', () => {
  let seed = 5
  const next = (limit) => { seed = seed * 48_271 % 2_147_483_647; return seed % limit }
  for (const unit of registry.units) {
    const [reference] = registry.units.filter(({ id }) => registry.compatible(id, unit.id))
    for (const canonicalUnit of [reference.id, unit.id]) for (const rounding of ['half-even', 'half-up', 'toward-zero']) for (const precision of [undefined, 0, 3, 40]) {
      const policies = { registry, canonicalUnit, rounding, ...(precision === undefined ? {} : { precision }) }
      let state = createQuantityFieldState(policies, { displayUnit: unit.id })
      for (let round = 0; round < 4; round += 1) {
        const decimals = Math.min(precision ?? 12, next(13)), digits = String(1 + next(9_999_999)), whole = next(2) === 0 ? '-' : ''
        const typed = decimals === 0 ? `${whole}${digits}` : `${whole}${digits}.${'0'.repeat(decimals - 1)}${1 + next(9)}`
        state = unwrap(applyQuantityFieldEvent(type(state, typed, policies), 'commit', policies)).state
        assert.equal(shown(state), `${typed} ${unit.id}`, JSON.stringify({ canonicalUnit, rounding, precision }))
        // Another commit finds the same quantity.
        assert.equal(unwrap(applyQuantityFieldEvent(type(state, `${typed} `, policies), 'commit', policies)).commands.length, 0)
      }
    }
  }
})

test('the precision is about the number that shows', () => {
  const policies = { ...mass, precision: 1 }
  let state = createQuantityFieldState(policies, { quantity: { value: '70.123456', unit: 'kilogram' } })
  // An owner may know more than the field shows, and a look at it takes nothing away.
  assert.deepEqual([state.quantity.value, shown(state)], ['70.123456', '70.1 kilogram'])
  assert.deepEqual(unwrap(applyQuantityFieldEvent(state, 'commit', policies)), { state, commands: [] })
  assert.equal(unwrap(applyQuantityFieldEvent(type(state, '70.1', policies), 'commit', policies)).state.quantity.value, '70.123456')
  state = unwrap(applyQuantityFieldEvent(type(state, '70.26', policies), 'commit', policies)).state
  assert.deepEqual([state.quantity.value, shown(state)], ['70.3', '70.3 kilogram'])
  // Without one the canonical unit keeps every decimal.
  const all = unwrap(applyQuantityFieldEvent(type(createQuantityFieldState(mass), '0.12345678901234567', mass), 'commit', mass)).state
  assert.deepEqual([all.quantity.value, shown(all)], ['0.12345678901234567', '0.12345678901234567 kilogram'])
})

test('a bound can be entered in every unit in which it shows', () => {
  const policies = { ...mass, min: '1', max: '100' }
  for (const [unit, least, most] of [['pound', '2.204622621849', '220.462262184878'], ['ounce', '35.27396194958', '3527.396194958041']]) {
    const state = createQuantityFieldState(policies, { quantity: { value: '50', unit: 'kilogram' }, displayUnit: unit })
    const commit = (typed) => applyQuantityFieldEvent(type(state, typed, policies), 'commit', policies)
    assert.deepEqual([unwrap(commit(least)).state.quantity.value, unwrap(commit(most)).state.quantity.value], ['1', '100'], unit)
    assert.equal(commit(String(Number(least) - 1)).error.code, 'quantity-below-minimum')
    assert.equal(commit(String(Number(most) + 1)).error.code, 'quantity-above-maximum')
    // A step stops there.
    const step = (delta) => unwrap(applyQuantityFieldEvent(state, { type: 'step', delta }, policies)).state
    assert.deepEqual([step('1000000').quantity.value, step('-1000000').quantity.value], ['100', '1'])
    assert.equal(applyQuantityFieldEvent(step('1000000'), { type: 'step', delta: '1' }, policies).error.code, 'quantity-above-maximum')
    assert.equal(applyQuantityFieldEvent(step('-1000000'), { type: 'step', delta: '-1' }, policies).error.code, 'quantity-below-minimum')
  }
})

test('a step and a set value count in the unit that shows', () => {
  const state = createQuantityFieldState(mass, { quantity: { value: '1', unit: 'kilogram' }, displayUnit: 'gram' })
  const apply = (event, from = state) => {
    const { state: { quantity }, commands } = unwrap(applyQuantityFieldEvent(from, event, mass))
    assert.deepEqual(commands.map(({ value }) => value), [quantity])
    return quantity?.value
  }
  assert.equal(apply({ type: 'step', delta: '10' }), '1.01')
  assert.equal(apply({ type: 'set-value', value: '250' }), '0.25')
  assert.equal(apply({ type: 'set-value', value: null }), undefined)
  // The typed number counts, in the unit that was typed with it.
  assert.equal(apply({ type: 'step', delta: '1' }, type(state, '5', mass)), '0.006')
  assert.equal(apply({ type: 'step', delta: '1' }, type(state, '5 kg', mass)), '6')
  assert.equal(apply({ type: 'step', delta: '3' }, type(state, '', mass)), '0.003')
  for (const event of [{ type: 'step', delta: 'x' }, { type: 'step', delta: 1 }, { type: 'set-value', value: 'x' }, { type: 'set-value', value: '5 kg' }, { type: 'set-value' }]) {
    const { error } = applyQuantityFieldEvent(state, event, mass)
    assert.deepEqual([error.code, error.class], ['invalid-quantity-value', 'transition-rejection'], JSON.stringify(event))
  }
  assert.equal(applyQuantityFieldEvent(state, { type: 'set-value', value: null }, { ...mass, required: true }).error.code, 'required-quantity')
})

test('a commit takes the unit that was typed, and names the text', () => {
  const policies = { ...mass, evaluator }
  const state = createQuantityFieldState(policies, { quantity: { value: '1', unit: 'kilogram' } })
  const committed = unwrap(applyQuantityFieldEvent(type(state, ' 100-20% g', policies), 'commit', policies))
  assert.deepEqual([committed.state.quantity.value, shown(committed.state)], ['0.08', '80 gram'])
  assert.deepEqual(committed.commands, [{ type: 'quantity-committed', value: { value: '0.08', unit: 'kilogram' }, expression: ' 100-20% g', displayUnit: 'gram' }])
  // Only another unit for the same amount is no other quantity.
  const moved = unwrap(applyQuantityFieldEvent(type(state, '1000 g', policies), 'commit', policies))
  assert.deepEqual([shown(moved.state), moved.commands, moved.state.quantity], ['1000 gram', [], state.quantity])
  // A unit without a name of its own is converted to the one that shows.
  const speed = { registry, canonicalUnit: 'metre-per-second' }
  const fast = unwrap(applyQuantityFieldEvent(type(createQuantityFieldState(speed, { displayUnit: 'kilometre-per-hour' }), '1 mi/min', speed), 'commit', speed))
  assert.deepEqual(shown(fast.state), '96.56064 kilometre-per-hour')
  for (const [typed, code] of [
    ['5 s', 'incompatible-unit-dimensions'], ['5 s^2', 'incompatible-unit-dimensions'], ['5 stone', 'unknown-unit-token'], ['1/0 kg', 'calculator-division-by-zero'],
    ['kg', 'unsupported-calculator-token'], ['5 ft 3 in', 'unsupported-calculator-token'],
  ]) assert.equal(applyQuantityFieldEvent(type(state, typed, policies), 'commit', policies).error?.code, code, typed)
})

test('another unit commits the typed text first, and does not come without it', () => {
  const policies = { ...mass, max: '100' }, to = (state, unit) => applyQuantityFieldEvent(state, { type: 'set-display-unit', unit }, policies)
  const state = createQuantityFieldState(policies, { quantity: { value: '1', unit: 'kilogram' } })
  const typed = unwrap(to(type(state, '2', policies), 'gram'))
  assert.deepEqual([typed.state.quantity.value, shown(typed.state)], ['2', '2000 gram'])
  assert.deepEqual(typed.commands, [{ type: 'quantity-committed', value: { value: '2', unit: 'kilogram' }, expression: '2', displayUnit: 'gram' }])
  assert.equal(shown(unwrap(to(type(state, '1 lb', policies), 'gram')).state), '453.59237 gram')
  assert.equal(to(type(state, '200', policies), 'gram').error.code, 'quantity-above-maximum')
  assert.equal(to(type(state, 'x', policies), 'gram').error.code, 'invalid-number-literal')
  assert.equal(to(state, 'parsec').error.code, 'unknown-display-unit')
  assert.equal(to(state, 'second').error.code, 'incompatible-display-unit')
  assert.equal(to(compose(state, '5'), 'gram').error.code, 'quantity-commit-during-composition')
  // The unit that is there already asks for nothing.
  const draft = type(state, 'x', policies)
  assert.equal(unwrap(to(draft, 'kilogram')).state, draft)
})

test('a quantity field refuses what is no event and no state', () => {
  const state = createQuantityFieldState(mass)
  for (const event of [null, undefined, 'submit', {}, { type: 'other' }, 5]) {
    assert.equal(applyQuantityFieldEvent(state, event, mass).error?.code, 'invalid-quantity-field-event', JSON.stringify(event))
  }
  const composing = compose(state, '5')
  for (const event of ['commit', { type: 'step', delta: '1' }, { type: 'set-value', value: '1' }]) {
    assert.equal(applyQuantityFieldEvent(composing, event, mass).error.code, 'quantity-commit-during-composition')
  }
  assert.equal(shown(unwrap(applyQuantityFieldEvent(composing, 'cancel', mass)).state), ' kilogram')
  for (const quantity of [{}, 5, 'x', { value: 5, unit: 'gram' }, { value: 'x', unit: 'gram' }, { value: '5' }]) {
    assert.equal(tryCreateQuantityFieldState(mass, { quantity }).error?.code, 'invalid-quantity-value', JSON.stringify(quantity))
  }
  assert.equal(tryCreateQuantityFieldState(mass, { quantity: { value: '5', unit: 'second' } }).error.code, 'incompatible-unit-dimensions')
  assert.equal(tryCreateQuantityFieldState(mass, { displayUnit: 'second' }).error.class, 'construction')
})

test('policies are checked as a whole, before anybody types', () => {
  for (const [policies, code] of [
    [undefined, 'invalid-unit-registry'], [{ canonicalUnit: 'kilogram' }, 'invalid-unit-registry'], [{ ...mass, registry: {} }, 'invalid-unit-registry'],
    [{ ...mass, canonicalUnit: 'parsec' }, 'unknown-canonical-unit'], [{ ...mass, unitSystem: {} }, 'invalid-unit-system'],
    [{ ...mass, min: 'x' }, 'invalid-quantity-minimum'], [{ ...mass, max: 'x' }, 'invalid-quantity-maximum'], [{ ...mass, min: '2', max: '1' }, 'inverted-quantity-bounds'],
    [{ ...mass, precision: -1 }, 'invalid-precision'], [{ ...mass, precision: 1_001 }, 'invalid-precision'], [{ ...mass, rounding: 'up' }, 'invalid-decimal-rounding'],
    [{ ...mass, evaluator: {} }, 'invalid-number-evaluator'], [{ ...mass, format: {} }, 'invalid-number-field-format'],
  ]) {
    const { error } = tryCreateQuantityFieldState(policies)
    assert.deepEqual([error?.code, error?.class], [code, 'construction'])
    assert.equal(create({ policies }).error?.code, code)
  }
})

test('quantity input takes the shortest unit that leaves a number in front of it', () => {
  const parse = (text, options = {}) => {
    const result = parseQuantityInput(text, { registry, evaluator, ...options })
    if (!result.ok) return result.error.code
    assert.equal(result.value.expression, text)
    return [result.value.value, result.value.unitExpression?.resolvedUnit]
  }
  for (const [text, expected] of [
    ['150cm', ['150', 'centimetre']], ['150 cm ', ['150', 'centimetre']], ['100-20% cm', ['80', 'centimetre']], ['(1+2)m', ['3', 'metre']],
    ['9.8 m/s²', ['9.8', 'metre-per-second-squared']], ['3 fl oz', ['3', 'fluid-ounce']], ['5 m s', ['5', null]], ['5 l', ['5', 'litre']],
    ['20 °C', ['20', 'celsius']], ['12', ['12', undefined]], ['', [null, undefined]], ['   ', [null, undefined]],
    // Without a unit that is called so, a percent sign belongs to the number.
    ['50%', ['0.5', undefined]],
    ['5 lux', 'unknown-unit-token'], ['5 °X', 'unknown-unit-token'], ['5 m^', 'invalid-unit-exponent'], ['1/0 kg', 'calculator-division-by-zero'],
    ['5 ft 3 in', 'unsupported-calculator-token'], ['kg', 'unsupported-calculator-token'], ['x', 'unsupported-calculator-token'],
  ]) assert.deepEqual(parse(text), expected, JSON.stringify(text))
  // A registry that has the percent as a unit reads it as one.
  const rates = createUnitRegistry([{ id: 'ratio', symbol: 'x', dimension: {}, scale: '1' }, { id: 'percent', symbol: '%', dimension: {}, scale: '0.01' }])
  assert.deepEqual(parse('50+10%', { registry: rates }), ['60', 'percent'])
  assert.deepEqual(parse('1.234,5 kg', { format: german }), ['1234.5', 'kilogram'])
  assert.equal(parseQuantityInput('1.23,5 kg', { registry, format: german }).error.code, 'invalid-number-literal')
  assert.equal(parseQuantityInput(5, { registry }).error.code, 'invalid-quantity-input')
  assert.deepEqual([parseQuantityInput('1'.repeat(1_025), { registry }).error.code, parseQuantityInput('1'.repeat(1_025), { registry }).error.class], ['quantity-code-unit-ceiling-exceeded', 'resource-rejection'])
})

test('a long text costs one look at each unit in it', () => {
  let read = 0
  const counting = { evaluate: (expression) => { read += 1; return evaluator.evaluate(expression) } }
  parseQuantityInput(`${'x'.repeat(1_000)} kg`, { registry, evaluator: counting })
  assert.ok(read <= 4, `${read} numbers were read`)
})

test('a held unit keeps its number until the owner takes the other one', () => {
  const heard = [], field = control({
    policies: mass, displayUnit: 'kilogram', defaultQuantity: { value: '1', unit: 'kilogram' },
    onDisplayUnitChange: (unit) => heard.push(unit), onQuantityChange: ({ value, displayUnit }) => heard.push([value.value, displayUnit]),
  })
  field.handleEvent({ type: 'set-display-unit', unit: 'gram' })
  assert.deepEqual([heard.splice(0), field.shown()], [['gram'], '1 kilogram'])
  unwrap(field.syncControlledValues({ displayUnit: 'gram' }))
  assert.equal(field.shown(), '1000 gram')
  // A typed unit is proposed too, and the amount shows in the held unit until then.
  field.type('2 kg')
  field.handleEvent('commit')
  assert.deepEqual([heard.splice(0), field.shown()], [['kilogram', ['2', 'kilogram']], '2000 gram'])
  unwrap(field.syncControlledValues({ displayUnit: 'gram' }))
  assert.equal(field.shown(), '2000 gram')
  unwrap(field.syncControlledValues({ displayUnit: 'kilogram' }))
  assert.equal(field.shown(), '2 kilogram')
})

test('a held quantity is proposed, and the text follows the answer', () => {
  for (const [answer, text] of [['0.002', '2 gram'], ['1', '1000 gram'], ['0.5', '500 gram']]) {
    const heard = [], field = control({ policies: mass, quantity: { value: '1', unit: 'kilogram' }, defaultDisplayUnit: 'gram', onQuantityChange: (details) => heard.push(details) })
    field.type('2')
    field.handleEvent('commit')
    assert.deepEqual(heard, [{ value: { value: '0.002', unit: 'kilogram' }, expression: '2', displayUnit: 'gram' }])
    assert.deepEqual([field.getSnapshot().state.quantity.value, field.shown()], ['1', '2 gram'])
    unwrap(field.syncControlledValues({ quantity: { value: answer, unit: 'kilogram' } }))
    assert.equal(field.shown(), text)
  }
  // The same amount in another unit says nothing new.
  const field = control({ policies: mass, quantity: { value: '1', unit: 'kilogram' } }), { revision } = field.getSnapshot()
  unwrap(field.syncControlledValues({ quantity: { value: '1000', unit: 'gram' } }))
  assert.equal(field.getSnapshot().revision, revision)
})

test('a typed number stays the same amount when the owner changes the unit', () => {
  const field = control({ policies: { ...mass, evaluator, format: german }, displayUnit: 'kilogram', defaultQuantity: { value: '1', unit: 'kilogram' } })
  for (const [typed, expected] of [['2', '2000'], ['1,5+0,5', '2000'], ['3 lb', '3 lb'], ['x', 'x'], ['', '']]) {
    unwrap(field.syncControlledValues({ displayUnit: 'kilogram' }))
    field.type(typed)
    unwrap(field.syncControlledValues({ displayUnit: 'gram' }))
    assert.equal(field.text(), expected, typed)
    // It is still a draft, so the owner has heard of nothing.
    assert.equal(field.getSnapshot().state.quantity.value, '1')
    assert.equal(field.readDraft() === null, false, typed)
    field.handleEvent('cancel')
    assert.equal(field.shown(), '1000 gram')
  }
})

test('other rules keep the amount and a draft', () => {
  const field = control({ policies: { ...mass, format: german }, defaultQuantity: { value: '1.5', unit: 'kilogram' }, defaultDisplayUnit: 'pound' })
  field.type('1.234,5 oz')
  unwrap(field.configure({ policies: { ...mass, format: english } }))
  assert.equal(field.text(), '1234.5 oz')
  field.handleEvent('cancel')
  // Another canonical unit counts the same amount.
  unwrap(field.configure({ policies: { registry, canonicalUnit: 'gram' } }))
  assert.deepEqual([field.getSnapshot().state.quantity, field.shown()], [{ value: '1500', unit: 'gram' }, '3.306933932773 pound'])
  field.type('2')
  unwrap(field.configure({ policies: { registry, canonicalUnit: 'gram' }, readOnly: true }))
  assert.equal(field.shown(), '3.306933932773 pound')
  // A unit that the new rules do not know gives way to their own.
  const small = createUnitRegistry([{ id: 'gram', symbol: 'g', dimension: { mass: 1 }, scale: '1' }, { id: 'stone', symbol: 'st', dimension: { mass: 1 }, scale: '6350.29318' }])
  unwrap(field.configure({ policies: { registry: small, canonicalUnit: 'gram' } }))
  assert.equal(field.shown(), '1500 gram')
  const before = field.getSnapshot()
  assert.equal(field.configure({ policies: { registry, canonicalUnit: 'second' } }).error.code, 'incompatible-unit-dimensions')
  assert.equal(field.getSnapshot(), before)
})

test('the unit that the rules named follows them, and one that somebody chose stays', () => {
  const rules = (unitSystem) => ({ policies: { registry, canonicalUnit: 'metre', unitSystem } })
  const metric = rules(createMetricUnitSystem(registry)), customary = rules(createUSCustomaryUnitSystem(registry)), heard = []
  const field = control({ ...metric, defaultQuantity: { value: '0.3048', unit: 'metre' }, onDisplayUnitChange: (unit) => heard.push(unit) })
  assert.equal(field.shown(), '0.3048 metre')
  unwrap(field.configure(customary))
  assert.deepEqual([field.shown(), heard], ['1 foot', []])
  field.type('2')
  unwrap(field.configure(metric))
  assert.deepEqual([field.shown(), field.readDraft().value], ['0.6096 metre', { value: '0.6096', unit: 'metre' }])
  field.handleEvent('cancel')
  field.handleEvent({ type: 'set-display-unit', unit: 'centimetre' })
  unwrap(field.configure(customary))
  assert.deepEqual([field.shown(), heard], ['30.48 centimetre', ['centimetre']])
})

test('the unit can be changed where the amount cannot, and a disabled field changes neither', () => {
  const field = control({ policies: mass, defaultQuantity: { value: '1', unit: 'kilogram' }, readOnly: true })
  assert.equal(field.type('5').error.code, 'interaction-read-only')
  assert.equal(field.handleEvent({ type: 'step', delta: '1' }).error.code, 'interaction-read-only')
  assert.equal(field.handleEvent({ type: 'set-display-unit', unit: 'gram' }).ok, true)
  assert.equal(field.shown(), '1000 gram')
  unwrap(field.configure({ policies: mass, disabled: true }))
  assert.equal(field.handleEvent({ type: 'set-display-unit', unit: 'kilogram' }).error.code, 'interaction-disabled')
})

test('an owner of the text hears of each text that takes the place of its own', () => {
  const heard = [], field = control({
    policies: mass, quantity: { value: '1', unit: 'kilogram' }, displayUnit: 'kilogram', inputState: editing('1'),
    onInputStateChange: ({ snapshot: { text } }) => heard.push(text),
  })
  unwrap(field.syncControlledValues({ quantity: { value: '1', unit: 'kilogram' }, displayUnit: 'gram', inputState: editing('1') }))
  assert.deepEqual([heard.splice(0), field.shown()], [['1000'], '1000 gram'])
  // A text that comes with the unit is about that unit.
  unwrap(field.syncControlledValues({ quantity: { value: '1', unit: 'kilogram' }, displayUnit: 'kilogram', inputState: editing('7') }))
  assert.deepEqual([heard, field.shown()], [[], '7 kilogram'])
})

test('the draft can be read without committing it', () => {
  const field = control({ policies: { ...mass, max: '1', evaluator }, defaultDisplayUnit: 'gram' })
  assert.deepEqual([field.readDraft(), field.getValueText()], [null, ''])
  field.type('2000+500')
  assert.deepEqual([unwrap(field.readDraft()), field.getValueText()], [{ value: '2.5', unit: 'kilogram' }, ''])
  field.type('1 lb')
  assert.deepEqual(unwrap(field.readDraft()), { value: '0.45359237', unit: 'kilogram' })
  field.type(' ')
  assert.equal(unwrap(field.readDraft()), null)
  field.type('5 s')
  assert.equal(field.readDraft().error.code, 'incompatible-unit-dimensions')
})

function shown({ displayUnit, inputState: { snapshot: { text } } }) {
  return `${text} ${displayUnit}`
}

function create(options) {
  return createQuantityFieldController(options, {
    toEvent: () => null,
    toEffect: (command) => command,
    unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: 'The key means nothing here.' }),
  })
}

function control(options) {
  const controller = unwrap(create(options)), text = () => controller.getSnapshot().state.inputState.snapshot.text
  return {
    ...controller,
    text,
    shown: () => shown(controller.getSnapshot().state),
    type: (typed) => controller.handleEvent({ type: 'text', event: replace(text(), typed) }),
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

function type(state, text, policies) {
  return unwrap(applyQuantityFieldEvent(state, { type: 'text', event: replace(state.inputState.snapshot.text, text) }, policies)).state
}

function compose(state, text) {
  const { length } = state.inputState.snapshot.text, end = length + text.length
  return unwrap(applyQuantityFieldEvent(state, { type: 'text', event: {
    type: 'composition-start', startCodeUnitOffset: length, endCodeUnitOffset: length, text,
    selection: { anchorCodeUnitOffset: end, focusCodeUnitOffset: end },
  } }, mass)).state
}
