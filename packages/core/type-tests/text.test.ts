import {
  applyTextEvent, createTextController, createTextEditingState, findTextQuery,
  type TextController, type TextEvent, type TextSelectionInput, type TextQuery, type TextValueChangeDetails,
} from '@sectile/core/text'

const selection: TextSelectionInput = { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 0 }
const event: TextEvent = { type: 'select', selection }
const result = applyTextEvent(createTextEditingState('a'), event)
if (result.ok) {
  const text: string = result.value.state.snapshot.text
  const direction: 'none' | 'forward' | 'backward' = result.value.state.snapshot.selection.direction
  void [text, direction]
}
// @ts-expect-error Selection events require an explicit anchor/focus request.
const incomplete: TextEvent = { type: 'select' }
void incomplete
const query = findTextQuery(createTextEditingState('@Ada'), { trigger: '@', maxQueryCodeUnits: 32 })
if (query.ok) { const matched: TextQuery | null = query.value; void matched }
// @ts-expect-error Query inspection requires an explicit UTF-16 ceiling.
findTextQuery(createTextEditingState('@Ada'), { trigger: '@' })
const created = createTextController<string>({
  defaultValue: createTextEditingState('a'), readOnly: true,
  onValueChange: ({ value, previousValue }: TextValueChangeDetails) => { const texts: string[] = [value.snapshot.text, previousValue.snapshot.text]; void texts },
}, {
  toEvent: (input) => input === 'end' ? { type: 'select', selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 } } : null,
  toEffect: (command) => command,
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-input', message: `${name} has no use for ${input}.` }),
})
if (created.ok) {
  const controller: TextController<string> = created.value
  controller.syncControlledValues({ value: createTextEditingState('b') })
  controller.configure({ disabled: true }, { value: createTextEditingState('b') })
  // @ts-expect-error A text has a selection and may be composed: its owner gives the whole state.
  controller.syncControlledValues({ value: 'b' })
}
