import type { DateFieldFormat } from '@sectile/temporal/date-field'
import type { TimeFieldFormat, TimeFieldPrecision } from '@sectile/temporal/time-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { inheritFormComponentMetadata, provideFormControlReset } from '@sectile/vue/form-boundary'
import { useTemporalEditingFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, defineComponent, h, inject, mergeProps, provide, shallowRef, type Component, type ComputedRef, type InjectionKey, type PropType } from 'vue'
import { useFieldClear } from '../clear/clearable'
import { forwardRequestClose } from '../overlay/overlay.events'
import { controlRecipe, controlSizeProp, type WithControlSize } from '../shared/control.style'
import { temporalEditorStyle } from './temporal-field.style'

type TemporalInputKind = 'date' | 'date-time-date' | 'time' | 'date-time-time' | 'date-time'
type Formatter = ReturnType<typeof useTemporalEditingFormatter>
type EditingFormat = DateFieldFormat | TimeFieldFormat | DateTimeFieldFormat
const editingFormatKey: InjectionKey<ComputedRef<EditingFormat | undefined>> = Symbol('UITemporalEditingFormat')
const editingPrecisionKey: InjectionKey<() => TimeFieldPrecision | undefined> = Symbol('UITemporalEditingPrecision')

export function provideTemporalEditingFormat(format: () => EditingFormat | undefined, precision?: () => TimeFieldPrecision | undefined) {
  provide(editingFormatKey, computed(format))
  if (precision) provideTemporalEditingPrecision(precision)
}

export function provideTemporalEditingPrecision(precision: () => TimeFieldPrecision | undefined) {
  provide(editingPrecisionKey, precision)
}

export function useTemporalEditingFormat() {
  return inject(editingFormatKey, undefined)
}

function editingFormats(explicit: EditingFormat | undefined) {
  if (!explicit) return {}
  if ('date' in explicit) return { date: explicit.date, time: explicit.time, dateTime: explicit }
  return 'precision' in explicit ? { time: explicit } : { date: explicit }
}

function literalWidth(text: string) {
  return Array.from(text).reduce((width, character) => {
    if (/[\p{Mark}\p{Format}]/u.test(character)) return width
    if (/[\s.,:/-]/u.test(character)) return width + 0.36
    if (/[A-Z@%]/.test(character)) return width + 0.8
    if (/[\x20-\x7e]/.test(character)) return width + 0.65
    return width + 1
  }, 0)
}

// A field fits its value and the hint in the place of it, whose letters are wider than the digits: `YYYYMMDD` has 5.3 to
// 5.8em in the fonts of the theme and of a system, and `HHmm` 3.2 to 3.5em.
function dateTextWidth(format?: DateFieldFormat) {
  return `calc(max(8ch, 5.8em) + ${literalWidth(format?.literals.join('') ?? '--')}em)`
}

function timeTextWidth(precision: TimeFieldPrecision, format: TimeFieldFormat | undefined) {
  const digits = { minute: 4, second: 6, millisecond: 9 }[(format?.precision ?? precision)]
  const separators = format?.literals.join('') ?? { minute: ':', second: '::', millisecond: '::.' }[precision]
  // A value and a hint show one day period, so the field fits the widest one.
  const periodWidth = Math.max(0, ...(format?.dayPeriods ?? []).map(literalWidth))
  const digitWidth = `max(${digits}ch, ${1.24 + digits * 0.57}em)`
  return `calc(${digitWidth} + ${literalWidth(separators) + periodWidth}em)`
}

