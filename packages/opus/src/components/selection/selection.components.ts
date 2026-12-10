import { withControlModel } from "../clear/clearable.composition";
import { CheckboxGroupComposition, ListboxComposition, ToggleGroupComposition } from "./selection.composition";

export const UIListbox: typeof ListboxComposition = withControlModel(ListboxComposition,
  attrs => (attrs.selectionMode ?? attrs["selection-mode"]) === "multiple" ? [] : "");
export const UICheckboxGroup: typeof CheckboxGroupComposition = withControlModel(CheckboxGroupComposition, []);
export const UIToggleGroup: typeof ToggleGroupComposition = withControlModel(ToggleGroupComposition, []);
