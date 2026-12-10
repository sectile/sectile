import { useFormFieldDefaults } from '@sectile/vue/form-boundary'
import { computed, type Slots } from 'vue'
import { inputStateRecipe } from './control.style'

export type FormControlProps = {
  name?: string | undefined
  form?: string | undefined
  required?: boolean | undefined
}

// Keys whose values cannot be undefined stay required after filtering.
type DefinedAttrs<Attrs> = { [Key in keyof Attrs]?: Exclude<Attrs[Key], undefined> } & {
  [Key in keyof Attrs as undefined extends Attrs[Key] ? never : Key]: Attrs[Key]
}

// Sectile distinguishes absent attributes from explicit values when inheriting field metadata.
export function definedControlAttrs<Attrs extends object>(attrs: Attrs): DefinedAttrs<Attrs> {
  return Object.fromEntries(Object.entries(attrs).filter(([, value]) => value !== undefined)) as DefinedAttrs<Attrs>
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
