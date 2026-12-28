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
    :is([data-scope="menu"], [data-scope="menubar"], [data-scope="navigation-menu"])[aria-expanded="true"]
  )`,
  // A styled control or part that is disabled. A loading button is aria-disabled but still shows progress.
  ':--opus-disabled-control': `:is(
    :where([data-opus-style-role], [data-scope][data-part], [data-opus-input-state], .opus-field-control,
      .opus-input__control, .opus-anchor, .opus-choice
    ):is(:disabled, [aria-disabled="true"]:not([data-loading]), [data-disabled], [data-opus-input-state="disabled"]),
    :is(.opus-field-control, .opus-number-control, .opus-quantity-control):has(
      > :is(input, textarea):disabled, > [data-part="trigger"]:disabled
    )
  )`,
  // An input that a group in the frame of a field holds, such as one end of a range or the text after the tags.
  ':--opus-grouped-input': `:is(label, [role="group"], .opus-temporal-period-input, .opus-tags-input__body)
    > :is(.opus-temporal-input, :where(.opus-tags-input__body > input))`,
} as const
