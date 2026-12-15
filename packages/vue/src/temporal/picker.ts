import {
  Fragment, computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, onUpdated,
  nextTick, provide, shallowReactive, shallowRef, ssrContextKey, watch, type AllowedComponentProps, type Component,
  type ComponentCustomProps, type ComputedRef, type PropType, type SlotsType, type VNodeChild,
  type VNodeProps, type ShallowRef,
} from 'vue'
import { getCalendarCellAttributes, getCalendarGridAttributes, type CalendarPolicies } from '@sectile/dom/temporal/calendar'
import type { DatePickerOptions, PickerPopupElements, PickerPositionOptions, CalendarMonthValue, CalendarViewMode, PopupCloseReason, PopupOpenChangeDetails } from '@sectile/dom/temporal/date-picker'
import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateTimePickerOptions } from '@sectile/dom/temporal/date-time-picker'
import type { DateTimeRangePickerOptions } from '@sectile/dom/temporal/date-time-range-picker'
import { formatDateValue, parseDateValue, type DateFieldFormat, type DateRange, type DateValue } from '@sectile/dom/temporal/date-field'
import type { DateTimeRange, DateTimeValue } from '@sectile/dom/temporal/date-time-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { dateTimeCalendarPolicies, type DateTimeChoiceLimits, type DateTimePickerPolicies, type DateTimePickerState } from '@sectile/temporal/date-time-picker'
import type { DateTimeRangePickerState } from '@sectile/temporal/date-time-range-picker'
import type { TimeFieldPrecision, TimeValue } from '@sectile/temporal/time-field'
import { unwrap } from '@sectile/core/result'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, findCalendarPeriodTarget, isCalendarPeriodAvailable, isCalendarValueAvailable, tryCreateDatePeriodRange, tryCreateDatePeriodStart } from '@sectile/temporal/calendar'
import { compareDateValues as compare, createDateValue, daysInMonth, tryCreateDateValue } from '@sectile/temporal/date-field'
import type { FormSubmissionRegistration } from '../form/control.js'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
  useFormSubmissionDefaults,
  useFormSubmissionMetadata,
  visitFormComponents,
} from '../form/control.js'
import { visuallyHiddenInputStyle } from '../input/native-input.js'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { positionProps, positionSources, readPositionOptions, type ResolvedPositionProps } from '../internal/position-options.js'
import { useControlledStateInvariant } from '../internal/controlled-state.js'
import { useNextTickTask } from '../internal/scheduled-task.js'
import { usePresence } from '../presence/presence.js'
import { HostPortal, provideHostLayerParent } from '../host-provider.js'
import { usePopupPresentation } from '../internal/popup-presentation.js'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
import { useTemporalReferenceDate, useTemporalEditingFormatter } from './temporal-provider.js'
import { useHostLayer } from '../host-provider.js'
import type { PickerCapabilityConnection, PickerFamilyCapability } from './temporal.capability.js'

export type PickerKind = 'calendar' | 'date' | 'date-range' | 'date-time' | 'date-time-range'
export type PickerValue = DateValue | DateRange | DateTimeValue | DateTimeRange | null
export type PickerValueFor<Kind extends PickerKind> =
  Kind extends 'calendar' | 'date' ? DateValue | null
    : Kind extends 'date-range' ? DateRange | null
      : Kind extends 'date-time' ? DateTimeValue | null
        : DateTimeRange | null
export type PickerPoliciesFor<Kind extends PickerKind> =
  Kind extends 'calendar' ? CalendarPolicies
    : Kind extends 'date' ? NonNullable<DatePickerOptions['policies']>
      : Kind extends 'date-range' ? NonNullable<DateRangePickerOptions['policies']>
        : Kind extends 'date-time' ? NonNullable<DateTimePickerOptions['policies']>
          : NonNullable<DateTimeRangePickerOptions['policies']>
export type PickerInputPart = 'input' | 'start-input' | 'end-input' | 'date-time-input' | 'date-input' | 'time-input' | 'start-date-time-input' | 'end-date-time-input' | 'start-date-input' | 'end-date-input' | 'start-time-input' | 'end-time-input'
export type PickerNavigationUnit = 'week' | 'month' | 'year'
export interface PickerYearValue { readonly year: number }
export interface PickerRootSlotProps<Value extends PickerValue = PickerValue> { readonly value: Value; readonly highlightedValue: DateValue; readonly open: boolean; readonly dates: readonly (readonly DateValue[])[]; readonly months: readonly (readonly CalendarMonthValue[])[]; readonly years: readonly (readonly PickerYearValue[])[]; readonly view: { readonly year: number; readonly month: number }; readonly viewMode: CalendarViewMode; readonly disabled: boolean; readonly: boolean }
export interface PickerContentSlotProps<Value extends PickerValue = PickerValue> extends PickerRootSlotProps<Value> {
  readonly presentation: DOMLayerPresentationSnapshot | undefined
}
export interface RangePickerRootSlotProps<Value extends DateRange | DateTimeRange | null> extends PickerRootSlotProps<Value> {
  readonly rangeAnchor: DateValue | null
}
export interface RangePickerContentSlotProps<Value extends DateRange | DateTimeRange | null> extends PickerContentSlotProps<Value> {
  readonly rangeAnchor: DateValue | null
}
type RootSlotFor<Kind extends PickerKind> = Kind extends 'date-range' | 'date-time-range'
  ? RangePickerRootSlotProps<PickerValueFor<Kind>> : PickerRootSlotProps<PickerValueFor<Kind>>
type ContentSlotFor<Kind extends PickerKind> = Kind extends 'date-range' | 'date-time-range'
  ? RangePickerContentSlotProps<PickerValueFor<Kind>> : PickerContentSlotProps<PickerValueFor<Kind>>
export interface PickerCellSlotProps { readonly value: DateValue; readonly selected: boolean; readonly inRange: boolean; readonly highlighted: boolean; readonly current: boolean; readonly disabled: boolean; readonly outsideMonth: boolean }
export interface PickerMonthCellSlotProps { readonly value: CalendarMonthValue; readonly selected: boolean; readonly inRange: boolean; readonly highlighted: boolean; readonly current: boolean; readonly disabled: boolean }
export interface PickerYearCellSlotProps { readonly value: PickerYearValue; readonly selected: boolean; readonly inRange: boolean; readonly highlighted: boolean; readonly current: boolean; readonly disabled: boolean }
export interface PickerPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface PickerPortalProps { readonly to?: string | HTMLElement; readonly disabled?: boolean; readonly defer?: boolean }
export interface PickerPositionProps extends Omit<PickerPositionOptions, 'anchor' | 'arrowPadding'> {}

export interface PickerRootConfig {
  readonly dateFormat?: boolean
  readonly dateTimeFormat?: boolean
  readonly fieldFirst?: boolean
  readonly scope?: string
  readonly granularity?: 'day' | 'month' | 'year'
  readonly defaultView?: CalendarViewMode
  readonly defaultOpen?: boolean
  readonly yearPageSize?: number
  readonly inline?: boolean
  /** Declares an `inline` prop, so the same root is a popup picker or an always-presented calendar. */
  readonly inlinable?: boolean
  /** A day grid that selects whole weeks: the value is the first day of a week and every day of a selected week is selected. */
  readonly weekSelection?: boolean
  readonly formLayout?: { inspect(children: VNodeChild): number; includes(layout: number, part: PickerInputPart): boolean }
}

export interface DateTimePickerPresentationProps {
  readonly precision?: TimeFieldPrecision
  readonly format?: DateTimeFieldFormat
}

