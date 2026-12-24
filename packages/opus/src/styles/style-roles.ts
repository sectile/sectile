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

export const styleColorPairs = {
  button: {
    solid: [['color-on-accent', 'color-accent'], ['color-on-accent', 'color-accent-hover'], ['color-on-accent', 'color-accent-active']],
    outline: [['color-text', 'color-surface'], ['color-text', 'color-surface-hover'], ['color-text', 'color-surface-active']],
    soft: [['color-accent', 'color-accent-soft'], ['color-accent', 'color-selected-hover'], ['color-accent', 'color-selected-active']],
  },
  field: {
    text: [['color-text', 'color-surface'], ['color-placeholder', 'color-surface']],
    focus: [['color-focus', 'color-surface']],
  },
  'choice-row': {
    text: [['color-text', 'color-surface'], ['color-text', 'color-surface-hover'], ['color-accent', 'color-selected']],
  },
  'overlay-surface': {
    text: [['color-text', 'color-surface'], ['color-text-muted', 'color-surface']],
  },
} as const

export function roleAttributes<Role extends StyleRole>(role: Role, slot: StyleRoleSlot<Role>) {
  const entry = styleRoles[role][slot] as { class: string }
  return {
    'data-opus-style-role': role,
    'data-opus-style-slot': slot,
    ...(entry.class ? { class: entry.class } : {}),
  }
}
