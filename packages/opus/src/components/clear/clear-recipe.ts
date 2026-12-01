import { defineRecipe } from "../recipe-variants";

export const clearRecipe = defineRecipe({
  slots: { frame: {}, button: {} },
  variants: {
    placement: {
      input: { frame: { class: "ui-clearable-control" } },
      trigger: { frame: { class: "ui-clearable-control ui-clearable-control--trigger" } },
      inset: { frame: { class: "ui-clearable-control ui-clearable-control--temporal" } },
    },
    button: { icon: { button: { class: "ui-clear-button" } } },
  },
});
