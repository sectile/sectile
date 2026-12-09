export type InteractionStyleState = {
  readonly disabled?: boolean;
  readonly readonly?: boolean;
  readonly pending?: boolean;
  readonly selected?: boolean;
};

export function interactionStyleAttributes({ disabled, readonly, pending, selected }: InteractionStyleState = {}) {
  return disabled || readonly || pending || selected ? { "data-ui-feedback": "suppressed" } as const : {};
}

// Raw Sectile parts and adopted native elements can enter without a style recipe.
// Normalize their state in the CSS build, where the actual DOM attributes are visible.
export const interactionStateSelectors = {
  ":--ui-feedback-suppressed": `:where(
    [data-ui-feedback="suppressed"], :disabled, [aria-disabled="true"], [data-disabled],
    [readonly], [aria-readonly="true"], [data-readonly], [data-readonly] *, [data-ui-readonly],
    [data-ui-input-state="disabled"], [data-ui-input-state="readonly"], [data-loading],
    [data-ui-selected="true"], [aria-selected="true"], [aria-checked="true"], [aria-checked="mixed"],
    [aria-pressed="true"], [aria-pressed="mixed"], [aria-current]:not([aria-current="false"]),
    [data-selected], [data-state="selected"], [data-state="checked"], [data-in-range],
    [data-ui-reorder-selected], [data-scope="carousel"][data-part="indicator"][data-state="active"],
    [data-part="row"]:has(> [data-part="cell"] input:checked[data-part$="selection-control"]),
    :is([data-scope="menu"], [data-scope="menubar"], [data-scope="navigation-menu"])[aria-expanded="true"]
  )`,
} as const;
