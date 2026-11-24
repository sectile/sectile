import type { CSSProperties } from "vue";
import { defineRecipe, type ExactVariantSlots } from "../components/define-recipe";
import type { StyleToken } from "./style-metadata";
import { roleAttributes, type ButtonLayout, type StyleRole, type StyleRoleTarget } from "./style-roles";

type SlotTarget = StyleRoleTarget | { readonly local: true };
type Targets = Record<string, SlotTarget>;
type LocalStyle = Readonly<{
  color?: StyleToken<"color">;
  backgroundColor?: StyleToken<"color">;
  borderColor?: StyleToken<"color">;
  gap?: StyleToken<"length">;
  padding?: StyleToken<"length">;
  borderRadius?: StyleToken<"length">;
  fontSize?: StyleToken<"length">;
  fontFamily?: StyleToken<"font">;
  boxShadow?: StyleToken<"shadow">;
}>;
type Settings = {
  size?: "sm" | "md" | "lg";
  appearance?: "solid" | "soft" | "outline" | "ghost";
  layout?: "popup" | "input" | "inset";
  buttonLayout?: ButtonLayout;
  width?: "fit" | "trigger" | "block";
  shape?: "square";
  presentation?: "panel" | "floating";
};
type StyleAxes<Slots extends Targets> = Record<string, Record<string, Partial<{
  [Slot in keyof Slots]: Slots[Slot] extends { local: true } ? { readonly css?: LocalStyle } : Settings;
}>>>;
type AxisValues<Variants> = { [Axis in keyof Variants]?: keyof Variants[Axis] & string };
type ExactInputs<Value, Allowed> = Value & Record<Exclude<keyof Value, keyof Allowed>, never>;

export interface StyleState {
  readonly pending?: boolean;
  readonly disabled?: boolean;
  readonly readonly?: boolean;
  readonly invalid?: boolean;
  readonly selected?: boolean;
  readonly highlighted?: boolean;
  readonly open?: boolean;
}
type StyleStates<Slots> = Partial<Record<keyof Slots, StyleState>>;
export type StyleBinding = { class?: string; style?: CSSProperties } & Partial<Record<`data-${string}`, string>>;

function settingsFor(role: StyleRole, settings: Settings) {
  const { size, appearance, layout, width, shape, presentation, buttonLayout } = settings;
  const fieldClass = layout === "input" ? "ui-input" : layout === "inset" ? "ui-input ui-inset-frame" : layout === "popup" ? "ui-popup-trigger" : undefined;
  return {
    ...(role === "field" ? { class: fieldClass } : {}),
    "data-ui-control-size": size,
    "data-size": size,
    "data-variant": appearance,
    "data-width": width,
    "data-block": width === "block" ? "true" : undefined,
    "data-ui-control-shape": shape,
    "data-ui-surface-presentation": presentation,
    "data-ui-button-layout": buttonLayout,
  };
}

const stateAttributes = {
  pending: "data-loading", disabled: "data-disabled", readonly: "data-readonly", invalid: "data-invalid",
  selected: "data-ui-selected", highlighted: "data-highlighted", open: "data-ui-open",
} as const;

export function defineStyleRecipe<const Slots extends Targets, const Variants extends StyleAxes<NoInfer<Slots>> = {}>(recipe: {
  readonly slots: Slots;
  readonly variants?: Variants & ExactVariantSlots<NoInfer<Variants>, keyof Slots>;
  readonly defaults?: AxisValues<NoInfer<Variants>>;
}) {
  const initial: Record<string, StyleBinding> = {};
  const definition = recipe.slots as Targets;
  for (const [name, slot] of Object.entries(definition)) {
    if ("local" in slot) initial[name] = { "data-ui-style-local": name };
    else {
      const marked = roleAttributes(slot.role, slot.slot as never);
      const defaults = slot.slot === "root" ? settingsFor(slot.role, {
        size: slot.role === "button" || slot.role === "field" ? "md" : undefined,
        appearance: slot.role === "button" ? "solid" : slot.role === "field" ? "outline" : undefined,
        layout: slot.role === "field" ? "popup" : undefined,
        presentation: slot.role === "overlay-surface" ? "floating" : undefined,
      }) : {};
      initial[name] = { ...defaults, ...marked, class: [marked.class, "class" in defaults ? defaults.class : undefined].filter(Boolean).join(" ") };
    }
  }
  const variants: Record<string, Record<string, Record<string, StyleBinding>>> = {};
  const local: Record<string, Record<string, Record<string, LocalStyle>>> = {};
  for (const [axis, values] of Object.entries(recipe.variants ?? {})) {
    variants[axis] = {};
    local[axis] = {};
    for (const [value, slots] of Object.entries(values as Record<string, Record<string, Settings & { css?: LocalStyle }>>)) {
      const valuesForSlots: Record<string, StyleBinding> = {};
      const localForSlots: Record<string, LocalStyle> = {};
      for (const [name, settings] of Object.entries(slots)) {
        const slot = definition[name];
        if (!slot) continue;
        if ("local" in slot && settings.css) localForSlots[name] = settings.css;
        if ("role" in slot) {
          valuesForSlots[name] = Object.fromEntries(Object.entries(settingsFor(slot.role, settings)).filter(([, value]) => value !== undefined));
        }
      }
      variants[axis][value] = valuesForSlots;
      local[axis][value] = localForSlots;
    }
  }
  const resolve = defineRecipe({ slots: initial, variants });
  return function bind<const Values extends AxisValues<Variants>, const State extends StyleStates<Slots>>(
    selection?: ExactInputs<Values, AxisValues<Variants>>,
    state?: ExactInputs<State, StyleStates<Slots>>,
  ): { readonly [Slot in keyof Slots]: StyleBinding } {
    const choices = { ...recipe.defaults, ...selection } as Record<string, string | undefined>;
    const result: Record<string, StyleBinding> = resolve(choices);
    for (const [axis, value] of Object.entries(choices)) {
      if (value === undefined) continue;
      for (const [name, css] of Object.entries(local[axis]?.[value] ?? {})) {
        const slot = result[name];
        if (slot) result[name] = { ...slot, style: { ...slot.style, ...css } };
      }
    }
    for (const [name, flags] of Object.entries((state ?? {}) as Record<string, StyleState>)) {
      const slot = result[name];
      if (!slot) continue;
      const attrs = Object.fromEntries(Object.entries(stateAttributes)
        .filter(([key]) => flags[key as keyof StyleState]).map(([, attribute]) => [attribute, "true"]));
      result[name] = { ...slot, ...attrs };
    }
    return result as { readonly [Slot in keyof Slots]: StyleBinding };
  };
}
