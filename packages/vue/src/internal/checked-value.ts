/** What Vue parts call the state of something that is checked, and what the DOM calls it. */
export type CheckboxValue = boolean | 'indeterminate'
type DOMCheckedValue = boolean | 'mixed'

export function toDOMChecked(value: CheckboxValue): DOMCheckedValue { return value === 'indeterminate' ? 'mixed' : value }
export function fromDOMChecked(value: DOMCheckedValue): CheckboxValue { return value === 'mixed' ? 'indeterminate' : value }