export interface PickerRootRuntimeProps<Value extends PickerValue = PickerValue, Policies = Readonly<Record<string, unknown>>> extends PickerPositionProps {
  readonly modelValue?: Value
  readonly defaultValue?: Value
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly defaultView?: CalendarViewMode
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly policies?: Policies
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

interface ResolvedPickerRootProps<Kind extends PickerKind> extends ResolvedPositionProps {
  readonly format?: DateFieldFormat | DateTimeFieldFormat
  readonly precision?: TimeFieldPrecision
  readonly modelValue?: PickerValueFor<Kind>
  readonly defaultValue: PickerValueFor<Kind>
  readonly open?: boolean
  readonly defaultOpen: boolean
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly defaultView: CalendarViewMode
  readonly browsePeriods?: boolean
  readonly disabled: boolean
  readonly readonly: boolean
  readonly required: boolean
  readonly label?: string
  readonly policies?: PickerPoliciesFor<Kind>
  readonly as: PrimitiveAs
  readonly asChild: boolean
}

export type PickerRootPublicProps<Kind extends PickerKind> =
  PickerRootRuntimeProps<PickerValueFor<Kind>, PickerPoliciesFor<Kind>>
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps
  & {
    readonly 'onUpdate:modelValue'?: (value: PickerValueFor<Kind>) => unknown
    readonly 'onUpdate:open'?: (value: boolean) => unknown
    readonly onCloseRequest?: (reason: PopupCloseReason) => unknown
    readonly 'onUpdate:highlightedValue'?: (value: DateValue) => unknown
  }

export interface PickerRootComponent<Kind extends PickerKind, ExtraProps extends object = {}> {
  new (props: PickerRootPublicProps<Kind> & ExtraProps): {
    $props: PickerRootPublicProps<Kind> & ExtraProps
    $slots: { default?: (props: RootSlotFor<Kind>) => VNodeChild }
  }
}

export type PickerRootPartPublicProps =
  PickerPartProps
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps

export interface PickerRootPartComponent<Kind extends PickerKind> {
  new (props: PickerRootPartPublicProps): {
    $props: PickerRootPartPublicProps
    $slots: { default?: (props: PickerRootSlotProps<PickerValueFor<Kind>>) => VNodeChild }
  }
}
export interface PickerContentPartComponent<Kind extends PickerKind> {
  new (props: PickerRootPartPublicProps): {
    $props: PickerRootPartPublicProps
    $slots: { default?: (props: ContentSlotFor<Kind>) => VNodeChild }
  }
}

type PickerConnection = PickerCapabilityConnection
interface Context {
  readonly kind: PickerKind
  readonly scope: string
  readonly granularity: 'day' | 'month' | 'year'
  readonly inline: boolean
  readonly labelledBy: string | undefined
  /** Root label; the DOM connection projects it on the grid and on root-labelled inputs. */
  readonly label: string | undefined
  /** Whether the highlighted date can be the grid's Tab entry, kept narrow so cells do not re-render through it. */
  readonly highlightedAvailable: ComputedRef<boolean>
  readonly formatInput: PickerFamilyCapability<PickerKind>['formatInput']
  inputAttributes(part: string): Readonly<Record<string, string>> | undefined
  readonly position: ComputedRef<boolean>
  readonly strategy: ComputedRef<NonNullable<PickerPositionOptions['strategy']>>
  readonly state: ComputedRef<PickerRootSlotProps>
  readonly rangeAnchor: Readonly<ShallowRef<DateValue | null>>
  readonly referenceDate: ComputedRef<DateValue>
  readonly active: Readonly<ShallowRef<boolean>>
  readonly presentation: Readonly<ShallowRef<DOMLayerPresentationSnapshot | undefined>>
  registerPresence(present: ShallowRef<boolean>): () => void
  isSubmission(part: PickerInputPart): boolean
  isEditable(part: PickerInputPart): boolean
  readTimeChoices(endpoint?: 'start' | 'end'): PickerTimeChoiceSource
  selectTime(value: TimeValue, endpoint?: 'start' | 'end'): boolean
  rebindInputs(): void
  register(part: PickerInputPart | 'anchor' | 'content' | 'grid' | 'trigger', element?: HTMLElement): void
  setInputFocused(part: PickerInputPart, focused: boolean): void
  setInputComposing(part: PickerInputPart, composing: boolean): void
  refresh(): void
  registerCell(element: HTMLElement, value: DateValue): void
  move(unit: PickerNavigationUnit, direction: -1 | 1): void
  calendarPeriodAvailable(unit: PickerNavigationUnit, direction: -1 | 1): boolean
  handleGridKey(event: KeyboardEvent): void
  setViewMode(value: CalendarViewMode): void
  selectDate(value: DateValue): void
  selectMonth(value: CalendarMonthValue): void
  selectYear(value: PickerYearValue): void
  dayAvailable(value: DateValue): boolean
  /** The ISO weekday a selected week starts on, or null when cells select single days. */
  weekStartsOn(): 1 | 2 | 3 | 4 | 5 | 6 | 7 | null
  periodAvailable(value: CalendarMonthValue | PickerYearValue): boolean
}
interface PickerTimeChoiceSource { readonly value: TimeValue | null; readonly limits: DateTimeChoiceLimits; readonly composing: boolean }
const key = Symbol('SectileDatePickerRoot')
const noPendingPickerValue = Symbol('no-pending-picker-value')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PickerRootConfig & { readonly dateFormat: true }): PickerRootComponent<Kind, { readonly format?: DateFieldFormat }>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PickerRootConfig & { readonly dateTimeFormat: true }): PickerRootComponent<Kind, DateTimePickerPresentationProps>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PickerRootConfig & { readonly inlinable: true }): PickerRootComponent<Kind, { readonly inline?: boolean }>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config?: PickerRootConfig): PickerRootComponent<Kind>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PickerRootConfig = {}): PickerRootComponent<Kind> {
  const kind = capability.kind
  const scope = config.scope ?? kind
  const granularity = config.granularity ?? 'day'
  const defaultView = config.defaultView ?? (granularity === 'day' ? 'month' : 'year')
  const defaultOpen = config.defaultOpen ?? false
  const yearPageSize = config.yearPageSize ?? 12
  const fieldFirst = config.fieldFirst === true
  const weekSelection = config.weekSelection === true
  const dateTimeFormat = config.dateTimeFormat === true
  const compositeConstraint = granularity !== 'day' || kind === 'calendar' || kind === 'date-range' || kind === 'date-time-range'
  const selectionEventType = kind === 'calendar' || kind === 'date' || kind === 'date-range' ? 'select' : 'select-date'
  const component = defineComponent({
    __sectileFormLabelMode: 'labelledby',
    name, inheritAttrs: false,
    props: {
      ...(config.dateFormat === true ? { format: { type: Object as PropType<DateFieldFormat>, default: undefined } } : {}),
      ...(dateTimeFormat ? {
        format: { type: Object as PropType<DateTimeFieldFormat>, default: undefined },
        precision: { type: String as PropType<TimeFieldPrecision>, default: undefined },
      } : {}),
      modelValue: { type: Object as PropType<PickerValueFor<Kind>>, default: undefined }, defaultValue: { type: Object as PropType<PickerValueFor<Kind>>, default: null },
      open: { type: Boolean, default: undefined }, defaultOpen: { type: Boolean, default: defaultOpen },
      highlightedValue: { type: Object as PropType<DateValue>, default: undefined }, defaultHighlightedValue: { type: Object as PropType<DateValue>, default: undefined },
      referenceDate: { type: Object as PropType<DateValue>, default: undefined },
      defaultView: { type: String as PropType<CalendarViewMode>, default: defaultView },
      ...(kind === 'calendar' ? { browsePeriods: Boolean } : {}),
      ...(config.inlinable === true ? { inline: { type: Boolean, default: false } } : {}),
      disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, required: { type: Boolean, default: false },
      label: { type: String, default: undefined }, policies: { type: Object as PropType<PickerPoliciesFor<Kind>>, default: undefined },
      ...positionProps,
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
    },
    emits: { 'update:modelValue': (_value: PickerValueFor<Kind>): boolean => true, 'update:open': (_value: boolean): boolean => true,
      closeRequest: (_reason: PopupCloseReason): boolean => true, 'update:highlightedValue': (_value: DateValue): boolean => true },
    slots: Object as SlotsType<{ default: (props: RootSlotFor<Kind>) => VNodeChild }>,
    setup(props, { emit, slots }) {
      const runtimeProps = props as unknown as ResolvedPickerRootProps<Kind>
      // An inlinable root reads its `inline` prop once: an always-presented calendar does not turn into a popup later.
      const inline = config.inline ?? (config.inlinable === true && (props as unknown as { inline?: boolean }).inline === true)
      const flags = useFormControlFlags(runtimeProps)
      const elements = new Map<string, HTMLElement>(); const connection = shallowRef<PickerConnection>()
      const submissionLayout = config.formLayout === undefined ? undefined : shallowRef(0)
      const constraint = shallowRef<HTMLSelectElement | null>(null)
      const constraintAttributes = useFormSubmissionDefaults({ element: constraint, capabilities: { form: true } })
      const hostReferenceDate = useTemporalReferenceDate()
      const formatter = useTemporalEditingFormatter()
      const layerHost = useHostLayer()
      const requestedPresentation = computed(() => {
        if (granularity !== 'day') return undefined
        const explicit = dateTimeFormat ? { format: runtimeProps.format as DateTimeFieldFormat | undefined, precision: runtimeProps.precision } : undefined
        return capability.presentation?.(formatter, dateTimeFormat ? undefined : runtimeProps.format as DateFieldFormat | undefined, explicit)
      })
      const acceptedPresentation = dateTimeFormat ? shallowRef(requestedPresentation.value) : undefined
      const inputPresentation = acceptedPresentation ?? requestedPresentation
      const referenceDate = computed(() => runtimeProps.referenceDate ?? hostReferenceDate.value)
      const initialInputs = computed(() => capability.initialInputValues?.(referenceDate.value, runtimeProps.policies, inputPresentation.value))
      const localValue = shallowRef<PickerValue>(runtimeProps.modelValue !== undefined ? runtimeProps.modelValue : runtimeProps.defaultValue)
      const acceptedModel = dateTimeFormat ? shallowRef(runtimeProps.modelValue) : undefined
      const controlledModel = () => acceptedModel === undefined ? runtimeProps.modelValue : acceptedModel.value
      const rangeAnchor = shallowRef<DateValue | null>(null)
      const dateTimeState = shallowRef<DateTimePickerState | DateTimeRangePickerState>()
      const localOpen = shallowRef(inline || (runtimeProps.open ?? runtimeProps.defaultOpen))
      const popupElements = (): PickerPopupElements | null => {
        const root = elements.get('content'), grid = elements.get('grid'), trigger = elements.get('trigger')
        const anchor = elements.get('anchor')
        return root === undefined || grid === undefined || trigger === undefined ? null
          : { root, grid, trigger, ...(anchor === undefined ? {} : { anchor }) }
      }
      const isEditable = (part: PickerInputPart): boolean =>
        fieldFirst && (kind === 'date' && part === 'input' || kind === 'date-range' && (part === 'start-input' || part === 'end-input'))
        || granularity === 'day' && !isPickerDisplayInput(part)
      const localHighlight = shallowRef<DateValue>(runtimeProps.highlightedValue ?? runtimeProps.defaultHighlightedValue ?? dateOf(localValue.value) ?? referenceDate.value)
      const periodReferenceYear = localHighlight.value.year
      const yearPageStart = shallowRef(localHighlight.value.year - Math.floor(yearPageSize / 2))
      // A date-time picker's own min and max also bound the days it offers.
      const dateTimeCalendar = computed(() => dateTimeCalendarPolicies((runtimeProps.policies ?? {}) as DateTimePickerPolicies))
      const calendarPolicies = (): CalendarPolicies | undefined => kind === 'date-time' || kind === 'date-time-range'
        ? dateTimeCalendar.value
        : runtimeProps.policies as CalendarPolicies | undefined
      const weekStartsOn = calendarPolicies()?.weekStartsOn
      const dates = shallowRef<readonly (readonly DateValue[])[]>(runtimeProps.defaultView === 'week'
        ? [createCalendarWeek(localHighlight.value, weekStartsOn)]
        : runtimeProps.defaultView === 'month' ? monthFor(localHighlight.value, weekStartsOn) : [])
      const months = shallowRef<readonly (readonly CalendarMonthValue[])[]>(runtimeProps.defaultView === 'year' ? yearFor(localHighlight.value.year) : [])
      const years = shallowRef<readonly (readonly PickerYearValue[])[]>(yearsFrom(yearPageStart.value, yearPageSize))
      const localView = shallowRef(Object.freeze({ year: localHighlight.value.year, month: localHighlight.value.month }))
      const localViewMode = shallowRef<CalendarViewMode>(runtimeProps.defaultView)
      const fixedMonthView = granularity === 'month' && runtimeProps.defaultView === 'year'
      const controlled = {
        value: useControlledStateInvariant(`${kind}PickerRoot`, 'modelValue', () => runtimeProps.modelValue),
        open: useControlledStateInvariant(`${kind}PickerRoot`, 'open', () => runtimeProps.open),
        highlighted: useControlledStateInvariant(`${kind}PickerRoot`, 'highlightedValue', () => runtimeProps.highlightedValue),
      }
      const pendingValue = shallowRef<PickerValue | typeof noPendingPickerValue>(noPendingPickerValue)
      const state = computed<PickerRootSlotProps>(() => {
        const highlighted = runtimeProps.highlightedValue ?? localHighlight.value
        const value = controlled.value && pendingValue.value !== noPendingPickerValue
          ? pendingValue.value
          : controlledModel() ?? (controlled.value ? null : localValue.value)
        return Object.freeze({
          value,
          highlightedValue: highlighted, open: runtimeProps.open ?? localOpen.value, dates: dates.value, months: months.value, years: years.value,
          view: localView.value, viewMode: localViewMode.value, disabled: flags.value.disabled, readonly: flags.value.readonly,
        })
      })
      const slotState = computed(() => withRangeAnchor(kind, state.value, rangeAnchor.value))
      const lifecycle = usePopupPresentation({ connection, open: computed(() => inline || state.value.open), connect: () => connect(), refresh: () => refresh() })
      const semanticTarget = (): HTMLElement | null => inline ? elements.get('content') ?? elements.get('grid') ?? null
        : elements.get('anchor') ?? firstPickerInput(elements, kind) ?? elements.get('trigger') ?? elements.get('content') ?? elements.get('grid') ?? null
      const focusTarget = (): HTMLElement | null => lifecycle.active.value
        ? (fieldFirst ? firstPickerInput(elements, kind) : undefined)
          ?? elements.get('trigger') ?? (kind === 'calendar' ? null : firstPickerInput(elements, kind)) ?? elements.get('grid') ?? null
        : null
      const participation = useCompositeFormControl({
        root: semanticTarget,
        focusTarget,
        validationTarget: () => constraint.value ?? semanticTarget(),
        submissions: () => pickerFormSubmissions(elements, kind),
        reset: () => resetTask.schedule(),
        prepareSubmission: () => {
          if (connection.value?.prepareSubmission?.() === false) throw new TypeError('Complete the date input before submitting.')
        },
      })
      let baselinePending = false
      const valueTask = useNextTickTask(() => {
        if (!mounted || !lifecycle.active.value) return
        participation.refreshValue?.(baselinePending ? 'baseline' : 'value')
        baselinePending = false
      })
      const syncConstraintForm = (): void => {
        if (constraint.value === null) return
        const form = firstPickerInput(elements, kind)?.getAttribute('form') ?? constraintAttributes.value['form']
        if (typeof form === 'string') constraint.value.setAttribute('form', form)
        else constraint.value.removeAttribute('form')
      }
      onMounted(syncConstraintForm)
      onUpdated(syncConstraintForm)
      const periodAvailable = (value: CalendarMonthValue | PickerYearValue): boolean => {
        const policies = granularity === 'day' ? calendarPolicies() : runtimeProps.policies as PeriodPolicies | undefined
        if (granularity !== 'day') {
          const canonical = 'month' in value
            ? tryCreateDateValue(value.year, value.month, 1)
            : tryCreateDateValue(value.year, 1, 1)
          return canonical.ok && isCalendarPeriodAvailable(canonical.value, { unit: granularity, policies: policies ?? {} })
        }
        if ('month' in value) return monthAvailable(value, policies)
        return Array.from({ length: 12 }, (_entry, index) => index + 1)
          .some((month) => monthAvailable({ year: value.year, month }, policies))
      }
      const refreshCells = (): void => {
        if (!mounted || !lifecycle.active.value) return
        const grid = elements.get('grid'); if (grid === undefined || connection.value === undefined) return
        grid.querySelectorAll<HTMLElement>('[data-sectile-picker-date]').forEach((element) => {
          const parsed = parseDateValue(element.dataset['sectilePickerDate'] ?? '')
          if (parsed.ok) connection.value?.setCellAttributes(element, parsed.value)
        })
      }
      const refresh = (): void => {
        const raw = connection.value?.getSnapshot().state; if (raw === undefined) return
        const picked = extractState(kind, raw); localValue.value = picked.value; localHighlight.value = picked.highlighted; rangeAnchor.value = picked.anchor
        if (kind === 'date-time' || kind === 'date-time-range') dateTimeState.value = raw as DateTimePickerState | DateTimeRangePickerState
        localOpen.value = picked.open; localView.value = picked.view; localViewMode.value = picked.viewMode
        if (connection.value !== undefined) {
          dates.value = picked.viewMode === 'week' ? [connection.value.getWeek()] : picked.viewMode === 'month' ? connection.value.getMonth() : []
          months.value = picked.viewMode === 'year' || (fixedMonthView && picked.viewMode === 'month') ? connection.value.getYear() : []
          if (granularity === 'year') {
            yearPageStart.value = pageStartContaining(picked.highlighted.year, yearPageStart.value, yearPageSize)
            years.value = yearsFrom(yearPageStart.value, yearPageSize)
          }
        }
        refreshCells()
        void nextTick(refreshCells)
        if (participation.participating) valueTask.schedule()
        lifecycle.update()
      }
      let retainedState: unknown
      let retainedFieldStates: unknown
      let initialState: unknown
      let initialFieldStates: unknown
      let restoringInitial = false
      const resetTask = useNextTickTask(() => {
        if (!mounted || initialState === undefined) return
        pendingValue.value = noPendingPickerValue
        retainedState = initialState
        retainedFieldStates = controlled.value ? undefined : initialFieldStates
        restoringInitial = true
        focusedInputs.clear(); composingInputs.clear()
        if (reconnectTimer !== null) clearTimeout(reconnectTimer)
        reconnectTimer = null; reconnectPending = false
        lifecycle.reconnect()
      })
      const connect = (): void => {
        const requested = requestedPresentation.value
        if (acceptedPresentation !== undefined && acceptedPresentation.value !== requested) {
          const current = dateTimeState.value
          if (current !== undefined) requested?.admitTimes?.('time' in current ? [current.time] : [current.startTime, current.endTime])
          acceptedPresentation.value = requested
        }
        if (!restoringInitial) {
          retainedState = connection.value?.getSnapshot().state ?? retainedState
          retainedFieldStates = connection.value?.getFieldStates?.() ?? retainedFieldStates
        }
        lifecycle.release()
        try { connection.value?.disconnect() } finally { connection.value = undefined }
        // Suspending/disconnecting the old owner can publish its last snapshot.
        // Restore only after that publication, before constructing the new owner.
        if (restoringInitial && retainedState !== undefined) {
          const initial = extractState(kind, retainedState)
          rangeAnchor.value = initial.anchor
          localValue.value = controlled.value ? controlledModel() ?? null : initial.value
          localHighlight.value = controlled.highlighted ? runtimeProps.highlightedValue ?? initial.highlighted : initial.highlighted
          localOpen.value = controlled.open ? runtimeProps.open ?? initial.open : initial.open
          localViewMode.value = initial.viewMode
        }
        const viewMode = localViewMode.value
        const content = elements.get('content'); const grid = elements.get('grid'); const trigger = elements.get('trigger')
        const parts = inline ? null : popupElements()
        const hasPopup = content !== undefined && grid !== undefined && (inline || trigger !== undefined)
        if (!hasPopup && (!fieldFirst || firstPickerInput(elements, kind) === undefined)) return
        const base: Record<string, unknown> = {
          ...(retainedState === undefined ? {} : { defaultState: retainedState }),
          ...(retainedFieldStates === undefined ? {} : { defaultFieldStates: retainedFieldStates }),
          ...(hasPopup ? { root: content, grid } : {}), disabled: flags.value.disabled, readOnly: flags.value.readonly, required: flags.value.required,
          referenceDate: referenceDate.value,
          ...(runtimeProps.label === undefined ? {} : { label: runtimeProps.label }), ...(runtimeProps.policies === undefined ? {} : { policies: runtimeProps.policies }),
          ...(controlled.value ? { value: controlledModel() } : { defaultValue: localValue.value }),
          ...(controlled.highlighted ? { highlightedValue: runtimeProps.highlightedValue } : { defaultHighlightedValue: localHighlight.value }),
          onValueChange: (value: PickerValue) => {
            localValue.value = value
            if (controlled.value && granularity === 'day') pendingValue.value = value
            emit('update:modelValue', value as PickerValueFor<Kind>)
          },
          onHighlightedValueChange: (value: DateValue) => { localHighlight.value = value; emit('update:highlightedValue', value) },
          onUpdate: refresh,
        }
        if (kind !== 'calendar') {
          // Inline surfaces stay in flow: no layer, trigger or positioning.
          if (!inline && layerHost.value !== undefined) base['layerHost'] = layerHost.value
          if (parts !== null) { base['trigger'] = parts.trigger; if (parts.anchor !== undefined) base['anchor'] = parts.anchor }
          Object.assign(base, {
            manageVisibility: false,
            ...(inline ? { position: false, inline: true } : readPositionOptions(runtimeProps)),
          })
          if (controlled.open) base['open'] = runtimeProps.open
          else base['defaultOpen'] = localOpen.value
          base['onOpenChange'] = (value: boolean, { reason }: PopupOpenChangeDetails) => {
            localOpen.value = value
            try { if (reason !== undefined) emit('closeRequest', reason) } finally { emit('update:open', value) }
          }
        }
        if (granularity === 'day' || fieldFirst) {
          Object.assign(base, inputPresentation.value?.options)
          for (const part of inputParts(kind)) {
            const element = elements.get(part)
            if (element !== undefined) base[toDOMInputKey(part)] = element
          }
        }
        connection.value = capability.connect(base)
        if (retainedState === undefined && viewMode !== 'month') connection.value.handleEvent({ type: 'set-view-mode', value: viewMode })
        baselinePending ||= initialState === undefined || restoringInitial
        if (initialState === undefined) {
          initialState = connection.value.getSnapshot().state
          initialFieldStates = connection.value.getFieldStates?.()
        }
        restoringInitial = false
        retainedState = undefined
        retainedFieldStates = undefined
        refreshCells(); refresh()
      }
      let mounted = false
      let connectQueued = false
      const focusedInputs = new Set<PickerInputPart>()
      const composingInputs = shallowReactive(new Set<PickerInputPart>())
      let reconnectPending = false
      let reconnectTimer: ReturnType<typeof setTimeout> | null = null
      const deferredConnect = dateTimeFormat ? shallowRef(0) : undefined
      if (deferredConnect !== undefined) watch(deferredConnect, () => lifecycle.reconnect())
      const hasActiveInput = (): boolean => focusedInputs.size > 0 || composingInputs.size > 0
      const requestConnect = (): void => {
        if (!lifecycle.availability.value) { lifecycle.invalidate(); return }
        if (hasActiveInput()) {
          reconnectPending = true
          return
        }
        lifecycle.reconnect()
      }
      const schedulePendingConnect = (): void => {
        if (hasActiveInput() || !reconnectPending || reconnectTimer !== null) return
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null
          if (!mounted || hasActiveInput()) return
          reconnectPending = false
          if (deferredConnect === undefined) lifecycle.reconnect()
          else deferredConnect.value++
        }, 0)
      }
      const setInputFocused = (part: PickerInputPart, focused: boolean): void => {
        if (!lifecycle.active.value) return
        if (focused) focusedInputs.add(part)
        else focusedInputs.delete(part)
        schedulePendingConnect()
      }
      const setInputComposing = (part: PickerInputPart, composing: boolean): void => {
        if (!lifecycle.active.value) return
        if (composing) composingInputs.add(part)
        else composingInputs.delete(part)
        schedulePendingConnect()
      }
      const scheduleConnect = (): void => {
        if (!mounted || connectQueued) return
        connectQueued = true
        void nextTick(() => {
          connectQueued = false
          if (mounted) requestConnect()
        })
      }
      let popupQueued = false
      const schedulePopup = (): void => {
        if (!mounted || popupQueued) return
        popupQueued = true
        void nextTick(() => {
          popupQueued = false
          if (!mounted) return
          const owner = connection.value
          if (owner?.setPopup === undefined) { requestConnect(); return }
          lifecycle.release()
          owner.setPopup(popupElements())
          refreshCells(); refresh(); lifecycle.update()
        })
      }
      const moveBy = (unit: PickerNavigationUnit, delta: number): void => {
        if (!lifecycle.active.value) return
        const direction = delta < 0 ? -1 : 1
        for (let index = 0; index < Math.abs(delta); index += 1) {
          connection.value?.handleEvent(`${direction < 0 ? 'previous' : 'next'}-${unit}`)
        }
        refresh()
      }
      const selectMonth = (value: CalendarMonthValue): void => {
        if (!lifecycle.active.value) return
        connection.value?.handleEvent(granularity === 'month'
          ? { type: selectionEventType, value: createDateValue(value.year, value.month, 1) }
          : { type: 'select-month', value })
        refresh()
      }
      const selectYear = (value: PickerYearValue): void => {
        if (!lifecycle.active.value) return
        connection.value?.handleEvent({ type: selectionEventType, value: createDateValue(value.year, 1, 1) })
        refresh()
      }
      provide<Context>(key, {
        kind, scope, granularity, inline, state, rangeAnchor, referenceDate, active: lifecycle.active, presentation: lifecycle.presentation, registerPresence: lifecycle.registerPresence,
        get labelledBy() { const value = participation.controlProps.value['aria-labelledby']; return typeof value === 'string' ? value : undefined },
        get label() { return runtimeProps.label },
        highlightedAvailable: computed(() => isCalendarValueAvailable(state.value.highlightedValue, calendarPolicies())),
        weekStartsOn: () => weekSelection ? calendarPolicies()?.weekStartsOn ?? 1 : null,
        dayAvailable: (value) => weekSelection
          ? isCalendarPeriodAvailable(value, { unit: 'week', weekStartsOn: calendarPolicies()?.weekStartsOn ?? 1, policies: calendarPolicies() ?? {} })
          : isCalendarValueAvailable(value, calendarPolicies()),
        periodAvailable, formatInput: (granularity, part, inputValue) => {
          const value = !isEditable(part as PickerInputPart) && controlled.value ? controlledModel() ?? null : inputValue
          return value === null ? initialInputs.value?.[part] ?? ''
            : inputPresentation.value?.formatInput(part, value) ?? capability.formatInput(granularity, part, value)
        },
        inputAttributes: part => inputPresentation.value?.attributes[part] ?? (fieldFirst && granularity !== 'day'
          ? { placeholder: granularity === 'year' ? 'YYYY' : 'YYYY-MM', inputmode: 'numeric' } : undefined),
        isSubmission: part => config.formLayout?.includes(submissionLayout!.value, part) ?? true,
        isEditable,
        readTimeChoices: endpoint => {
          const state = dateTimeState.value
          const composing = (part: PickerInputPart) => composingInputs.has(part)
          if (kind === 'date-time') {
            const snapshot = state as DateTimePickerState | undefined
            const policies = runtimeProps.policies as DateTimePickerOptions['policies']
            return { value: snapshot?.time ?? null, composing: composing('time-input') || composing('date-time-input'), limits: {
              date: snapshot?.value?.date ?? snapshot?.calendar.highlighted ?? localHighlight.value,
              ...(policies?.time?.min === undefined ? {} : { min: policies.time.min }),
              ...(policies?.time?.max === undefined ? {} : { max: policies.time.max }),
              ...(policies?.min === undefined ? {} : { dateTimeMin: policies.min }),
              ...(policies?.max === undefined ? {} : { dateTimeMax: policies.max }),
            } }
          }
          const snapshot = state as DateTimeRangePickerState | undefined
          const policies = runtimeProps.policies as DateTimeRangePickerOptions['policies']
          const target = endpoint ?? 'start', time = target === 'start' ? policies?.startTime : policies?.endTime
          const opposite = target === 'start' ? snapshot?.value?.end : snapshot?.value?.start
          return { value: (target === 'start' ? snapshot?.startTime : snapshot?.endTime) ?? null, composing: composing(`${target}-time-input`), limits: {
            date: snapshot?.value?.[target].date ?? null, endpoint: target,
            ...(opposite === undefined ? {} : { opposite }),
            ...(time?.min === undefined ? {} : { min: time.min }),
            ...(time?.max === undefined ? {} : { max: time.max }),
            ...(policies?.min === undefined ? {} : { dateTimeMin: policies.min }),
            ...(policies?.max === undefined ? {} : { dateTimeMax: policies.max }),
          } }
        },
        selectTime: (value, endpoint) => connection.value?.selectTime?.(value, endpoint) ?? false,
        rebindInputs: scheduleConnect,
        position: computed(() => runtimeProps.position), strategy: computed(() => runtimeProps.strategy),
        register: (part, element) => {
          if (elements.get(part) === element || (element === undefined && !elements.has(part))) return
          if (element === undefined) elements.delete(part); else elements.set(part, element)
          if (fieldFirst && (part === 'anchor' || part === 'content' || part === 'grid' || part === 'trigger')) schedulePopup()
          else scheduleConnect()
        },
        setInputFocused,
        setInputComposing,
        refresh: () => connection.value?.refresh(),
        registerCell: (element, value) => connection.value?.setCellAttributes(element, value),
        calendarPeriodAvailable: (unit, direction) => {
          if (!runtimeProps.browsePeriods) return true
          const { highlightedValue: highlighted, view } = state.value
          const target = findCalendarPeriodTarget({ highlighted, view }, unit, direction, runtimeProps.policies as CalendarPolicies | undefined)
          return target.ok && target.value !== null
        },
        move: (unit, direction) => {
          if (!lifecycle.active.value) return
          if (kind === 'calendar' && runtimeProps.browsePeriods) {
            connection.value?.handleEvent({ type: 'browse-period', unit, direction })
            refresh()
            return
          }
          if (granularity !== 'day' && unit === 'year') {
            connection.value?.handleEvent({
              type: 'navigate-period', unit: granularity,
              direction: direction < 0 ? 'previous-page' : 'next-page', referenceYear: periodReferenceYear,
            })
            refresh()
            return
          }
          moveBy(unit, direction)
        },
        handleGridKey: (event) => {
          if (!lifecycle.active.value) return
          if ((granularity === 'day' && state.value.viewMode !== 'year') || event.altKey || event.ctrlKey || event.metaKey) return
          const highlighted = state.value.highlightedValue
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            event.stopImmediatePropagation()
            if (granularity === 'year') selectYear({ year: highlighted.year })
            else selectMonth({ year: highlighted.year, month: highlighted.month })
            return
          }
          if (granularity !== 'day') {
            const direction = event.key === 'ArrowLeft' ? 'previous' : event.key === 'ArrowRight' ? 'next'
              : event.key === 'ArrowUp' ? 'above' : event.key === 'ArrowDown' ? 'below'
                : event.key === 'PageUp' ? 'previous-page' : event.key === 'PageDown' ? 'next-page'
                  : event.key === 'Home' ? 'start' : event.key === 'End' ? 'end' : null
            if (direction === null) return
            event.preventDefault()
            event.stopImmediatePropagation()
            connection.value?.handleEvent({ type: 'navigate-period', unit: granularity, direction, referenceYear: periodReferenceYear })
            refresh()
            return
          }
          let movement: { readonly unit: PickerNavigationUnit; readonly delta: number }
          if (event.key === 'ArrowLeft') movement = { unit: 'month', delta: -1 }
          else if (event.key === 'ArrowRight') movement = { unit: 'month', delta: 1 }
          else if (event.key === 'ArrowUp') movement = { unit: 'month', delta: -3 }
          else if (event.key === 'ArrowDown') movement = { unit: 'month', delta: 3 }
          else if (event.key === 'PageUp') movement = { unit: 'year', delta: -1 }
          else if (event.key === 'PageDown') movement = { unit: 'year', delta: 1 }
          else if (event.key === 'Home') movement = { unit: 'month', delta: 1 - highlighted.month }
          else if (event.key === 'End') movement = { unit: 'month', delta: 12 - highlighted.month }
          else return
          event.preventDefault()
          event.stopImmediatePropagation()
          if (movement.delta !== 0) moveBy(movement.unit, movement.delta)
        },
        setViewMode: (value) => { if (lifecycle.active.value) { connection.value?.handleEvent({ type: 'set-view-mode', value }); refresh() } },
        selectDate: (value) => {
          if (!lifecycle.active.value) return
          connection.value?.handleEvent({ type: selectionEventType, value })
          refresh()
        },
        selectMonth,
        selectYear,
      })
      onMounted(() => {
        mounted = true
        lifecycle.reconnect()
      })
      onBeforeUnmount(() => {
        mounted = false
        resetTask.cancel()
        initialState = undefined; initialFieldStates = undefined; restoringInitial = false
        retainedState = undefined
        retainedFieldStates = undefined
        connectQueued = false
        if (reconnectTimer !== null) clearTimeout(reconnectTimer)
        reconnectTimer = null
        reconnectPending = false
        focusedInputs.clear()
        composingInputs.clear()
        lifecycle.release()
        try { connection.value?.disconnect() } finally { connection.value = undefined }
      })
      watch(lifecycle.active, active => {
        if (active) { void nextTick(refreshCells); return }
        if (reconnectPending) lifecycle.invalidate()
        if (reconnectTimer !== null) clearTimeout(reconnectTimer)
        reconnectTimer = null; reconnectPending = false
        focusedInputs.clear(); composingInputs.clear()
      }, { flush: 'sync' })
      watch([
        () => flags.value.disabled, () => flags.value.readonly, () => flags.value.required, () => runtimeProps.label, () => runtimeProps.policies,
        ...positionSources(runtimeProps),
        () => !inline ? layerHost.value : undefined,
        () => requestedPresentation.value,
      ], requestConnect)
      watch(referenceDate, (value) => {
        if (
          runtimeProps.highlightedValue === undefined
          && runtimeProps.defaultHighlightedValue === undefined
          && dateOf(runtimeProps.modelValue ?? runtimeProps.defaultValue) === null
        ) localHighlight.value = value
        requestConnect()
      })
      watch([() => runtimeProps.modelValue, () => runtimeProps.open, () => runtimeProps.highlightedValue], (values, previousValues) => {
        lifecycle.prepareModelUpdate()
        if (connection.value === undefined) return
        if (values[0] !== previousValues[0]) pendingValue.value = noPendingPickerValue
        const result = connection.value.syncControlledValues({
          ...(controlled.value ? { value: runtimeProps.modelValue } : {}), ...(kind !== 'calendar' && controlled.open ? { open: runtimeProps.open } : {}),
          ...(controlled.highlighted ? { highlightedValue: runtimeProps.highlightedValue } : {}),
        })
        if (!result.ok) {
          if (dateTimeFormat) unwrap(result)
          throw new TypeError(result.error.message)
        }
        if (acceptedModel !== undefined) acceptedModel.value = runtimeProps.modelValue
        refresh()
      })
      return (): VNodeChild => {
        const children: VNodeChild[] = [slots['default']?.(slotState.value as RootSlotFor<Kind>)]
        if (config.formLayout !== undefined) submissionLayout!.value = config.formLayout.inspect(children)
        const constraintValue = controlled.value && kind !== 'calendar' ? controlledModel() ?? null : state.value.value
        if (compositeConstraint) children.push(h('select', {
          ...constraintAttributes.value, ref: constraint,
          required: flags.value.required,
          disabled: !lifecycle.active.value || flags.value.disabled || flags.value.readonly,
          value: constraintValue === null ? '' : 'selected', tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
          onInvalid: (event: Event) => { event.preventDefault(); focusTarget()?.focus() },
        }, [h('option', { value: '', selected: constraintValue === null }), h('option', { value: 'selected', selected: constraintValue !== null })]))
        return h(Fragment as Component, null, children)
      }
    },
  })
  return component as unknown as PickerRootComponent<Kind>
}

