/** The popup of a picker: the grid of its calendar in a dialog that a trigger opens. */
import { attemptAll } from '@sectile/core/adapter-runtime'
import type { CalendarDateValue } from '@sectile/temporal/calendar'
import {
  choicePopupLayer,
  createChoicePopupHost,
  revealControl,
  type ChoiceControllerLink,
  type ChoicePopupFamily,
  type ChoicePopupLayer,
  type ChoicePopupOptions,
  type ChoiceSurfaceLink,
} from '../../choice/choice-popup.js'
import { createDisabledOwner, projectAccessibleLabel, writeAttributes } from '../../interaction/interaction.attributes.js'
import { focusElement, focusPopupItem } from '../../overlay/focus.js'
import { switchablePlacement, type AnchoredPopupHost } from '../../overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from '../../overlay/host/capability.contracts.js'
import type { PopupEventCause } from '../../overlay/open-change.js'
import type { AnchorElement } from '../../internal/anchor-element.js'
import {
  DOMCalendarGrid,
  type CalendarCellDate,
  type CalendarGridConnection,
  type CalendarGridController,
  type CalendarGridEvent,
  type CalendarGridOptions,
} from './calendar-grid.js'
import { linkOfPicker } from './picker-controller.js'

/** The elements of the popup. */
export interface PickerPopupElements {
  /** The dialog that holds the grid. */
  readonly root: HTMLElement
  readonly trigger: AnchorElement
  readonly grid: HTMLElement
  /** What the popup is placed against, such as the whole field. Default is the trigger. */
  readonly anchor?: AnchorElement
}

export interface PickerConnectionOptions<Controller> extends ChoicePopupOptions, PickerPopupElements, CalendarGridOptions<Controller> {}

