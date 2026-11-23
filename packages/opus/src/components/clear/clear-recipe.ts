import { defineRecipe } from "../define-recipe";

export const clearRecipe = defineRecipe({
  slots: { frame: {}, button: {} },
  variants: {
    placement: {
      input: { frame: { class: "ui-clearable-control" } },
      trigger: { frame: { class: "ui-clearable-control ui-clearable-control--trigger" } },
      inset: { frame: { class: "ui-clearable-control ui-clearable-control--temporal" } },
      panel: { frame: { class: "ui-clearable-panel" } },
      inline: { frame: { class: "ui-clearable-inline" } },
    },
    button: { icon: { button: { class: "ui-clear-button" } } },
  },
});