export const PickerTrigger = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerTrigger', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot('PickerTrigger'); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.register('trigger', node instanceof HTMLElement ? node : undefined),
    type: props.as === 'button' ? 'button' : undefined, disabled: root.state.value.disabled,
    'aria-disabled': root.state.value.disabled ? 'true' : undefined, 'aria-haspopup': 'dialog', 'aria-expanded': String(root.state.value.open), 'data-scope': root.scope, 'data-part': 'trigger',
  }), { default: () => slots['default']?.(root.state.value) }) },
})

export const PickerAnchor = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerAnchor', inheritAttrs: false, props: partProps,
  setup(props, { attrs, slots }) { const root = useRoot('PickerAnchor'); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.register('anchor', node instanceof HTMLElement ? node : undefined),
    'data-scope': root.scope, 'data-part': 'anchor',
  }), slots) },
})

export const PickerContent = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerContent', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: PickerContentSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerContent')
    const element = shallowRef<HTMLElement>()
    const state = computed<PickerContentSlotProps>(() => Object.freeze({
      ...withRangeAnchor(root.kind, root.state.value, root.rangeAnchor.value), presentation: root.presentation.value,
    }))
    const open = computed(() => root.inline || root.state.value.open)
    provideHostLayerParent({ element, open, inline: computed(() => root.inline), presentation: root.presentation, active: root.active })
    const present = usePresence(open, element, undefined, root.active)
    onBeforeUnmount(root.registerPresence(present))
    watch(present, async () => { await nextTick(); root.refresh() }, { flush: 'post' })
    return (): VNodeChild => {
      const exiting = !root.inline && !open.value && present.value
      return h(Primitive, mergeProps({ 'aria-labelledby': root.labelledBy }, attrs, {
        as: props.as, asChild: props.asChild,
        elementRef: (node: unknown) => { const content = node instanceof HTMLElement ? node : undefined; element.value = content; root.register('content', content) },
        role: root.inline ? 'group' : 'dialog', 'aria-modal': root.inline ? undefined : 'false', hidden: !root.active.value || (!root.inline && !present.value),
        ...(exiting || !root.active.value ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-scope': root.scope, 'data-part': 'content', 'data-state': root.inline || root.state.value.open ? 'open' : 'closed',
        style: !root.inline && root.position.value ? { position: root.strategy.value } : undefined,
      }), { default: () => slots['default']?.(state.value) })
    }
  },
})

