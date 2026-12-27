import { useFormFieldDefaults } from '@sectile/vue/form-boundary'
import { useHostDirection, type HostDirection } from '@sectile/vue/host-provider'
import { templateScope } from '@sectile/vue/primitive'
import { computed, type Slots } from 'vue'
import { inputStateRecipe } from './control.style'

export type FormControlProps = {
  name?: string | undefined
  form?: string | undefined
  required?: boolean | undefined
}

// Keys whose values cannot be undefined stay required after filtering.
type DefinedProps<Props> = { [Key in keyof Props]?: Exclude<Props[Key], undefined> } & {
  [Key in keyof Props as undefined extends Props[Key] ? never : Key]: Props[Key]
}

/**
 * Drops `undefined` props before forwarding them to a Sectile component. Vue keeps `undefined`
 * in optional props, while Sectile components declare defaulted props without it and tell
 * absent values from explicit ones, such as when a control inherits field metadata.
 */
export function definedProps<Props extends object>(props: Props): DefinedProps<Props> {
  return Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)) as DefinedProps<Props>
}

/**
 * What goes to the part inside a control. The `class` and `style` of an application go to the outermost element, which is
 * the one that its layout sizes and the one that Vue marks with the scope of its styles.
 */
export function innerAttrs(attrs: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const { class: _class, style: _style, ...inner } = attrs
  return inner
}

/**
 * What goes to the outermost element of a control that Vue does not mark, because the component renders something else
 * beside or around it, such as a popup. Read it while the component renders.
 */
export function outerAttrs(attrs: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return { class: attrs['class'], style: attrs['style'], ...templateScope() }
}

/**
 * What a reader hears of a control belongs to its input. The element around the input has no role, so a name or a
 * description there would not be read.
 */
export function splitSpokenAttrs(attrs: Readonly<Record<string, unknown>>) {
  const spoken: Record<string, unknown> = {}, rest: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(attrs)) (name.startsWith('aria-') ? spoken : rest)[name] = value
  return { spoken, rest }
}

/** The attributes of a control with several parts to reach. It is a group once the page names or describes it. */
export function groupAttrs(attrs: Readonly<Record<string, unknown>>) {
  return 'aria-label' in attrs || 'aria-labelledby' in attrs || 'aria-describedby' in attrs ? { role: 'group', ...attrs } : attrs
}

export function controlFlag(value: unknown): boolean | undefined {
  return value === '' || value === true ? true : value === false ? false : undefined
}

export function usesAsChild(attrs: Readonly<Record<string, unknown>>) {
  const value = attrs['asChild'] ?? attrs['as-child']
  return value === 'as-child' || controlFlag(value) === true
}

export function hasCustomControlContent(attrs: Readonly<Record<string, unknown>>, slots: Slots) {
  return Object.hasOwn(slots, 'default') || usesAsChild(attrs)
}

/** The reading direction of a control: its own, the one that its element was given, or that of the host. */
export function useReadingDirection(
  props: { readonly direction?: HostDirection | undefined }, attrs: Readonly<Record<string, unknown>>,
): () => HostDirection {
  const host = useHostDirection()
  return () => props.direction ?? (attrs['dir'] === 'rtl' || attrs['dir'] === 'ltr' ? attrs['dir'] : host.value)
}

export function useInputState(props: {
  readonly disabled?: boolean | undefined
  readonly readonly?: boolean | undefined
  readonly required?: boolean | undefined
}) {
  const defaults = useFormFieldDefaults()
  const disabled = computed(() => props.disabled ?? defaults?.value.disabled ?? false)
  const readonly = computed(() => !disabled.value && (props.readonly ?? defaults?.value.readonly ?? false))
  const editable = computed(() => !disabled.value && !readonly.value)
  const required = computed(() => props.required ?? defaults?.value.required ?? false)
  const attrs = computed(() => inputStateAttrs(disabled.value, readonly.value))
  return { disabled, readonly, editable, required, attrs }
}

export function inputStateAttrs(disabled?: boolean, readonly?: boolean) {
  return inputStateRecipe({ interaction: disabled ? 'disabled' : readonly ? 'readonly' : undefined }).root
}
