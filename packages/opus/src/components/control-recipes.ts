import { attributeVariants, defineRecipe } from "./define-recipe";
import { roleAttributes } from "../style/style-roles";

const sizes = ["sm", "md", "lg"] as const;
const controlSize = attributeVariants("root", ["data-ui-control-size"], sizes);
const fieldSize = attributeVariants("root", ["data-ui-control-size", "data-size"], sizes);

export const controlRecipe = defineRecipe({
  slots: { root: {} }, variants: { size: controlSize }, defaults: { size: "md" },
});

export const inputStateRecipe = defineRecipe({
  slots: { root: {} },
  variants: { interaction: attributeVariants("root", ["data-ui-input-state"], ["disabled", "readonly"]) },
});

export const buttonRecipe = defineRecipe({
  slots: {
    root: roleAttributes("button", "root"),
    content: roleAttributes("button", "content"),
    icon: roleAttributes("button", "icon"),
    spinner: roleAttributes("button", "spinner"),
  },
  variants: {
    size: fieldSize,
    appearance: attributeVariants("root", ["data-variant"], ["solid", "soft", "outline", "ghost"]),
    shape: attributeVariants("root", ["data-ui-control-shape"], ["square"]),
    layout: attributeVariants("root", ["data-ui-button-layout"], ["navigation", "inline", "neutral-icon", "sidebar-toggle", "surface"]),
    width: { block: { root: { "data-block": "true" } } },
    activity: { loading: { root: { "data-loading": "true" } } },
    interaction: { disabled: { root: { "data-disabled": "true" } } },
  },
  defaults: { size: "md", appearance: "solid" },
});

export const fieldRecipe = defineRecipe({
  slots: { root: roleAttributes("field", "root") },
  variants: {
    size: fieldSize,
    appearance: attributeVariants("root", ["data-variant"], ["outline", "soft"]),
    clear: { enabled: { root: { "data-clearable": "true" } } },
    layout: {
      input: { root: { class: "ui-input" } },
      inset: { root: { class: "ui-inset-frame ui-input ui-input--with-slots" } },
      popup: { root: { class: "ui-popup-trigger" } },
      tags: { root: { class: "ui-tags-input ui-inset-frame" } },
      temporal: { root: { class: "ui-temporal-input" } },
    },
  },
  defaults: { size: "md", appearance: "outline" },
});

export const choiceRecipe = defineRecipe({
  slots: { root: { class: "ui-choice" } },
  variants: {
    size: controlSize,
    appearance: attributeVariants("root", ["data-variant"], ["plain", "outline", "card"]),
    control: {
      checkbox: { root: { class: "ui-checkbox" } },
      switch: { root: { class: "ui-switch" } },
    },
  },
  defaults: { size: "md" },
});
