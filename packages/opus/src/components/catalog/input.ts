import { withClearableModel, type ClearableComponent } from "../clear/with-clearable";
import { sequenceBoundary, withPolicyProps, type ClearablePolicyComponent } from "../policy-props";
import { CascadeListComposition } from "./cascade-composition";
import { ComboboxComposition } from "./combobox-composition";
import QuantityFieldComposition from "./QuantityFieldComposition.vue";
import { CheckboxGroupComposition, ListboxComposition, ToggleGroupComposition } from "./selection-composition";
import { CheckboxTreeComposition } from "./tree-choice-composition";

const panel = { placement: "panel" } as const;
const cascadeListPolicyProps = { eligible: true, selectable: true } as const;
export const UICascadeList: ClearablePolicyComponent<typeof CascadeListComposition, typeof cascadeListPolicyProps> =
  withClearableModel(withPolicyProps(CascadeListComposition, cascadeListPolicyProps), null);
const comboboxPolicyProps = { matches: true, eligible: true, boundary: sequenceBoundary } as const;
export const UICombobox: ClearablePolicyComponent<typeof ComboboxComposition, typeof comboboxPolicyProps> =
  withClearableModel(withPolicyProps(ComboboxComposition, comboboxPolicyProps), null, { clearInput: true });
export { UIEditable } from "./editable";
export const UIListbox: ClearableComponent<typeof ListboxComposition> = withClearableModel(ListboxComposition,
  attrs => (attrs.selectionMode ?? attrs["selection-mode"]) === "multiple" ? [] : "", panel);
export const UICheckboxGroup: ClearableComponent<typeof CheckboxGroupComposition> = withClearableModel(CheckboxGroupComposition, []);
export const UICheckboxTree: ClearableComponent<typeof CheckboxTreeComposition> = withClearableModel(CheckboxTreeComposition, [], {
  ...panel, expose: ["element", "focus"],
});
export const UIToggleGroup: ClearableComponent<typeof ToggleGroupComposition> = withClearableModel(ToggleGroupComposition, []);
export const UIQuantityField: ClearableComponent<typeof QuantityFieldComposition> = withClearableModel(QuantityFieldComposition, null, {
  label: "수량 지우기",
});

export { UIColorPicker } from "./UIColorPicker";
export {
  ColorPickerNativeInput as UIColorPickerNativeInput,
  ColorPickerTextInput as UIColorPickerTextInput,
  ColorPickerCoordinateInput as UIColorPickerCoordinateInput,
  ColorPickerAlphaSlider as UIColorPickerAlphaSlider,
  ColorPickerSwatch as UIColorPickerSwatch,
  ColorPickerValueText as UIColorPickerValueText,
  ColorPickerFormatTrigger as UIColorPickerFormatTrigger,
} from "@sectile/vue/color-picker";
export { default as UINumberField } from "../text-input/UINumberField.vue";
export { UIRating } from "../selection/rating";
export { UISlider } from "./slider";
export { UISpinButton } from "./spin-button";
export { UIStepper } from "./tabbed-composition";
export { default as UITreeSelect } from "./UITreeSelect.vue";
export { UITreeView } from "./tree-choice-composition";
export { UIMultiThumbSlider } from "./multi-thumb-slider";
export { UIPinInput } from "./pin-input";
