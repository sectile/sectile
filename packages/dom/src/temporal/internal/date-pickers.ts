/** The pickers of one date and of a range of dates. Days, weeks, months and years differ only in the controller without a screen. */
import type { CalendarDateValue } from '@sectile/temporal/calendar'
import type {
  DatePickerConfiguration,
  DatePickerControlledValues,
  DatePickerControllerOptions,
  DatePickerState,
  PickerHost,
} from '@sectile/temporal/date-picker'
import type { DateRangePickerControlledValues, DateRangePickerControllerOptions, DateRangePickerState } from '@sectile/temporal/date-range-picker'
import type { DraftMessageOptions } from '../../text/draft-validity.js'
import { connectDateField, type DateFieldController } from '../date-field.js'
import { connectDateRangeField, type DateRangeFieldController } from '../date-range-field.js'
import type { CalendarCellDate, CalendarGridController, CalendarGridEvent, CalendarKeyInput, CalendarPageConfiguration } from './calendar-grid.js'
import { dateInput } from './input-kinds.js'
import { createPagePicker, type PagePicker, type PickerPageOptions, type PortablePicker } from './picker-controller.js'
import { connectWholePicker, lazyFields, toPageField, toPageSegment, type PickerSubmission } from './picker-fields.js'
import type { PickerConnection, PickerConnectionOptions } from './picker-popup.js'
import { readEndText } from './range-field.js'
import type { DOMTemporalResult } from './temporal.result.js'

/** What an application can change while a picker is in use. What it leaves out takes its default. */
export interface UnitPickerConfiguration extends DatePickerConfiguration, CalendarPageConfiguration {}

type StartOf<Options> = Omit<Options, keyof DatePickerConfiguration | keyof PickerPageOptions>
export interface SinglePickerControllerOptions extends UnitPickerConfiguration, PickerPageOptions, StartOf<DatePickerControllerOptions> {}
export interface RangePickerControllerOptions extends UnitPickerConfiguration, PickerPageOptions, StartOf<DateRangePickerControllerOptions> {}

/** The text field of a picker, which `connectDateField` connects. */
export interface SinglePickerFields { readonly date: DateFieldController }
/** The two text fields of a picker, which `connectDateRangeField` connects. */
export interface RangePickerFields { readonly range: DateRangeFieldController }

interface PortableSinglePicker extends PortablePicker {
  readonly fields: { readonly date: Omit<DateFieldController, 'configure' | 'syncControlledValues' | 'getSubmittedText'> }
}
interface PortableRangePicker extends PortablePicker {
  readonly fields: { readonly range: Omit<DateRangeFieldController, 'configure' | 'syncControlledValues' | 'getSubmittedText'> }
}

export type SinglePicker<Portable extends PortablePicker> = PagePicker<Portable, UnitPickerConfiguration, SinglePickerFields>
export type RangePicker<Portable extends PortablePicker> = PagePicker<Portable, UnitPickerConfiguration, RangePickerFields>

type Create<Options, Portable> =
  (options: Omit<Options, keyof PickerPageOptions> & { readonly onOpenChange?: (open: boolean) => void }, host: PickerHost<CalendarKeyInput>) => DOMTemporalResult<Portable>

/** `multiselectable` says that a value covers several cells, as a week does. */
export function createSinglePicker<Portable extends PortableSinglePicker>(
  options: SinglePickerControllerOptions, create: Create<SinglePickerControllerOptions, Portable>, multiselectable = false,
): DOMTemporalResult<SinglePicker<Portable>> {
  return createPagePicker<Portable, SinglePickerFields, SinglePickerControllerOptions>(options, create, {
    multiselectable, fieldsOf: ({ fields }, label) => lazyFields<SinglePickerFields>({ date: () => toPageSegment(dateInput, fields.date, { label }) }),
  })
}