export const PickerPortal = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerPortal', inheritAttrs: false,
  props: {
    to: { type: [String, Object] as PropType<string | HTMLElement>, default: undefined },
    disabled: { type: Boolean, default: false }, defer: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    useRoot('PickerPortal')
    return (): VNodeChild => h(HostPortal as Component, props, slots)
  },
})

export const PickerGrid = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerGrid', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerGrid')
    return (): VNodeChild => {
      const label = root.label ?? attrs['aria-label']
      const grid = getCalendarGridAttributes({
        highlightedAvailable: root.highlightedAvailable.value, disabled: root.state.value.disabled, readOnly: root.state.value.readonly,
        ...(typeof label === 'string' ? { label } : {}),
      })
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.register('grid', node instanceof HTMLElement ? node : undefined),
        role: grid['role'], 'aria-label': grid['aria-label'], 'aria-disabled': grid['aria-disabled'], 'aria-readonly': grid['aria-readonly'],
        // Only day grids have a DOM-owned Tab entry; period grids keep their cells' roving entry.
        ...(root.granularity === 'day' ? { tabindex: grid['tabindex'] } : {}),
        onKeydown: root.handleGridKey, 'data-scope': root.scope, 'data-part': 'grid',
      }), { default: () => slots['default']?.(root.state.value) })
    }
  },
})

