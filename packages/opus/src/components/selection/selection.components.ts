import { withControlModel } from '../clear/clearable.composition'
import { CheckboxGroupComposition, ListboxComposition, ToggleGroupComposition } from './selection.composition'

// The listbox and toggle group roots own their value, default and reset.
export const UIListbox: typeof ListboxComposition = ListboxComposition
// The checkbox group still submits through the Opus constraint, which shadows the root's own reset.
export const UICheckboxGroup: typeof CheckboxGroupComposition = withControlModel(CheckboxGroupComposition, [])
export const UIToggleGroup: typeof ToggleGroupComposition = ToggleGroupComposition
