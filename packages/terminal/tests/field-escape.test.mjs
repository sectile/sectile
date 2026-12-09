import assert from 'node:assert/strict';
import test from 'node:test';
import { createTextEditingState } from '@sectile/core/text';
import { createUnitRegistry } from '@sectile/core/units';
import { createLayerStack } from '../.verification-dist/layer-stack.js';
import { createNumberField } from '../.verification-dist/number-field.js';
import { createQuantityField } from '../.verification-dist/quantity-field.js';
import { createSpinButton } from '../.verification-dist/spin-button.js';

const registry = createUnitRegistry([{ id: 'meter', symbol: 'm', dimension: { length: 1 }, scale: '1' }]);
const fields = {
  number: () => createNumberField({ defaultValue: '5' }),
  quantity: () => createQuantityField({ policies: { registry, canonicalUnit: 'meter' }, defaultQuantity: { value: '5', unit: 'meter' } }),
  spin: () => createSpinButton({ min: '0', max: '10', step: '1', defaultValue: '5' }),
};

test('a controlled terminal number field claims Escape for a draft its owner has not restored yet', () => {
  const closed = [], proposals = [];
  const scope = createLayerStack();
  scope.open({ layer: { id: 'dialog', mode: 'modal' }, close: reason => closed.push(reason) });
  const draft = createTextEditingState('57', { anchorCodeUnitOffset: 2, focusCodeUnitOffset: 2 });
  // The owner applies proposals on a later render, not inside the callback.
  const field = createNumberField({ value: '5', inputState: draft, onInputStateChange: details => proposals.push(details.value.snapshot.text) });
  if (!field.handleKeyboardInput({ key: 'escape' })) scope.dismissTop('escape');
  assert.deepEqual(proposals, ['5']);
  assert.deepEqual(closed, [], 'the restoring cancel keeps Escape from the layer');
});

// A field inside a dialog: Escape reaches the layer only when the field yields it.
for (const [name, create] of Object.entries(fields)) {
  test(`terminal ${name} field cancels a draft on Escape and otherwise yields it to the layer`, () => {
    const closed = [];
    const scope = createLayerStack();
    scope.open({ layer: { id: 'dialog', mode: 'modal' }, close: reason => closed.push(reason) });
    const field = create();
    const escape = () => { if (!field.handleKeyboardInput({ key: 'escape' })) scope.dismissTop('escape'); };
    field.handleTextInput('7');
    assert.notEqual(field.getText(), '5');
    escape();
    assert.equal(field.getText(), '5', 'the first Escape restores the committed value');
    assert.deepEqual(closed, []);
    escape();
    assert.deepEqual(closed, ['escape'], 'without a draft Escape dismisses the layer');
    // A moved caret is not a draft.
    scope.open({ layer: { id: 'dialog', mode: 'modal' }, close: reason => closed.push(reason) });
    field.handleKeyboardInput({ key: 'left' });
    escape();
    assert.deepEqual(closed, ['escape', 'escape']);
    assert.equal(field.getText(), '5');
  });
}