export const PickerCell = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerCell', inheritAttrs: false,
  props: { value: { type: Object as PropType<DateValue>, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: PickerCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot('PickerCell'); const state = computed<PickerCellSlotProps>(() => cellState(root.state.value, props.value, root.dayAvailable(props.value), root.referenceDate.value, root.rangeAnchor.value, root.weekStartsOn())); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
    elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.registerCell(node, props.value) },
    disabled: state.value.disabled,
    onClick: (event: MouseEvent) => { event.stopPropagation(); root.selectDate(props.value) },
    // Slot `disabled` already folds the root disabled state and date availability.
    ...getCalendarCellAttributes({ selected: state.value.selected || state.value.inRange, highlighted: state.value.highlighted, disabled: state.value.disabled }),
    'data-sectile-picker-date': formatDateValue(props.value),
    'aria-current': state.value.current ? 'date' : undefined, 'data-current': state.value.current ? '' : undefined,
    'data-scope': root.scope, 'data-part': 'cell', 'data-selected': state.value.selected ? '' : undefined,
    'data-in-range': state.value.inRange ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
    'data-outside-month': state.value.outsideMonth ? '' : undefined,
  }), { default: () => slots['default']?.(state.value) }) },
})

export function createPickerMonthCell(part = 'month-cell', name = 'SectilePickerMonthCell') {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: Object as PropType<CalendarMonthValue>, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerMonthCellSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const state = computed<PickerMonthCellSlotProps>(() => ({
        value: props.value,
        selected: periodContainsEndpoint(root.state.value.value, props.value.year, props.value.month)
          || periodContainsEndpoint(root.rangeAnchor.value, props.value.year, props.value.month),
        inRange: periodInRange(root.state.value.value, { ...props.value, day: 1 }, { ...props.value, day: daysInMonth(props.value.year, props.value.month) }),
        highlighted: root.state.value.highlightedValue.year === props.value.year && root.state.value.highlightedValue.month === props.value.month,
        current: props.value.year === root.referenceDate.value.year && props.value.month === root.referenceDate.value.month,
        disabled: root.state.value.disabled || !root.periodAvailable(props.value),
      }))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: state.value.disabled, tabIndex: state.value.highlighted ? 0 : -1,
        onClick: (event: MouseEvent) => { event.stopPropagation(); if (!state.value.disabled) root.selectMonth(props.value) },
        role: 'gridcell', 'aria-selected': String(state.value.selected || state.value.inRange),
        'aria-disabled': String(state.value.disabled),
        'aria-current': state.value.current ? 'date' : undefined, 'data-current': state.value.current ? '' : undefined,
        'data-sectile-picker-month': `${String(props.value.year).padStart(4, '0')}-${String(props.value.month).padStart(2, '0')}`,
        'data-scope': root.scope, 'data-part': part, 'data-selected': state.value.selected ? '' : undefined,
        'data-in-range': state.value.inRange ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
      }), { default: () => slots['default']?.(state.value) })
    },
  })
}

