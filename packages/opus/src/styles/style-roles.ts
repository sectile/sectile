const surfaceProperties = ['background', 'color', 'border', 'border-radius', 'box-shadow', 'opacity'] as const
const controlProperties = [...surfaceProperties, 'outline', 'outline-offset', 'padding', 'font', 'font-size',
  'font-family', 'font-weight', 'line-height', 'height', 'min-height', 'min-block-size', 'transition', 'cursor'] as const

export const styleRoles = {
  button: {
    root: { class: 'opus-button', manages: controlProperties },
    content: { class: 'opus-button__content', manages: ['opacity', 'transform', 'align-items', 'gap'] },
    icon: { class: 'opus-button__icon', manages: ['color', 'width', 'height', 'inline-size', 'block-size'] },
    spinner: { class: 'opus-button__spinner', manages: ['inset', 'position', 'pointer-events'] },
  },
  field: {
    root: { class: 'opus-field-control', manages: controlProperties },
    editor: { class: 'opus-temporal-input', manages: controlProperties },
  },
  'selection-panel': {
    root: { class: 'opus-select-content', manages: [...surfaceProperties, 'padding', 'max-width', 'max-height'] },
    viewport: { class: 'opus-select-content__viewport opus-scrollbar', manages: ['overflow', 'max-block-size', 'gap'] },
  },
  'choice-row': {
    root: { class: 'opus-select-item', manages: controlProperties },
    leading: { class: 'opus-select-item__leading', manages: ['color', 'inline-size'] },
    copy: { class: 'opus-select-item__copy', manages: ['display', 'gap'] },
    label: { class: 'opus-select-item__label', manages: ['font', 'color'] },
    description: { class: 'opus-select-item__description', manages: ['color', 'font-size'] },
    indicator: { class: 'opus-select-item__indicator', manages: ['color', 'opacity', 'visibility'] },
  },
  'overlay-surface': {
    root: { class: '', manages: surfaceProperties },
  },
} as const

export type StyleRole = keyof typeof styleRoles
export type ButtonLayout = 'navigation' | 'inline' | 'neutral-icon' | 'field-action' | 'sidebar-toggle' | 'status-bar' | 'surface' | 'spread'
export type StyleRoleSlot<Role extends StyleRole> = keyof typeof styleRoles[Role] & string
export type StyleRoleTarget = { [Role in StyleRole]: { readonly role: Role; readonly slot: StyleRoleSlot<Role> } }[StyleRole]

export const fieldLayoutClasses = {
  input: 'opus-input',
  inset: 'opus-inset-frame opus-input opus-input--with-slots',
  popup: 'opus-popup-trigger',
  tags: 'opus-tags-input opus-inset-frame',
  temporal: 'opus-inset-frame opus-temporal-field',
} as const

/**
 * The colors that the components draw on one another, as a foreground and its ground. A foreground that is read reaches a
 * contrast of 4.5:1. A line and the focus ring, which are seen and not read, reach 3:1.
 */
export const styleColorPairs = {
  button: {
    solid: [['color-on-accent', 'color-accent'], ['color-on-accent', 'color-accent-hover'], ['color-on-accent', 'color-accent-active'],
      ['color-on-success', 'color-success'], ['color-on-success', 'color-success-hover'], ['color-on-success', 'color-success-active'],
      ['color-on-warning', 'color-warning'], ['color-on-warning', 'color-warning-hover'], ['color-on-warning', 'color-warning-active'],
      ['color-on-danger', 'color-danger'], ['color-on-danger', 'color-danger-hover'], ['color-on-danger', 'color-danger-active']],
    outline: [['color-text', 'color-raised'], ['color-text', 'color-raised-hover'], ['color-text', 'color-raised-active']],
    plain: [['color-text', 'color-surface-hover'], ['color-text', 'color-surface-active']],
    soft: [['color-accent-ink', 'color-accent-soft'], ['color-accent-ink-hover', 'color-accent-soft-hover'], ['color-accent-ink-hover', 'color-accent-soft-active'],
      ['color-success-ink', 'color-success-soft'], ['color-success-ink-hover', 'color-success-soft-hover'], ['color-success-ink-hover', 'color-success-soft-active'],
      ['color-warning-ink', 'color-warning-soft'], ['color-warning-ink-hover', 'color-warning-soft-hover'], ['color-warning-ink-hover', 'color-warning-soft-active'],
      ['color-danger-ink', 'color-danger-soft'], ['color-danger-ink-hover', 'color-danger-soft-hover'], ['color-danger-ink-hover', 'color-danger-soft-active']],
  },
  field: {
    text: [['color-text', 'color-raised'], ['color-text', 'color-fill'], ['color-text', 'color-surface-readonly'],
      ['color-placeholder', 'color-raised'], ['color-placeholder', 'color-fill']],
  },
  'choice-row': {
    text: [['color-text', 'color-surface-hover'], ['color-text-muted', 'color-surface-hover'],
      ['color-text', 'color-selected'], ['color-text', 'color-selected-hover'], ['color-text', 'color-selected-active'],
      ['color-text-muted', 'color-selected'],
      // The current place of a menu, a sidebar and the links of a page.
      ['color-accent-ink', 'color-accent-soft'], ['color-text-muted', 'color-accent-soft']],
  },
  /** The thumb of a switch that is off, on its track and on the ground of an outline one. */
  switch: {
    line: [['color-border-strong', 'color-fill'], ['color-border-strong', 'color-raised']],
  },
  /** The line of the thumb on the part that the value has reached. */
  slider: {
    line: [['color-accent-line', 'color-accent-soft-active']],
  },
  /** What stands on each layer, a popup and a dialog among them. */
  'overlay-surface': {
    text: /* @__PURE__ */ (['color-text', 'color-text-muted', 'color-accent-ink', 'color-success-ink', 'color-warning-ink', 'color-danger-ink'] as const)
      .flatMap(name => [[name, 'color-canvas'], [name, 'color-surface'], [name, 'color-raised'], [name, 'color-surface-muted']] as const),
    line: /* @__PURE__ */ (['color-accent-line', 'color-success-line', 'color-warning-line', 'color-danger-line'] as const)
      .flatMap(name => [[name, 'color-canvas'], [name, 'color-surface'], [name, 'color-raised'], [name, 'color-surface-muted']] as const),
    focus: [['color-focus', 'color-canvas'], ['color-focus', 'color-surface'], ['color-focus', 'color-raised']],
  },
} as const

/** The layers of a page, from the lowest to the highest. A translucent ground lies on one of them. */
export const styleLayers = ['color-canvas', 'color-surface', 'color-raised'] as const

export function roleAttributes<Role extends StyleRole>(role: Role, slot: StyleRoleSlot<Role>) {
  const entry = styleRoles[role][slot] as { class: string }
  return {
    'data-opus-style-role': role,
    'data-opus-style-slot': slot,
    ...(entry.class ? { class: entry.class } : {}),
  }
}
