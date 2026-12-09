import { withControlModel } from "../clear/with-clearable";
import { CheckboxTreeComposition } from "./tree-choice-composition";

export const UICheckboxTree: typeof CheckboxTreeComposition = withControlModel(CheckboxTreeComposition, [], {
  expose: ["element", "focus"],
});