/** Layer, placement and focus of a popup, beside what every calendar has. */
export interface PickerConnection<State, Event, Configuration, Values, Cell extends CalendarCellDate = CalendarDateValue>
  extends Omit<CalendarGridConnection<State, Event, Configuration, Values, Cell>, 'handleEvent'>, ChoicePopupLayer, PlacementSwitchable {
  /** `cause` names what is behind a change of the open state; without one it is programmatic. */
  handleEvent(event: Event | 'open' | 'close' | 'toggle', cause?: PopupEventCause): boolean
  /** Hands over a focus request that the popup has not carried out yet, for the connection that replaces it. */
  takeFocusRequest(): boolean
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

class DOMPickerPopup<Controller extends CalendarGridController, Event extends CalendarGridEvent> extends DOMCalendarGrid<Controller, Event> {
  public readonly host: AnchoredPopupHost
  readonly #root: HTMLElement
  readonly #trigger: AnchorElement
  readonly #anchor: AnchorElement
  readonly #link: ChoiceControllerLink
  readonly #surface: ChoiceSurfaceLink
  readonly #disableTrigger: (disabled: boolean) => void
  /** Whether the elements show an open popup. */
  #open: boolean
  /** False while the layer of the popup is retired. */
  #awake: boolean

  public constructor({ controller, grid, onUpdate, root, trigger, anchor, ...options }: PickerConnectionOptions<Controller>) {
    super({ controller, grid, ...(onUpdate && { onUpdate }) })
    const link = linkOfPicker(controller), { layerHost, manageVisibility } = options
    this.#root = root
    this.#trigger = trigger
    this.#anchor = anchor ?? trigger
    this.#link = link
    this.#open = this.#readOpen()
    this.#awake = layerHost?.active !== false
    this.#disableTrigger = createDisabledOwner(trigger)
    this.host = createChoicePopupHost({ surface: root, trigger, anchor, layerHost, manageVisibility: manageVisibility !== false }, options)
    this.#surface = { getActive: () => this.isActive, admit: (open) => this.host.admit(open) }
    link.popup.trigger = trigger
    link.surface = this.#surface
    this.connect()
  }

  protected override start(): void {
    const family: ChoicePopupFamily = {
      readOpen: () => this.#readOpen(),
      revision: () => this.controller.getSnapshot().revision,
      getActive: () => this.isActive,
      close: (cause) => { this.handleEvent('close', cause) },
      forceClose: () => { this.handleEvent('close') },
    }
    // Another placement, such as a sheet, can make the dialog modal later.
    writeAttributes(this.#root, { role: 'dialog', 'aria-modal': 'false' })
    this.project()
    this.host.connect({
      ...this.#link.popup.port(family, this.host),
      focusTarget: () => this.entry() ?? undefined,
      positioned: () => { this.settleFocus() },
      suspend: () => { this.#sleep() },
      resume: () => { this.#wake() },
    })
    if (this.#awake) this.bind()
    else this.host.suspend()
  }

  protected override get isActive(): boolean { return this.isConnected && this.#awake && this.host.getActive() }
  protected override get acceptsFocus(): boolean { return this.isActive && this.#open && this.host.acceptsFocus() }

  #readOpen(): boolean { return this.controller.getCalendar().open === true }

  public override handleEvent(event: Event | 'open' | 'close' | 'toggle', cause?: PopupEventCause): boolean {
    const handle = (): ReturnType<CalendarGridController['handleEvent']> => this.controller.handleEvent(event)
    return this.isConnected && this.send(event as Event, {}, cause === undefined ? handle
      : () => this.#link.popup.input(cause.event, cause.inputMethod, cause.reason, handle)).ok
  }

  public takeFocusRequest(): boolean {
    const pending = this.awaitsFocus
    this.dropFocus()
    return pending
  }

  public override refresh(): void {
    super.refresh()
    if (this.isConnected && this.#open) this.host.update()
  }

  public override disconnect(): void {
    if (!this.isConnected) return
    if (this.#link.surface === this.#surface) { this.#link.surface = undefined; this.#link.popup.trigger = undefined }
    attemptAll((attempt) => {
      attempt(() => { super.disconnect() })
      attempt(() => {
        this.#trigger.setAttribute('aria-expanded', 'false')
        this.#disableTrigger(false)
      })
      attempt(() => { this.host.disconnect() })
    })
  }

  protected override bind(): void {
    super.bind()
    this.listeners.add(this.#trigger, 'click', this.#press)
  }

  /** Keyboard activation of a cell reports a click without a pointer detail. */
  protected override during<Outcome>(event: UIEvent, step: () => Outcome): Outcome {
    return this.#link.popup.input(event, event.type === 'click' && event.detail > 0 ? 'pointer' : 'keyboard', undefined, step)
  }

  protected override show(): void {
    const previous = this.#open, open = this.#open = this.#readOpen()
    super.show()
    if (open !== previous) this.host.reconcile(previous)
    else if (open) this.host.update()
    if (open && !previous) this.requestFocus(true)
    else if (!open) this.dropFocus()
  }

  protected override project(): void {
    super.project()
    // A dialog needs a name; one its author gave stays.
    projectAccessibleLabel(this.#root, LABELS, () => this.controller.configuration.label)
    writeAttributes(this.#trigger, { 'aria-haspopup': 'dialog', 'aria-expanded': String(this.#open) })
    this.#disableTrigger(this.controller.getInteraction().disabled)
  }

  protected override settleFocus(): void {
    // A popup that went out of view with its control is not placed, and cannot take the focus, until the control is back.
    if (this.awaitsFocus && this.isActive) revealControl(this.#root, this.#anchor)
    super.settleFocus()
  }

  protected override focusEntry(entry: HTMLElement, reveals: boolean): void {
    if (reveals) focusPopupItem(entry, this.#root)
    else focusElement(entry)
  }

  readonly #press = (event: MouseEvent): void => {
    if (event.defaultPrevented) return
    this.#link.popup.press(event, () => { this.send('toggle' as Event) })
  }

  #sleep(): void {
    if (!this.#awake) return
    this.#awake = false
    this.dropFocus()
    this.listeners.remove()
    this.tell()
  }

  #wake(): void {
    if (!this.isConnected) return
    this.#awake = true
    this.#open = this.#readOpen()
    this.bind()
    this.project()
    this.tell()
  }
}

/** Connects a picker to the elements of its popup. */
export function connectPickerPopup<Event extends CalendarGridEvent, Controller extends CalendarGridController>(
  options: PickerConnectionOptions<Controller>,
): DOMPickerPopup<Controller, Event> & ChoicePopupLayer & PlacementSwitchable {
  const picker = new DOMPickerPopup<Controller, Event>(options), { host } = picker
  return Object.assign(picker, choicePopupLayer(host), switchablePlacement(() => host))
}
