export interface CalendarGridAttributesOptions {
  /** Effective accessible name; omit it to keep an author-supplied name. */
  readonly label?: string
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Whether the highlighted date can receive focus; otherwise the grid is the Tab entry. */
  readonly highlightedAvailable: boolean
}
export interface CalendarCellAttributesOptions {
  readonly selected: boolean
  readonly highlighted: boolean
  /** Whether the picker is disabled or the date is unavailable. */
  readonly disabled: boolean
}
type CalendarAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes day-picker connections project on their grid, for server rendering and hydration. */
export function getCalendarGridAttributes(options: CalendarGridAttributesOptions): CalendarAttributeRecord {
  return Object.freeze({
    role: 'grid', 'aria-label': options.label,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    tabindex: options.disabled !== true && !options.highlightedAvailable ? 0 : -1,
  })
}

/** Accessibility attributes day-picker connections project on one date cell, for server rendering and hydration. */
export function getCalendarCellAttributes(options: CalendarCellAttributesOptions): CalendarAttributeRecord {
  return Object.freeze({
    role: 'gridcell', 'aria-selected': String(options.selected),
    'aria-disabled': String(options.disabled),
    tabindex: !options.disabled && options.highlighted ? 0 : -1,
  })
}

/** Projects one day cell; `available` is the date policy result and `rootDisabled` the picker's disabled state. */
export function setDatePickerCellAttributes(
  element: HTMLElement,
  options: { readonly selected: boolean; readonly highlighted: boolean; readonly available: boolean; readonly rootDisabled: boolean | undefined },
): void {
  const disabled = options.rootDisabled === true || !options.available
  const attributes = getCalendarCellAttributes({ selected: options.selected, highlighted: options.highlighted, disabled })
  element.setAttribute('role', 'gridcell')
  element.setAttribute('aria-selected', attributes['aria-selected'] as string)
  element.setAttribute('aria-disabled', attributes['aria-disabled'] as string)
  if ('disabled' in element) (element as HTMLElement & { disabled: boolean }).disabled = disabled
  if (options.available) delete element.dataset['unavailable']
  else element.dataset['unavailable'] = ''
  element.tabIndex = attributes['tabindex'] as number
}

export function setDatePickerCellAvailability(element: HTMLElement, available: boolean): void {
  element.setAttribute('aria-disabled', String(!available))
  if ('disabled' in element) (element as HTMLElement & { disabled: boolean }).disabled = !available
  if (available) delete element.dataset['unavailable']
  else element.dataset['unavailable'] = ''
}

export function setDatePickerGridFocusEntry(grid: HTMLElement, highlightedAvailable: boolean, disabled?: boolean): void {
  grid.tabIndex = getCalendarGridAttributes({ highlightedAvailable, ...(disabled === undefined ? {} : { disabled }) })['tabindex'] as number
}

export function getDatePickerEntry(grid: HTMLElement): HTMLElement | null {
  return grid.tabIndex === 0 ? grid : grid.querySelector<HTMLElement>('[tabindex="0"]')
}

export function focusDatePickerEntry(grid: HTMLElement): void {
  getDatePickerEntry(grid)?.focus()
}