export function createPickerYearCell(part = 'year-cell', name = 'SectilePickerYearCell') {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: Object as PropType<PickerYearValue>, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerYearCellSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const state = computed<PickerYearCellSlotProps>(() => ({
        value: props.value,
        selected: periodContainsEndpoint(root.state.value.value, props.value.year)
          || periodContainsEndpoint(root.rangeAnchor.value, props.value.year),
        inRange: periodInRange(root.state.value.value, { year: props.value.year, month: 1, day: 1 }, { year: props.value.year, month: 12, day: 31 }),
        highlighted: root.state.value.highlightedValue.year === props.value.year,
        current: props.value.year === root.referenceDate.value.year,
        disabled: root.state.value.disabled || !root.periodAvailable(props.value),
      }))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: state.value.disabled, tabIndex: state.value.highlighted ? 0 : -1,
        onClick: (event: MouseEvent) => { event.stopPropagation(); if (!state.value.disabled) root.selectYear(props.value) },
        role: 'gridcell', 'aria-selected': String(state.value.selected || state.value.inRange),
        'aria-disabled': String(state.value.disabled),
        'aria-current': state.value.current ? 'date' : undefined,
        'data-sectile-picker-year': String(props.value.year),
        'data-scope': root.scope, 'data-part': part, 'data-selected': state.value.selected ? '' : undefined,
        'data-in-range': state.value.inRange ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
        'data-current': state.value.current ? '' : undefined,
      }), { default: () => slots['default']?.(state.value) })
    },
  })
}

