/** A picker before it has elements: the open state that the application is asked about, and what a page knows of the picker. */
import { okResult } from '@sectile/core/result'
import type { RevisionResult } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import type { DateValue } from '@sectile/temporal/date-field'
import type { PickerHost } from '@sectile/temporal/date-picker'
import { ChoiceOpenState, sendChoiceEvent, type ChoiceControllerLink } from '../../choice/choice-popup.js'
import { unsupportedKey } from '../../interaction/keyboard.js'
import { withPageConfiguration, withRequiredPolicy, type PageConfiguration, type PageConfigured } from '../../internal/page-configuration.js'
import type { PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from '../../overlay/open-change.js'
import {
  calendarRulesOf,
  picks,
  toCalendarKey,
  type CalendarGridConfiguration,
  type CalendarGridController,
  type CalendarGridEvent,
  type CalendarKeyInput,
} from './calendar-grid.js'
import { toSegmentKeyEvent } from './segment-input.js'
import type { DOMTemporalResult } from './temporal.result.js'

/** What a page adds to a picker when it creates one. */
export interface PickerPageOptions {
  readonly onOpenChange?: PopupOpenChangeHandler
  /** Asked before an input opens or closes the popup; `cancel` keeps it. A picked value stands. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
}

/** A picker without a screen, as Temporal has it. */
export interface PortablePicker extends Omit<CalendarGridController, 'configuration' | 'multiselectable'> {
  readonly fields: object
  handleEvent(event: CalendarGridEvent, expectedRevision?: number): RevisionResult<unknown, never, TemporalErrorCode>
  handleKeyboardInput(input: CalendarKeyInput, expectedRevision?: number): RevisionResult<unknown, never, TemporalErrorCode>
  preview(event: CalendarGridEvent): DOMTemporalResult<unknown>
}

/** A picker with everything that a page knows of it. `Fields` are its text fields, each created when it is first asked for. */
export type PagePicker<Portable extends PortablePicker, Configuration, Fields> =
  & Omit<Portable, 'configure' | 'fields'>
  & PageConfigured<Configuration, Parameters<Portable['syncControlledValues']>[0], ReturnType<Portable['getSnapshot']>, TemporalErrorCode>
  & { readonly fields: Fields; readonly multiselectable: boolean }

/** Links of the pickers this module created, so a connection reports the input it translates into one. */
const pickerLinks: WeakMap<object, ChoiceControllerLink> = /* @__PURE__ */ new WeakMap()

/** What a connection shares with its picker. A picker of somebody else asks and reports by itself. */
export function linkOfPicker(picker: object): ChoiceControllerLink {
  return pickerLinks.get(picker) ?? { popup: new ChoiceOpenState(undefined, undefined), surface: undefined }
}

/** Adds what a page knows of a picker to the picker. `fieldsOf` gives its fields the parts that a page needs. */
export function createPagePicker<
  Portable extends PortablePicker, Fields extends object, Options extends CalendarGridConfiguration & PickerPageOptions & { readonly referenceDate?: DateValue },
>(
  { onOpenChange, onOpenChangeRequest, ...given }: Options,
  create: (
    options: Omit<Options, keyof PickerPageOptions> & { readonly onOpenChange?: (open: boolean) => void }, host: PickerHost<CalendarKeyInput>,
  ) => DOMTemporalResult<Portable>,
  { multiselectable, fieldsOf }: {
    readonly multiselectable: boolean
    /** `label` reads the name that is in place. */
    readonly fieldsOf: (picker: Portable, label: () => string | undefined) => Fields
  },
): DOMTemporalResult<PagePicker<Portable, Options, Fields>> {
  const options = given as CalendarGridConfiguration & { readonly referenceDate?: DateValue }, page: PageConfiguration<CalendarGridConfiguration> = { current: options }
  const popup = new ChoiceOpenState(undefined, onOpenChangeRequest), { cause } = popup, link: ChoiceControllerLink = { popup, surface: undefined }
  const created = create({
    ...calendarRulesOf(options), ...(onOpenChange && { onOpenChange: (open: boolean) => { onOpenChange(open, cause.told(open)) } }),
  } as unknown as Parameters<typeof create>[0], {
    toKey: toCalendarKey,
    toFieldEvent: toSegmentKeyEvent,
    unsupported: unsupportedKey,
    admit: (open) => link.surface?.admit(open) ?? okResult(undefined),
    keepsOpen: () => popup.held,
  })
  if (!created.ok) return created
  const { value: core } = created
  // An event that a callback sends has a cause of its own, while the application still hears of the one before.
  core.follow(() => { cause.show() })

  const handleEvent: PortablePicker['handleEvent'] = (event, expectedRevision) => {
    const chooses = picks(event)
    return cause.run(undefined, chooses ? 'select' : undefined, () => chooses || event === 'open' || event === 'close' || event === 'toggle'
      ? sendChoiceEvent(link, core, event, { expectedRevision, keepsRefused: chooses, readOpen })
      : core.handleEvent(event, expectedRevision))
  }
  const handleKeyboardInput: PortablePicker['handleKeyboardInput'] = (input, expectedRevision) => {
    const key = toCalendarKey(input), { highlighted, open } = core.getCalendar()
    return cause.run('keyboard', key === 'close' ? 'escape' : undefined, () => {
      if (key === 'select') return handleEvent(core.cellEvent(highlighted), expectedRevision)
      // Temporal tells why it leaves a key alone.
      return key === 'close' && open === true ? handleEvent('close', expectedRevision) : core.handleKeyboardInput(input, expectedRevision)
    })
  }
  const picker = withPageConfiguration({
    ...core,
    configure: (next: CalendarGridConfiguration, values?: object) => core.configure(withRequiredPolicy(next), values),
    fields: fieldsOf(core, () => page.current.label),
    handleEvent,
    handleKeyboardInput,
  }, page, { multiselectable })
  pickerLinks.set(picker, link)
  return { ok: true, value: picker as unknown as PagePicker<Portable, Options, Fields> }
}

/** Whether a picker in this state is open. A picker of a range or of a time has its calendar in a part of its own. */
function readOpen(state: unknown): boolean {
  const { open, calendar } = state as { readonly open?: boolean; readonly calendar?: { readonly open?: boolean } }
  return (calendar?.open ?? open) === true
}