export function createRangePicker<Portable extends PortableRangePicker>(
  options: RangePickerControllerOptions, create: Create<RangePickerControllerOptions, Portable>,
): DOMTemporalResult<RangePicker<Portable>> {
  return createPagePicker<Portable, RangePickerFields, RangePickerControllerOptions>(options, create, {
    multiselectable: true,
    fieldsOf: ({ fields }) => lazyFields<RangePickerFields>({ range: () => {
      const { range } = fields
      return toPageField(range, { getSubmittedText: (endpoint: 'start' | 'end') => readEndText(dateInput, range, range.configuration)(endpoint) })
    } }),
  })
}

/** A picker that is created together with the connections of all its elements. */
export type WholePickerOptions<ControllerOptions, Inputs> = ControllerOptions & Inputs & Omit<PickerConnectionOptions<unknown>, 'controller'> & DraftMessageOptions

export interface SinglePickerInputs { readonly input?: HTMLInputElement }
export interface RangePickerInputs { readonly startInput?: HTMLInputElement; readonly endInput?: HTMLInputElement }

export type SinglePickerOptions = WholePickerOptions<SinglePickerControllerOptions, SinglePickerInputs>
export type RangePickerOptions = WholePickerOptions<RangePickerControllerOptions, RangePickerInputs>

export type SinglePickerConnection<Event, Cell extends CalendarCellDate = CalendarDateValue> =
  PickerConnection<DatePickerState, Event, UnitPickerConfiguration, DatePickerControlledValues, Cell>
export type RangePickerConnection<Event, Cell extends CalendarCellDate = CalendarDateValue> =
  PickerConnection<DateRangePickerState, Event, UnitPickerConfiguration, DateRangePickerControlledValues, Cell>

/** The elements of a picker stay with its connection. A controller that holds them would keep them in memory as well. */
export function withoutElements<Options extends Omit<PickerConnectionOptions<unknown>, 'controller'> & DraftMessageOptions>(
  { root: _root, trigger: _trigger, grid: _grid, anchor: _anchor, layerHost: _layerHost, message: _message, onUpdate: _onUpdate, ...options }: Options,
): Omit<Options, 'root' | 'trigger' | 'grid' | 'anchor' | 'layerHost' | 'message' | 'onUpdate'> {
  return options
}

type PickerWith<Fields> = CalendarGridController & { readonly fields: Fields }

export function connectWholeSinglePicker<Event extends CalendarGridEvent, Controller extends PickerWith<SinglePickerFields>>(
  options: SinglePickerOptions, create: (options: SinglePickerControllerOptions) => DOMTemporalResult<Controller>,
): DOMTemporalResult<SinglePickerConnection<Event, CalendarCellDate> & PickerSubmission> {
  const { input, message } = options, { input: _input, ...rules } = withoutElements(options), created = create(rules)
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: connectWholePicker<Event, Controller>({ ...options, controller }, {
    inputs: [input],
    connect: [() => input && connectDateField({ controller: controller.fields.date, input, readOnly: input.readOnly, message })],
  }) as unknown as SinglePickerConnection<Event, CalendarCellDate> & PickerSubmission }
}

export function connectWholeRangePicker<Event extends CalendarGridEvent, Controller extends PickerWith<RangePickerFields>>(
  options: RangePickerOptions, create: (options: RangePickerControllerOptions) => DOMTemporalResult<Controller>,
): DOMTemporalResult<RangePickerConnection<Event, CalendarCellDate> & PickerSubmission> {
  const { startInput, endInput, message } = options, { startInput: _start, endInput: _end, ...rules } = withoutElements(options), created = create(rules)
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: connectWholePicker<Event, Controller>({ ...options, controller }, {
    inputs: [startInput, endInput],
    connect: [() => startInput === undefined && endInput === undefined ? undefined : connectDateRangeField({
      controller: controller.fields.range, startInput, endInput, message,
      startReadOnly: startInput?.readOnly === true, endReadOnly: endInput?.readOnly === true,
    })],
  }) as unknown as RangePickerConnection<Event, CalendarCellDate> & PickerSubmission }
}
