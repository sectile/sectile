/** The controller behind what only opens and closes: dialogs, popovers, drawers, tooltips and disclosures. */
import type { InteractionStateInput } from './interaction.js'
import type { PopupCommand } from './internal/composites/popup.composite.js'
import { openAfter, type OpenCommand } from './internal/state/open.state.js'
import type { Result } from './shared.js'
import { createValueController, type ValueController, type ValueHost, type ValueMachine } from './value-controller.js'

export interface OpenControllerOptions extends Pick<InteractionStateInput, 'disabled'> {
  /** The open state that the owner holds. A control that is made without it keeps its own. */
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly onOpenChange?: (open: boolean) => void
}

export interface PopupControllerOptions extends OpenControllerOptions {
  /** Runs once the popup is open, for the focus to go into it. */
  readonly onInitialFocus?: () => void
  /** Runs once the popup is closed, for the focus to go back to where it came from. */
  readonly onFocusRestore?: () => void
}

export interface AlertControllerOptions extends PopupControllerOptions {
  /** Runs once the alert is open, for it to be announced. */
  readonly onAnnounce?: () => void
}

export type OpenController<State, Event, Input, Command> = ValueController<State, Event, Input, Command, boolean>
export type OpenHost<State, Event, Input, Command> = ValueHost<State, Event, Input, Command, boolean>

type AlertCommand = PopupCommand | { readonly type: 'announce-alert' }

interface OpenMachine<State, Event, Command>
  extends Pick<ValueMachine<State, Event, Command, boolean>, 'name' | 'create' | 'apply' | 'toEvent' | 'report'>,
    Partial<Pick<ValueMachine<State, Event, Command, boolean>, 'intent'>> {}

/** The event that opens or closes. */
export function setOpen(open: boolean): { readonly type: 'set-open'; readonly open: boolean } {
  return { type: 'set-open', open }
}

export function createOpenController<
  State extends { readonly open: boolean }, Event, Command extends OpenCommand | AlertCommand, Input,
>(
  machine: OpenMachine<State, Event, Command>,
  options: OpenControllerOptions & InteractionStateInput,
  host: OpenHost<State, Event, Input, Command>,
): Result<OpenController<State, Event, Input, Command>> {
  return createValueController<State, Event, Command, Input, boolean>({
    ...machine,
    read: (state) => state.open,
    fits: (command, open) => command.type === 'open-changed'
      ? command.open === open
      : open === (command.type !== 'request-focus-restore'),
    // What is open can be closed even once it is disabled, so that nobody is kept in it.
    intent: machine.intent ?? ((event, state) => openAfter(state.open, event) === false ? 'configure' : 'navigate'),
  }, {
    value: options.open,
    defaultValue: options.defaultOpen ?? false,
    onChange: (open) => { options.onOpenChange?.(open) },
    interaction: options,
  }, host)
}

/** A popup that takes the focus when it opens and gives it back when it closes. */
export function createPopupController<State extends { readonly open: boolean }, Event, Command extends AlertCommand, Input>(
  machine: Omit<OpenMachine<State, Event, Command>, 'report'>,
  options: AlertControllerOptions,
  host: OpenHost<State, Event, Input, Command>,
): Result<OpenController<State, Event, Input, Command>> {
  return createOpenController({
    ...machine,
    report: ({ type }) => {
      if (type === 'request-initial-focus') options.onInitialFocus?.()
      else if (type === 'request-focus-restore') options.onFocusRestore?.()
      else options.onAnnounce?.()
    },
  }, options, host)
}