export const PickerMonthCell = /* @__PURE__ */ createPickerMonthCell()
export const PickerYearCell = /* @__PURE__ */ createPickerYearCell()

export const dateTimeSubmissionLayout = {
  inspect(children: VNodeChild): number {
    let layout = 0
    visitFormComponents(children, component => { layout |= Number(component['__sectileSubmissionPart']) || 0 })
    return layout
  },
  includes(layout: number, part: PickerInputPart): boolean {
    const bit = part === 'date-input' || part === 'time-input' ? 1
      : part === 'start-date-input' || part === 'start-time-input' ? 2
        : part === 'end-date-input' || part === 'end-time-input' ? 4 : 0
    return (layout & bit) === 0
  },
}

export function createPickerInput(part: PickerInputPart, name: string, type: 'text' | 'hidden' = 'text') {
  return defineComponent({
    name, inheritAttrs: false,
    __sectileSubmissionPart: part === 'date-time-input' ? 1 : part === 'start-date-time-input' ? 2 : part === 'end-date-time-input' ? 4 : 0,
    props: { name: { type: String, default: undefined }, form: { type: String, default: undefined },
      readonly: { type: Boolean, default: false },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false } },
    setup(props, { attrs }) {
      const root = useRoot(name)
      const renderServerValue = inject(ssrContextKey, undefined) !== undefined
      const submissionAttributes = useFormSubmissionProps(pickerSubmission(part, () => null), props)
      const bindMetadata = useFormSubmissionMetadata(['disabled', 'readonly', 'required'])
      const browserOwned = type === 'text' && root.isEditable(part)
      // The DOM picker binds a field (or a display projection) to every visible input; only its date fields take the root label.
      const rootLabelled = type === 'text' && (root.kind === 'date' && part === 'input'
        || root.kind === 'date-time' && (part === 'date-time-input' || part === 'date-input'))
      watch(() => props.readonly, root.rebindInputs)
      return (): VNodeChild => {
        const readOnly = props.readonly || root.state.value.readonly || !browserOwned
        const label = rootLabelled ? root.label : undefined
        return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        ...(renderServerValue ? root.inputAttributes(part) : {}),
        elementRef: (node: unknown) => {
          const element = node instanceof HTMLInputElement ? node : null
          bindMetadata(element); root.register(part, element ?? undefined)
        },
        ...submissionAttributes.value,
        ...(!root.isSubmission(part) && props.name === undefined ? { name: undefined } : {}),
        type, disabled: root.state.value.disabled,
        readOnly,
        ...(type === 'text' ? {
          'aria-disabled': root.state.value.disabled ? 'true' : undefined,
          'aria-readonly': readOnly ? 'true' : undefined,
        } : {}),
        ...(label === undefined ? {} : { 'aria-label': label }),
        required: submissionAttributes.value['required'] === true,
        ...(renderServerValue || !browserOwned
          ? { value: root.formatInput(root.granularity, part, root.state.value.value) }
          : {}),
        onFocus: browserOwned ? () => root.setInputFocused(part, true) : undefined,
        onBlur: browserOwned ? () => root.setInputFocused(part, false) : undefined,
        onCompositionstart: browserOwned ? () => root.setInputComposing(part, true) : undefined,
        onCompositionend: browserOwned ? () => root.setInputComposing(part, false) : undefined,
        'data-scope': root.scope, 'data-part': part,
        }))
      }
    },
  })
}

function isPickerDisplayInput(part: PickerInputPart): boolean {
  return part === 'start-input'
    || part === 'end-input'
    || part === 'start-date-time-input'
    || part === 'end-date-time-input'
}

export function createPickerMove(unit: PickerNavigationUnit, direction: -1 | 1, name: string, part?: string) {
  return defineComponent({
    name, inheritAttrs: false, props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const disabled = computed(() => root.state.value.disabled || (root.kind === 'calendar' && !root.calendarPeriodAvailable(unit, direction)))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: disabled.value, onClick: () => root.move(unit, direction), 'data-scope': root.scope, 'data-part': part ?? `${direction < 0 ? 'previous' : 'next'}-${unit}`,
      }), { default: () => slots['default']?.(root.state.value) })
    },
  })
}

export function createPickerViewTrigger(view: CalendarViewMode, name: string) {
  return defineComponent({
    name, inheritAttrs: false, props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) { const root = useRoot(name); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
      disabled: root.state.value.disabled, onClick: () => root.setViewMode(view), 'aria-pressed': String(root.state.value.viewMode === view),
      'data-scope': root.scope, 'data-part': `${view}-view-trigger`, 'data-state': root.state.value.viewMode === view ? 'active' : 'inactive',
    }), { default: () => slots['default']?.(root.state.value) }) },
  })
}

