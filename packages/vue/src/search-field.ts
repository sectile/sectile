import { defineComponent, h, mergeProps, onBeforeUnmount, onMounted, shallowRef, watch, type ComponentPublicInstance, type VNodeChild } from 'vue'
import { connectSearchField, type SearchFieldConnection, type SearchReason } from '@sectile/dom/search-field'
import { TextField, type TextFieldExpose } from './text.js'

/**
 * The attributes of a search field. `disabled`, `readonly`, `name` and `form` are listed for typing but the component
 * does not declare them as props, so `$props` omits them: they reach the text input as attributes when written, which
 * lets Form tell an authored value from an inherited default.
 */
export interface SearchFieldProps {
  readonly modelValue?: string
  readonly defaultValue?: string
  /** Quiet milliseconds before a changed query is requested; without it only Enter and clear request. */
  readonly debounce?: number
  readonly disabled?: boolean
  readonly?: boolean
  readonly name?: string
  readonly form?: string
  readonly placeholder?: string
  readonly autocomplete?: string
}

export interface SearchFieldSearchDetails {
  readonly query: string
  readonly reason: SearchReason
}

export interface SearchFieldExpose {
  /** Empty the field and request the empty query when a different query was requested before. */
  clear(): boolean
  focus(): void
}

const SearchFieldImplementation = defineComponent({
  name: 'SectileSearchField',
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
    debounce: { type: Number, default: undefined },
    placeholder: { type: String, default: undefined },
    autocomplete: { type: String, default: 'off' },
  },
  emits: {
    'update:modelValue': (_value: string): boolean => true,
    search: (_details: SearchFieldSearchDetails): boolean => true,
  },
  setup(props, { attrs, emit, expose }) {
    const field = shallowRef<(ComponentPublicInstance & TextFieldExpose) | null>(null)
    let connection: SearchFieldConnection | null = null
    const connect = (): void => {
      connection?.disconnect()
      connection = null
      const element = field.value?.$el
      if (!(element instanceof HTMLInputElement)) return
      connection = connectSearchField({
        element,
        ...(props.debounce === undefined ? {} : { debounce: props.debounce }),
        getText: () => field.value?.getTextSnapshot()?.text ?? null,
        clearText: () => field.value?.clear() ?? false,
        onSearch: (query, details) => emit('search', Object.freeze({ query, reason: details.reason })),
      })
    }
    onMounted(connect)
    // A new debounce keeps the connection: the last requested query and a pending request are its state.
    watch(() => props.debounce, debounce => connection?.configure({ debounce }))
    onBeforeUnmount(() => {
      connection?.disconnect()
      connection = null
    })
    expose({
      clear: () => connection?.clear() ?? false,
      focus: () => { (field.value?.$el as HTMLElement | undefined)?.focus() },
    } satisfies SearchFieldExpose)
    return (): VNodeChild => h(TextField, mergeProps(attrs, {
      ref: field,
      type: 'search',
      enterkeyhint: 'search',
      modelValue: props.modelValue,
      defaultValue: props.defaultValue,
      placeholder: props.placeholder,
      autocomplete: props.autocomplete,
      'onUpdate:modelValue': (value: string | number) => emit('update:modelValue', String(value)),
    }))
  },
})

export const SearchField = SearchFieldImplementation as typeof SearchFieldImplementation & {
  new(): InstanceType<typeof SearchFieldImplementation> & SearchFieldExpose
}

export type SearchFieldValueChangeHandler = (value: string) => void
export type SearchFieldSearchHandler = (details: SearchFieldSearchDetails) => void
export type { SearchReason as SearchFieldReason } from '@sectile/dom/search-field'
