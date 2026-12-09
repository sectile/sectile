import type { CSSProperties } from "vue";
import { defineRecipe, type ExactVariantSlots } from "../components/shared/recipe-variants";
import { interactionStyleAttributes } from "./interaction-state";
import type { StyleToken } from "./style-metadata";
import { fieldLayoutClasses, roleAttributes, type ButtonLayout, type StyleRole, type StyleRoleTarget } from "./style-roles";

type SlotTarget = (StyleRoleTarget & { readonly local?: never })
  | { readonly local: true; readonly role?: never; readonly slot?: never };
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
  layout?: "popup" | "input" | "inset" | "temporal";
  buttonLayout?: ButtonLayout;
  width?: "fit" | "trigger" | "block";
  shape?: "square";
  presentation?: "panel" | "floating";
};
type RoleSettings = {
  button: Pick<Settings, "size" | "appearance" | "buttonLayout" | "shape"> & { width?: "fit" | "block" };
  field: Pick<Settings, "size" | "layout"> & { appearance?: "outline" | "soft" };
  "selection-panel": { width?: "fit" | "trigger" };
  "choice-row": never;
  "overlay-surface": Pick<Settings, "presentation">;
};
type SlotSettings<Target extends SlotTarget> = Target extends { local: true } ? { readonly css?: LocalStyle }
  : Target extends { role: infer Role extends StyleRole; slot: "root" } ? RoleSettings[Role]
  : never;
type StyleAxes<Slots extends Targets> = Record<string, Record<string, Partial<{
  [Slot in keyof Slots]: SlotSettings<Slots[Slot]>;
}>>>;
type AxisValues<Variants> = { [Axis in keyof Variants]?: keyof Variants[Axis] & string };
type ExactInputs<Value, Allowed> = Value & Record<Exclude<keyof Value, keyof Allowed>, never>;
type ExactLocalCss<Target, Value> = Target extends { local: true }
  ? Value extends { css: infer Css } ? { css: ExactInputs<Css, LocalStyle> } : unknown
  : unknown;
type ExactVariantSettings<Slots extends Targets, Variants> = {
  [Axis in keyof Variants]: {
    [Value in keyof Variants[Axis]]: {
      [Slot in keyof Variants[Axis][Value] & keyof Slots]:
        ExactInputs<Variants[Axis][Value][Slot], SlotSettings<Slots[Slot]>>
        & ExactLocalCss<Slots[Slot], Variants[Axis][Value][Slot]>;
    };
  };
};

export interface StyleState {
  readonly pending?: boolean;
  readonly disabled?: boolean;
  readonly readonly?: boolean;
  readonly invalid?: boolean;
  readonly selected?: boolean;
  readonly highlighted?: boolean;
  readonly open?: boolean;
}
const statesByRole = {
  button: ["disabled", "readonly", "pending", "selected"],
  field: ["disabled", "readonly", "invalid", "open"],
  "selection-panel": [],
  "choice-row": ["disabled", "readonly", "selected", "highlighted"],
  "overlay-surface": [],
} as const satisfies Record<StyleRole, readonly (keyof StyleState)[]>;

type SlotState<Target> = Target extends { role: infer Role extends StyleRole; slot: "root" }
  ? (typeof statesByRole)[Role][number] extends never ? never : Pick<StyleState, (typeof statesByRole)[Role][number]>
  : never;
type StyleStates<Slots> = { [Slot in keyof Slots]?: SlotState<Slots[Slot]> };
type ExactStyleStates<Slots, State> = {
  [Slot in keyof State & keyof Slots]: ExactInputs<State[Slot], SlotState<Slots[Slot]>>;
};
export type StyleBinding = { class?: string; style?: CSSProperties } & Partial<Record<`data-${string}`, string>>;

function settingsFor(role: StyleRole, settings: Settings) {
  const { size, appearance, layout, width, shape, presentation, buttonLayout } = settings;
  return {
    "data-ui-field-layout": role === "field" ? layout : undefined,
    "data-ui-control-size": size,
    "data-size": size,
    "data-variant": appearance,
    "data-width": width,
    "data-block": role === "button" && width ? String(width === "block") : undefined,
    "data-ui-control-shape": shape,
    "data-ui-surface-presentation": presentation,
    "data-ui-button-layout": buttonLayout,
  };
}

const stateAttributes = {
  pending: "data-loading", disabled: "data-disabled", readonly: "data-readonly", invalid: "data-invalid",
  selected: "data-ui-selected", highlighted: "data-highlighted", open: "data-ui-open",
} as const;

export function defineStyleRecipe<
  const Slots extends Targets,
  const Variants extends StyleAxes<NoInfer<Slots>> = {},
  const Defaults extends AxisValues<NoInfer<Variants>> = AxisValues<NoInfer<Variants>>,
>(recipe: {
  readonly slots: Slots;
  readonly variants?: Variants & ExactVariantSlots<NoInfer<Variants>, keyof Slots> & ExactVariantSettings<Slots, NoInfer<Variants>>;
  readonly defaults?: ExactInputs<Defaults, AxisValues<NoInfer<Variants>>>;
}) {
  const initial: Record<string, StyleBinding> = {};
  const definition = recipe.slots as Targets;
  for (const [name, slot] of Object.entries(definition)) {
    if (slot.local) initial[name] = { "data-ui-style-local": name };
    else {
      const marked = roleAttributes(slot.role, slot.slot as never);
      const defaults = slot.slot === "root" ? settingsFor(slot.role, {
        size: slot.role === "button" || slot.role === "field" ? "md" : undefined,
        appearance: slot.role === "button" ? "solid" : slot.role === "field" ? "outline" : undefined,
        layout: slot.role === "field" ? "popup" : undefined,
        presentation: slot.role === "overlay-surface" ? "floating" : undefined,
      }) : {};
      initial[name] = { ...defaults, ...marked };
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
        if (slot.local && settings.css) localForSlots[name] = settings.css;
        if (!slot.local && slot.slot === "root") {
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
    state?: ExactInputs<State, StyleStates<Slots>> & ExactStyleStates<Slots, NoInfer<State>>,
  ): { readonly [Slot in keyof Slots]: StyleBinding } {
    const choices = { ...recipe.defaults, ...selection } as Record<string, string | undefined>;
    const result: Record<string, StyleBinding> = resolve(choices);
    for (const [name, slot] of Object.entries(result)) {
      const layout = slot["data-ui-field-layout"] as Settings["layout"];
      if (layout) result[name] = { ...slot, class: `${slot.class} ${fieldLayoutClasses[layout]}` };
    }
    for (const [axis, value] of Object.entries(choices)) {
      if (value === undefined) continue;
      for (const [name, css] of Object.entries(local[axis]?.[value] ?? {})) {
        const slot = result[name];
        if (slot) result[name] = { ...slot, style: { ...slot.style, ...css } };
      }
    }
    for (const [name, flags] of Object.entries((state ?? {}) as Record<string, StyleState>)) {
      const target = definition[name];
      if (!target || target.local || target.slot !== "root" || !flags) continue;
      const active = statesByRole[target.role].filter(key => flags[key]);
      const attrs = Object.fromEntries(active.map(key => [stateAttributes[key], "true"]));
      const feedback = interactionStyleAttributes(Object.fromEntries(active.map(key => [key, true])));
      result[name] = { ...result[name], ...attrs, ...feedback };
    }
    return result as { readonly [Slot in keyof Slots]: StyleBinding };
  };
}
