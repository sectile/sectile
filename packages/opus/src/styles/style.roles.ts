const surfaceProperties = ["background", "color", "border", "border-radius", "box-shadow", "opacity"] as const;
const controlProperties = [...surfaceProperties, "outline", "outline-offset", "padding", "font", "font-size",
  "font-family", "font-weight", "line-height", "height", "min-height", "min-block-size", "transition", "cursor"] as const;

export const styleRoles = {
  button: {
    root: { class: "ui-button", manages: controlProperties },
    content: { class: "ui-button__content", manages: ["opacity", "transform", "align-items", "gap"] },
    icon: { class: "ui-button__icon", manages: ["color", "width", "height", "inline-size", "block-size"] },
    spinner: { class: "ui-button__spinner", manages: ["inset", "position", "pointer-events"] },
  },
  field: {
    root: { class: "ui-field-control", manages: controlProperties },
    editor: { class: "ui-temporal-input", manages: controlProperties },
  },
  "selection-panel": {
    root: { class: "ui-select-content", manages: [...surfaceProperties, "padding", "max-width", "max-height"] },
    viewport: { class: "ui-select-content__viewport ui-scrollbar", manages: ["overflow", "max-block-size", "gap"] },
  },
  "choice-row": {
    root: { class: "ui-select-item", manages: controlProperties },
    leading: { class: "ui-select-item__leading", manages: ["color", "inline-size"] },
    copy: { class: "ui-select-item__copy", manages: ["display", "gap"] },
    label: { class: "ui-select-item__label", manages: ["font", "color"] },
    description: { class: "ui-select-item__description", manages: ["color", "font-size"] },
    indicator: { class: "ui-select-item__indicator", manages: ["color", "opacity", "visibility"] },
  },
  "overlay-surface": {
    root: { class: "", manages: surfaceProperties },
  },
} as const;

export type StyleRole = keyof typeof styleRoles;
export type ButtonLayout = "navigation" | "inline" | "neutral-icon" | "field-action" | "sidebar-toggle" | "status-bar" | "surface";
export type StyleRoleSlot<Role extends StyleRole> = keyof typeof styleRoles[Role] & string;
export type StyleRoleTarget = { [Role in StyleRole]: { readonly role: Role; readonly slot: StyleRoleSlot<Role> } }[StyleRole];

export const fieldLayoutClasses = {
  input: "ui-input",
  inset: "ui-inset-frame ui-input ui-input--with-slots",
  popup: "ui-popup-trigger",
  tags: "ui-tags-input ui-inset-frame",
  temporal: "ui-inset-frame ui-temporal-field",
} as const;

export const styleColorPairs = {
  button: {
    solid: [["color-on-accent", "color-accent"], ["color-on-accent", "color-accent-hover"], ["color-on-accent", "color-accent-active"]],
    outline: [["color-text", "color-surface"], ["color-text", "color-surface-hover"], ["color-text", "color-surface-active"]],
    soft: [["color-accent", "color-accent-soft"], ["color-accent", "color-selected-hover"], ["color-accent", "color-selected-active"]],
  },
  field: {
    text: [["color-text", "color-surface"], ["color-placeholder", "color-surface"]],
    focus: [["color-focus", "color-surface"]],
  },
  "choice-row": {
    text: [["color-text", "color-surface"], ["color-text", "color-surface-hover"], ["color-accent", "color-selected"]],
  },
  "overlay-surface": {
    text: [["color-text", "color-surface"], ["color-text-muted", "color-surface"]],
  },
} as const;

export function roleAttributes<Role extends StyleRole>(role: Role, slot: StyleRoleSlot<Role>) {
  const entry = styleRoles[role][slot] as { class: string };
  return {
    "data-ui-style-role": role,
    "data-ui-style-slot": slot,
    ...(entry.class ? { class: entry.class } : {}),
  };
}
