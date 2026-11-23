import { ComboboxEditor } from "@sectile/vue/combobox";
import { withClearableControl, withClearableModel, type ClearableComponent } from "../clear/with-clearable";
import { CascadeListComposition } from "./cascade-composition";
import { ComboboxComposition } from "./combobox-composition";
import QuantityFieldComposition from "./QuantityFieldComposition.vue";
import { CheckboxGroupComposition, ListboxComposition, ToggleGroupComposition } from "./selection-composition";
import { CheckboxTreeComposition } from "./tree-choice-composition";

const panel = { placement: "panel" } as const;
export const UICascadeList: ClearableComponent<typeof CascadeListComposition> = withClearableModel(CascadeListComposition, null);
export const UICombobox: ClearableComponent<typeof ComboboxComposition> = withClearableModel(ComboboxComposition, null, { clearInput: true });
export { UIComboboxContent, UIComboboxInput } from "./combobox-composition";
export const UIComboboxEditor: typeof ComboboxEditor = withClearableControl(ComboboxEditor, "input");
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

export {
  CascadeListValue as UICascadeListValue,
  CascadeListColumn as UICascadeListColumn,
  CascadeListItem as UICascadeListItem,
  CascadeListItemIndicator as UICascadeListItemIndicator,
  CascadeListItemChevron as UICascadeListItemChevron,
} from "@sectile/vue/cascade-list";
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
export {
  ListboxItem as UIListboxItem,
  ListboxItemIndicator as UIListboxItemIndicator,
} from "@sectile/vue/listbox";
export {
  RatingItem as UIRatingItem,
} from "@sectile/vue/rating";
export { UIRating } from "../selection/rating";
export { UISlider } from "./slider";
export { UISpinButton } from "./spin-button";
export { UIStepper } from "./tabbed-composition";
export {
  StepperStep as UIStepperStep,
  StepperPrevious as UIStepperPrevious,
  StepperNext as UIStepperNext,
} from "@sectile/vue/stepper";
export {
  ComboboxItem as UIComboboxItem,
  ComboboxEmpty as UIComboboxEmpty,
} from "@sectile/vue/combobox";
export {
  CheckboxTreeItem as UICheckboxTreeItem,
  CheckboxTreeDisclosure as UICheckboxTreeDisclosure,
} from "@sectile/vue/checkbox-tree";
export { default as UITreeSelect } from "./UITreeSelect.vue";
export { UITreeView } from "./tree-choice-composition";
export { UICheckboxTreeGroup } from "./tree-groups";
export {
  CheckboxGroupItem as UICheckboxGroupItem,
} from "@sectile/vue/checkbox-group";
export { default as UICheckboxGroupIndicator } from "../selection/UICheckboxGroupIndicator.vue";
export { UIMultiThumbSlider } from "./multi-thumb-slider";
export { UIPinInput } from "./pin-input";
