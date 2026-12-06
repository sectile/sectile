import type { PropType } from "vue";
import { attributeVariants, defineRecipe } from "./recipe-variants";
import { fieldLayoutClasses, roleAttributes } from "../style/style-roles";

const sizes = ["sm", "md", "lg"] as const;
export type ControlSize = (typeof sizes)[number];
export type WithControlSize<Control> = Control extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, "$props"> & { $props: Omit<Props, "size"> & { size?: ControlSize } }
    : Control
  : Control;
export const controlSizeProp = String as PropType<ControlSize>;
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
    layout: attributeVariants("root", ["data-ui-button-layout"], ["navigation", "inline", "neutral-icon", "sidebar-toggle", "status-bar", "surface"]),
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
      input: { root: { class: fieldLayoutClasses.input } },
      inset: { root: { class: fieldLayoutClasses.inset } },
      popup: { root: { class: fieldLayoutClasses.popup } },
      tags: { root: { class: fieldLayoutClasses.tags } },
      temporal: { root: { class: fieldLayoutClasses.temporal } },
    },
  },
  defaults: { size: "md", appearance: "outline" },
});

export const choiceRecipe = defineRecipe({
  slots: { root: { class: "ui-choice" }, mark: { class: "ui-choice__mark" } },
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
