import { withControlModel } from "../clear/clearable.composition";
import { CheckboxTreeComposition } from "./tree-choice.composition";

export const UICheckboxTree: typeof CheckboxTreeComposition = withControlModel(CheckboxTreeComposition, [], {
  expose: ["element", "focus"],
});
