/** What a kind of picker brings to the root that all of them share: its control, its popup and what its inputs show. */
import type { ComputedRef } from 'vue'
import type { Result } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import type {
  CalendarCellUnit, CalendarGridController, CalendarPolicies, CalendarView, CalendarViewMode, DateValue,
} from '@sectile/dom/temporal/calendar'
import type { DatePickerConnection, DatePickerConnectionOptions, PopupEventCause } from '@sectile/dom/temporal/date-picker'
import type { DateFieldFormat, DateRange } from '@sectile/temporal/date-field'
import type { DateTimeFieldFormat, DateTimeRange, DateTimeValue } from '@sectile/temporal/date-time-field'
import type { TimeChoiceInterval } from '@sectile/temporal/date-time-picker'
import type { TimeFieldPrecision, TimeValue } from '@sectile/temporal/time-field'

export type PickerInputPart =
  | 'input' | 'start-input' | 'end-input'
  | 'date-time-input' | 'date-input' | 'time-input'
  | 'start-date-time-input' | 'end-date-time-input'
  | 'start-date-input' | 'end-date-input' | 'start-time-input' | 'end-time-input'

export type PickerEndpoint = 'start' | 'end'

export type PickerValue = DateValue | DateRange | DateTimeValue | DateTimeRange | null

export type PickerEvent = string | { readonly type: string; readonly [detail: string]: unknown }

/** What a calendar shows. */
export interface PickerCalendarState {
  readonly highlighted: DateValue
  readonly view: CalendarView
  readonly viewMode: CalendarViewMode
  readonly open?: boolean
}

/** The state of any kind. A picker of one date is its calendar itself, and all others have the calendar in a part of its own. */
export interface PickerState extends Partial<PickerCalendarState> {
  readonly value: PickerValue
  /** The first end of a range that is being picked. */
  readonly anchor?: DateValue | null
  readonly time?: TimeValue
  readonly startTime?: TimeValue
  readonly endTime?: TimeValue
  readonly calendar?: PickerCalendarState
}

type PickerResult = Result<RevisionSnapshot<PickerState>, string>

/** A picker, or a calendar of the page. Which value it holds is known to its kind. */
export interface PickerController extends Omit<CalendarGridController, 'configure' | 'getSnapshot' | 'syncControlledValues'> {
  /** The year that the pages of twelve years are made around. */
  readonly referenceYear: number
  getSnapshot(): RevisionSnapshot<PickerState>
  configure(configuration: object, values?: object): PickerResult
  syncControlledValues(values: object): PickerResult
  reset(values?: object): PickerResult
}

/** The connection of the calendar, which writes what the person can see and hear of it. */
export interface PickerConnection {
  getSnapshot(): RevisionSnapshot<PickerState>
  configure(configuration: object, values?: object): PickerResult
  syncControlledValues(values: object): PickerResult
  setCellAttributes(element: HTMLElement, date: DateValue, unit?: CalendarCellUnit): void
  releaseCell(element: HTMLElement): void
  handleEvent(event: PickerEvent, cause?: PopupEventCause): boolean
  focusCurrent(): void
  disconnect(): void
}

export type PickerPopupConnection = PickerConnection & Omit<DatePickerConnection, keyof PickerConnection>

export type PickerPopupOptions = Omit<DatePickerConnectionOptions, 'controller'>

export interface PickerInputOptions {
  readonly input: HTMLInputElement
  /** Lets a person only read this input. The calendar can still change the value. */
  readonly readOnly: boolean
  readonly message: FormControlMessages | undefined
}

export interface PickerInputConnection {
  focusCurrent(): void
  disconnect(): void
}

export interface PickerField {
  /** Whether a person types in the input. Any other only shows the value. */
  readonly editable: boolean
  /** What the input shows. */
  text(): string
  /** What a form reads of it. */
  getSubmittedText(): string
  getAttributes(): Readonly<Record<string, string | undefined>>
  /** Writes the text from then on. Without it, and without the connection of both ends of a range, Vue writes the text. */
  readonly connect?: (options: PickerInputOptions) => PickerInputConnection
}

export interface PickerRangeInputs {
  readonly startInput?: HTMLInputElement
  readonly endInput?: HTMLInputElement
  readonly startReadOnly: boolean
  readonly endReadOnly: boolean
  readonly message: FormControlMessages | undefined
}

export interface PickerStyleProps {
  readonly precision?: TimeFieldPrecision | undefined
  readonly format?: DateFieldFormat | DateTimeFieldFormat | undefined
}

export interface PickerFamilyCapability<Kind extends string, Controller = PickerController> {
  readonly kind: Kind
  readonly create: (options: object) => Result<Controller, string>
  /** Connects the popup. A calendar of the page has none. */
  readonly connect?: (options: PickerPopupOptions & { readonly controller: Controller }) => PickerPopupConnection
  /** What each input of this kind shows. A field of the control is only made once its input asks for it. */
  readonly fields: (controller: Controller) => { readonly [Part in PickerInputPart]?: () => PickerField }
  /** Connects the inputs of a range, which are one field together. */
  readonly connectRange?: (controller: Controller, inputs: PickerRangeInputs) => PickerInputConnection
  /** How the inputs write their texts, as a part of the configuration. It is called while the root is set up. */
  readonly useStyle?: (props: PickerStyleProps) => ComputedRef<object>
  /** The rules of the days that the calendar offers, where the policies of the kind say more than those. */
  readonly calendarPolicies?: (policies: object) => CalendarPolicies | undefined
  /** The times that a person chooses beside the calendar. */
  readonly times?: {
    /** Which of them the policies and the other values leave. */
    interval(state: PickerState, policies: object, endpoint?: PickerEndpoint): TimeChoiceInterval
    choose(value: TimeValue, endpoint?: PickerEndpoint): PickerEvent
  }
}

/** Keeps the types of a kind inside of it, since the shared root handles all kinds alike. */
export function definePickerFamilyCapability<Kind extends string, Options, Controller>(
  capability: Omit<PickerFamilyCapability<Kind, Controller>, 'connect' | 'create'> & {
    create(options: Options): Result<Controller, string>
    connect?(options: PickerPopupOptions & { readonly controller: Controller }): Omit<PickerPopupConnection, keyof PickerConnection>
  },
): PickerFamilyCapability<Kind> {
  return Object.freeze({ ...capability }) as unknown as PickerFamilyCapability<Kind>
}