function useRoot(part: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${part} must be used inside a date picker root.`); return root }
export function usePickerTimeChoices(part: string): Pick<Context, 'kind' | 'state' | 'active' | 'readTimeChoices' | 'selectTime'> {
  return useRoot(part)
}
function firstPickerInput(
  elements: ReadonlyMap<string, HTMLElement>,
  kind: PickerKind,
): HTMLInputElement | null {
  for (const part of inputParts(kind)) {
    const element = elements.get(part)
    if (element instanceof HTMLInputElement) return element
  }
  return null
}
function pickerFormSubmissions(
  elements: ReadonlyMap<string, HTMLElement>,
  kind: PickerKind,
): readonly FormSubmissionRegistration[] {
  const submission = (
    part: PickerInputPart,
  ): FormSubmissionRegistration | null => {
    const element = elements.get(part)
    if (!(element instanceof HTMLInputElement)) return null
    return pickerSubmission(part, () => element)
  }
  if (kind === 'calendar' || kind === 'date') return compactSubmissions(submission('input'))
  if (kind === 'date-range') {
    return compactSubmissions(
      submission('start-input'),
      submission('end-input'),
    )
  }
  if (kind === 'date-time') {
    const combined = submission('date-time-input')
    return combined === null
      ? compactSubmissions(submission('date-input'), submission('time-input'))
      : [combined]
  }
  const combinedStart = submission('start-date-time-input')
  const combinedEnd = submission('end-date-time-input')
  return compactSubmissions(
    combinedStart ?? submission('start-date-input'),
    combinedStart === null ? submission('start-time-input') : null,
    combinedEnd ?? submission('end-date-input'),
    combinedEnd === null ? submission('end-time-input') : null,
  )
}
function pickerSubmission(part: PickerInputPart, element: () => HTMLInputElement | null): FormSubmissionRegistration {
  const relativeName = pickerRelativeName(part)
  return { element, ...(relativeName === undefined ? {} : { relativeName }), capabilities: hiddenInputSubmissionCapabilities }
}
function pickerRelativeName(part: PickerInputPart): string | undefined {
  switch (part) {
    case 'input': case 'date-time-input': return undefined
    case 'date-input': return 'date'
    case 'time-input': return 'time'
    case 'start-input': case 'start-date-time-input': return 'start'
    case 'end-input': case 'end-date-time-input': return 'end'
    case 'start-date-input': return 'start.date'
    case 'start-time-input': return 'start.time'
    case 'end-date-input': return 'end.date'
    case 'end-time-input': return 'end.time'
  }
}
function compactSubmissions(
  ...submissions: readonly (FormSubmissionRegistration | null)[]
): readonly FormSubmissionRegistration[] {
  return submissions.filter((submission): submission is FormSubmissionRegistration => submission !== null)
}
function monthFor(value: DateValue, weekStartsOn?: CalendarPolicies['weekStartsOn']): readonly (readonly DateValue[])[] {
  return createCalendarMonth({ year: value.year, month: value.month }, weekStartsOn)
}
function yearFor(year: number): readonly (readonly CalendarMonthValue[])[] {
  return createCalendarYear(year)
}
function yearsFrom(start: number, pageSize: number): readonly (readonly PickerYearValue[])[] {
  const columns = 4
  return Array.from({ length: Math.ceil(pageSize / columns) }, (_row, rowIndex) =>
    Array.from({ length: columns }, (_column, columnIndex) => Object.freeze({ year: start + rowIndex * columns + columnIndex })),
  )
}
function pageStartContaining(year: number, currentStart: number, pageSize: number): number {
  if (year < currentStart) return currentStart - Math.ceil((currentStart - year) / pageSize) * pageSize
  if (year >= currentStart + pageSize) return currentStart + Math.floor((year - currentStart) / pageSize) * pageSize
  return currentStart
}
interface PeriodPolicies {
  readonly min?: DateValue
  readonly max?: DateValue
  readonly unavailable?: (value: DateValue) => boolean
}
function monthAvailable(value: CalendarMonthValue, policies: PeriodPolicies | undefined): boolean {
  const days = daysInMonth(value.year, value.month)
  for (let day = 1; day <= days; day += 1) {
    if (isCalendarValueAvailable({ year: value.year, month: value.month, day }, policies)) return true
  }
  return false
}
function dateOf(value: PickerValue): DateValue | null { if (value === null) return null; if ('year' in value) return value; if ('date' in value) return value.date; const start = value.start; return 'date' in start ? start.date : start }
function withRangeAnchor(kind: PickerKind, state: PickerRootSlotProps, rangeAnchor: DateValue | null): PickerRootSlotProps {
  if (kind !== 'date-range' && kind !== 'date-time-range') return state
  return Object.freeze({ ...state, rangeAnchor })
}
function extractState(kind: PickerKind, raw: unknown): { value: PickerValue; anchor: DateValue | null; highlighted: DateValue; open: boolean; view: { readonly year: number; readonly month: number }; viewMode: CalendarViewMode } {
  const state = raw as Record<string, unknown>
  if (kind === 'calendar') return { value: state['value'] as PickerValue, anchor: null, highlighted: state['highlighted'] as DateValue, open: true, view: state['view'] as { readonly year: number; readonly month: number }, viewMode: state['viewMode'] as CalendarViewMode }
  if (kind === 'date') return { value: state['value'] as PickerValue, anchor: null, highlighted: state['highlighted'] as DateValue, open: state['open'] as boolean, view: state['view'] as { readonly year: number; readonly month: number }, viewMode: state['viewMode'] as CalendarViewMode }
  const calendar = state['calendar'] as Record<string, unknown>
  return { value: state['value'] as PickerValue, anchor: (state['anchor'] as DateValue | null | undefined) ?? null, highlighted: calendar['highlighted'] as DateValue, open: calendar['open'] as boolean, view: calendar['view'] as { readonly year: number; readonly month: number }, viewMode: calendar['viewMode'] as CalendarViewMode }
}
function cellState(state: PickerRootSlotProps, value: DateValue, available: boolean, referenceDate: DateValue, anchor: DateValue | null, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 | null = null): PickerCellSlotProps {
  if (weekStartsOn !== null) return weekCellState(state, value, available, referenceDate, anchor, weekStartsOn)
  const selectedDate = dateOf(state.value); let selected = selectedDate !== null && compare(selectedDate, value) === 0; let inRange = false
  if (state.value !== null && !('year' in state.value) && !('date' in state.value)) {
    const start = 'date' in state.value.start ? state.value.start.date : state.value.start
    const end = 'date' in state.value.end ? state.value.end.date : state.value.end
    inRange = compare(start, value) <= 0 && compare(value, end) <= 0; selected = compare(start, value) === 0 || compare(end, value) === 0
  }
  selected ||= anchor !== null && compare(anchor, value) === 0
  return { value, selected, inRange, highlighted: compare(state.highlightedValue, value) === 0, current: compare(value, referenceDate) === 0, disabled: state.disabled || !available, outsideMonth: value.month !== state.view.month || value.year !== state.view.year }
}
/** A cell of a week grid: a single value selects the days of its week; a range covers whole weeks and its end weeks are the selected ones. */
function weekCellState(state: PickerRootSlotProps, value: DateValue, available: boolean, referenceDate: DateValue, anchor: DateValue | null, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7): PickerCellSlotProps {
  const details = { unit: 'week', weekStartsOn } as const
  const start = tryCreateDatePeriodStart(value, details)
  const first = start.ok ? start.value : value
  let selected = false; let inRange = false
  const current = state.value
  if (current !== null && 'year' in current) selected = compare(current, first) === 0
  else if (current !== null && 'start' in current && !('date' in current.start)) {
    const range = current as DateRange
    const covered = tryCreateDatePeriodRange(range, details)
    inRange = covered.ok && compare(covered.value.start, value) <= 0 && compare(value, covered.value.end) <= 0
    selected = compare(range.start, first) === 0 || compare(range.end, first) === 0
  }
  selected ||= anchor !== null && compare(anchor, first) === 0
  return { value, selected, inRange, highlighted: compare(state.highlightedValue, value) === 0, current: compare(value, referenceDate) === 0, disabled: state.disabled || !available, outsideMonth: value.month !== state.view.month || value.year !== state.view.year }
}
function isPeriod(date: DateValue | null, year: number, month?: number): boolean {
  return date !== null && date.year === year && (month === undefined || date.month === month)
}
function periodContainsEndpoint(value: PickerValue, year: number, month?: number): boolean {
  return isPeriod(dateOf(value), year, month)
    || (value !== null && 'end' in value && isPeriod(dateOf(value.end), year, month))
}
function periodInRange(value: PickerValue, start: DateValue, end: DateValue): boolean {
  if (value === null || 'year' in value || 'date' in value) return false
  const rangeStart = 'date' in value.start ? value.start.date : value.start
  const rangeEnd = 'date' in value.end ? value.end.date : value.end
  return compare(rangeStart, end) <= 0 && compare(start, rangeEnd) <= 0
}
function inputParts(kind: PickerKind): readonly PickerInputPart[] { return kind === 'calendar' || kind === 'date' ? ['input'] : kind === 'date-range' ? ['start-input', 'end-input'] : kind === 'date-time' ? ['date-time-input', 'date-input', 'time-input'] : ['start-date-time-input', 'end-date-time-input', 'start-date-input', 'end-date-input', 'start-time-input', 'end-time-input'] }
function toDOMInputKey(part: PickerInputPart): string {
  if (part === 'date-time-input') return 'dateTimeInput'
  if (part === 'start-date-time-input') return 'startDateTimeInput'
  if (part === 'end-date-time-input') return 'endDateTimeInput'
  return part.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase())
}