function editorTextWidth(kind: TemporalInputKind, precision: TimeFieldPrecision, formatter: Formatter, explicit?: EditingFormat) {
  const formats = editingFormats(explicit)
  if (kind === 'date') return dateTextWidth(formats.date ?? formatter.dateFieldFormat())
  if (kind === 'time') return timeTextWidth(precision, formats.time ?? formatter.timeFieldFormat(precision))

  const explicitDateTime = formats.dateTime ?? formatter.dateTimeFieldFormat(precision, false)
  const dateTime = explicitDateTime ?? formatter.dateTimeFieldFormat(precision)
  if (kind === 'date-time-date') {
    return dateTextWidth(explicitDateTime?.date ?? formatter.dateFieldFormat(false) ?? dateTime?.date)
  }
  if (kind === 'date-time-time') {
    return timeTextWidth(precision, explicitDateTime?.time ?? formatter.timeFieldFormat(precision, false) ?? dateTime?.time)
  }
  return `calc(${dateTextWidth(dateTime?.date)} + ${timeTextWidth(precision, dateTime?.time)} + ${literalWidth(dateTime?.separator ?? 'T')}em)`
}

export function withTemporalInputAppearance<T extends Component>(part: T, placeholder?: string): T {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(part),
    setup(_, { attrs, slots }) {
      // Without its own hint the input keeps the picker's: the server renders that attribute and the browser field sets it,
      // so an undefined placeholder here would make hydration expect no attribute.
      return () => h(part, mergeProps(temporalEditorStyle, placeholder === undefined ? {} : { placeholder }, attrs), slots)
    },
  }) as unknown as T
}

export function withTemporalEditingFormat<T extends Component>(part: T): WithControlSize<T> {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(part),
    props: { format: Object as PropType<EditingFormat>, size: controlSizeProp },
    setup(props, { attrs, slots, expose }) {
      provideTemporalEditingFormat(() => props.format, () => attrs['precision'] as TimeFieldPrecision | undefined)
      const root = forwardRequestClose(expose)
      // A field that draws this part as its frame passes the size with the rest of the frame.
      return () => h(part, { ...controlRecipe({ size: props.size }).root, ...attrs, ref: root, format: props.format }, slots)
    },
  }) as unknown as WithControlSize<T>
}

export function withTemporalEditing<T extends Component>(
  part: T,
  kind: TemporalInputKind,
  { reconnectFormReset, formatFromParent, fitPrecision = 'minute', ...defaults }: {
    precision?: TimeFieldPrecision; reconnectFormReset?: boolean; formatFromParent?: boolean; fitPrecision?: TimeFieldPrecision
  } = {},
): T {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(part),
    setup(_, { attrs, slots, expose }) {
      if (reconnectFormReset) {
        const reset = useFieldClear()?.reset
        if (reset) provideFormControlReset(reset)
      }
      const formatter = useTemporalEditingFormatter()
      const parentFormat = formatFromParent ? inject(editingFormatKey, undefined) : undefined
      const parentPrecision = formatFromParent ? inject(editingPrecisionKey, undefined) : undefined
      const fit = computed(() => {
        const hidden = attrs['hidden'] === '' || attrs['hidden'] === true || attrs['type'] === 'hidden'
        const asChild = attrs['asChild'] ?? attrs['as-child']
        if (attrs['native'] || hidden || attrs['as'] || asChild === true || asChild === '') return
        const precision = (attrs['precision'] as TimeFieldPrecision | undefined) ?? parentPrecision?.() ?? fitPrecision
        const format = (attrs['format'] as EditingFormat | undefined) ?? parentFormat?.value
        // Keep the width tied to the format while the user edits or clears the value.
        const width = editorTextWidth(kind, precision, formatter, format)
        const hint = typeof attrs['placeholder'] === 'string' ? attrs['placeholder'] : undefined
        return {
          class: 'opus-temporal-input--fit',
          style: { '--opus-temporal-text-width': hint ? `max(${width}, ${literalWidth(hint)}em)` : width },
        }
      })
      const control = shallowRef<{ element?: HTMLInputElement; $el?: unknown }>()
      const element = () => control.value?.element ?? (control.value?.$el instanceof HTMLInputElement ? control.value.$el : null)
      expose({
        get element() { return element() },
        focus: (options?: FocusOptions) => element()?.focus(options),
        select: () => element()?.select(),
      })
      // The Sectile field reads lenient text itself when a draft commits or a whole value is pasted.
      return () => h(part, mergeProps(temporalEditorStyle, defaults, fit.value ?? {}, attrs, { ref: control }), slots)
    },
  }) as unknown as T
}
