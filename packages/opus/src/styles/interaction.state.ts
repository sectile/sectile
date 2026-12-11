export type InteractionStyleState = {
  readonly disabled?: boolean
  readonly readonly?: boolean
  readonly pending?: boolean
  readonly selected?: boolean
}

export function interactionStyleAttributes({ disabled, readonly, pending, selected }: InteractionStyleState = {}) {
  return disabled || readonly || pending || selected ? { 'data-opus-feedback': 'suppressed' } as const : {}
}

// Raw Sectile parts and adopted native elements can enter without a style recipe.
// Normalize their state in the CSS build, where the actual DOM attributes are visible.
export const interactionStateSelectors = {
  ':--opus-feedback-suppressed': `:where(
    [data-opus-feedback="suppressed"], :disabled, [aria-disabled="true"], [data-disabled],
    [readonly], [aria-readonly="true"], [data-readonly], [data-readonly] *, [data-opus-readonly],
    [data-opus-input-state="disabled"], [data-opus-input-state="readonly"], [data-loading],
    [data-opus-selected="true"], [aria-selected="true"], [aria-checked="true"], [aria-checked="mixed"],
    [aria-pressed="true"], [aria-pressed="mixed"], [aria-current]:not([aria-current="false"]),
    [data-selected], [data-state="selected"], [data-state="checked"], [data-in-range],
    [data-scope="carousel"][data-part="indicator"][data-state="active"],
    [data-part="row"]:has(> [data-part="cell"] input:checked[data-part$="selection-control"]),
    :is([data-scope="menu"], [data-scope="menubar"], [data-scope="navigation-menu"])[aria-expanded="true"]
  )`,
} as const
