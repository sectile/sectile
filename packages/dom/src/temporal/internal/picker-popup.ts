/**
 * The popup of a date picker: its fields keep their text, listeners and composition while the popup comes and goes, and
 * focus moves into the calendar grid. An inline calendar uses the same grid without a layer.
 */
import type { Result } from '@sectile/core/result'
import { attachedPopupLayer, ChoiceOpenState, revealControl, type ChoicePopupFamily, type ChoicePopupLayer, type ChoicePopupOptions, type ChoiceSurfaceLink, type createChoicePopupHost } from '../../choice/choice-popup.js'
import { createDisabledOwner, setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import { ConnectionListeners } from '../../internal/connection-listeners.js'
import { focusElement, focusPopupItem } from '../../overlay/focus.js'
import { switchablePlacement, type AnchoredPopupHost } from '../../overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from '../../overlay/host/capability.contracts.js'
import type { LayerCloseReason, PopupEventCause, PopupOpenChangeRequestHandler } from '../../overlay/open-change.js'
import { getDatePickerEntry } from './date-picker-cell.js'
import { gridHasFocus, movesGridFocus, picksShownDay } from './calendar-grid-input.js'
import type { DOMTemporalResult } from './temporal.result.js'

type PickerEvent = string | { readonly type: string }

// A chosen day, month, year or range closes a picker as a selection.
export function pickerCloseReason(event: PickerEvent): LayerCloseReason | undefined {
  const type = typeof event === 'string' ? event : event.type
  return type === 'select' || type.startsWith('select-') || type === 'commit-range' || type === 'value-committed' ? 'select' : undefined
}

export interface PickerPopupElements {
  readonly root: HTMLElement
  readonly trigger: HTMLElement
  readonly grid: HTMLElement
  /** The element the popup is placed against, such as the whole field. Default is the trigger. */
  readonly anchor?: HTMLElement
}

/** Dismissal, placement and popup elements every date picker takes. */
export interface PickerPopupOptions extends ChoicePopupOptions, Partial<PickerPopupElements> {
  /** Asked before an input opens or closes the popup; `cancel` keeps it. A chosen value stands. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
}

export interface PickerPopupAttachOptions extends ChoicePopupOptions {
  /** Focuses the grid of an open popup, as a picker does that takes over the focus request of another. */
  readonly focusGrid?: boolean
}

/** Layer, placement and portal-move methods of a picker; layer work fails while no popup is attached. */
export interface PickerPopupLayer extends ChoicePopupLayer, PlacementSwitchable {
  /** Attaches or releases the popup; fields and the open state stay. `options` replaces the popup options it was made with. */
  setPopup(elements: PickerPopupElements | null, options?: PickerPopupAttachOptions): void
  /** Withdraws a grid focus the open popup still waits for, and reports whether there was one. */
  takeFocusRequest(): boolean
}

// Inline surfaces have no trigger; popup surfaces always do.
type PickerSurfaceElements = Omit<PickerPopupElements, 'trigger'> & { readonly trigger?: HTMLElement }

type PopupOptions = PickerPopupOptions & {
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly label?: string
  // Private: the surface is always presented in flow, without a trigger, layer, position or dialog semantics.
  readonly inline?: boolean
}

// Makes the host of a picker popup. A calendar that is always part of the page passes none and carries no overlay code.
export type PickerHostFactory = typeof createChoicePopupHost

interface PickerOwner extends Omit<ChoicePopupFamily, 'disabled'> {
  readonly createHost: PickerHostFactory | undefined
  // Several cells of the grid can be selected at once.
  readonly multiselectable?: boolean | undefined
  keydown(event: KeyboardEvent): void
  click(event: MouseEvent): void
  toggle(): void
  suspend(): void
  resume(): void
}

// What one event of a picker does, for `PickerPopup.handle`.
interface PickerEventSteps {
  // The open state the event would lead to; undefined when it is rejected.
  readonly openAfter: () => boolean | undefined
  readonly apply: () => { readonly ok: false } | { readonly ok: true; readonly commands: readonly { readonly type: string; readonly open?: boolean }[] }
  // Projects and publishes the accepted state.
  readonly project: () => void
}

interface Surface {
  readonly elements: PickerSurfaceElements
  host: AnchoredPopupHost | undefined
  disableTrigger?: (disabled: boolean) => void
  open: boolean
  bound: boolean
}

// The open state of a picker, made before its controller, and the surface that admits it to a layer.
export class PickerOpenState extends ChoiceOpenState {
  public surface: ChoiceSurfaceLink | undefined
  // Checks layer capacity before the state that needs the layer is accepted.
  public admit<State>(state: DOMTemporalResult<State>, readOpen: (state: State) => boolean): DOMTemporalResult<State> {
    if (!state.ok) return state
    const admitted = this.surface?.admit(readOpen(state.value))
    return admitted === undefined || admitted.ok ? state : admitted
  }
}

// Owns only optional popup resources. Switching surfaces never transfers native text editing.
export class PickerPopup {
  #surface: Surface | null = null
  #active = true
  #disposed = false
  #generation = 0
  #focusPending = false
  #focusQueued = false
  // Whether the focused entry is also brought into view.
  #reveal = false
  #gridInput = false
  readonly #options: PopupOptions
  readonly #state: PickerOpenState
  readonly #owner: PickerOwner
  readonly #family: ChoicePopupFamily
  // The host owns Escape for the whole popup, and an inline calendar has nothing to close.
  readonly #listeners = new ConnectionListeners()
  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || event.key === 'Escape') return
    this.#state.input(event, 'keyboard', undefined, () => { this.#fromGrid(() => { this.#owner.keydown(event) }) })
  }
  readonly #trigger = (event: MouseEvent): void => { this.#state.press(event, () => { this.#owner.toggle() }) }
  // Keyboard activation of a cell reports a click without a pointer detail.
  readonly #click = (event: MouseEvent): void => {
    this.#state.input(event, event.detail > 0 ? 'pointer' : 'keyboard', undefined, () => { this.#fromGrid(() => { this.#owner.click(event) }) })
  }

  constructor(options: PopupOptions, state: PickerOpenState, owner: PickerOwner) {
    this.#options = options
    this.#state = state
    this.#owner = owner
    this.#family = {
      readOpen: () => owner.readOpen(), revision: () => owner.revision(), getActive: () => owner.getActive(),
      close: (cause) => { owner.close(cause) }, forceClose: () => { owner.forceClose() },
    }
    this.#active = options.layerHost?.active !== false
    state.surface = {
      getActive: () => this.getActive(),
      admit: (open): Result<void> => {
        const host = this.#surface?.host
        host?.clearAdmission()
        return host?.admit(open) ?? { ok: true, value: undefined }
      },
    }
  }

  get elements(): PickerSurfaceElements | null { return this.#surface?.elements ?? null }
  // Whether the grid holds focus, or the event being handled came from it.
  get #gridFocused(): boolean {
    const grid = this.#surface?.elements.grid
    return this.#gridInput || (grid !== undefined && gridHasFocus(grid))
  }
  getActive(): boolean { return !this.#disposed && this.#active && (this.#surface?.host?.getActive() ?? true) }

  // The methods the picker connection offers for its popup.
  layer(): Omit<PickerPopupLayer, 'getActive' | 'setPopup' | 'suspend' | 'resume'> {
    return {
      ...attachedPopupLayer(() => this.#surface?.host),
      ...switchablePlacement(() => this.#surface?.host),
      takeFocusRequest: () => {
        const pending = this.#focusPending
        this.#focusPending = false
        return pending
      },
    }
  }

  // Applies an event, asking first when it would change the open state. A chosen value stands when that change is
  // refused. The accepted state is projected inside the change, so that the host sees why it closed.
  handle(event: PickerEvent, cause: PopupEventCause | undefined, { openAfter, apply, project }: PickerEventSteps): boolean {
    const chosen = pickerCloseReason(event)
    return this.#state.cause.run(cause?.inputMethod, cause?.reason ?? chosen, () => {
      const run = (): boolean => {
        const gridFocused = this.#gridFocused
        const result = apply()
        if (!result.ok) return false
        project()
        const { commands } = result
        if (this.getActive() && (commands.some(command => command.type === 'open-changed' && command.open === true)
          || movesGridFocus(event, { highlightChanged: commands.some(command => command.type === 'highlight-changed'), gridFocused }))) this.focusGrid(!picksShownDay(event))
        return true
      }
      const { inline, disabled, readOnly } = this.#options
      // A read-only picker opens and closes like any other, and refuses to choose. A disabled one only closes.
      if (inline === true || (disabled === true && event !== 'close') || (readOnly === true && chosen !== undefined)
        || (chosen === undefined && event !== 'open' && event !== 'close' && event !== 'toggle')) return run()
      const open = openAfter()
      return open === undefined || open === this.#owner.readOpen() ? run()
        : this.#state.change(this.#family, open, { cause, apply: run, keepsRefused: chosen !== undefined })
    })
  }

  attach(input: PickerSurfaceElements | null, options: PickerPopupAttachOptions = this.#options): void {
    const inline = this.#options.inline === true
    const elements = inline && input !== null ? { root: input.root, grid: input.grid } : input
    const current = this.#surface?.elements
    if (this.#disposed || (current?.root === elements?.root && current?.trigger === elements?.trigger &&
      current?.grid === elements?.grid && current?.anchor === elements?.anchor)) return
    this.#detach()
    if (elements === null) return
    if (options.focusGrid === true) { this.#focusPending = true; this.#reveal = true }
    const { root, grid, trigger } = elements
    const surface: Surface = { elements, host: undefined, open: this.#readOpen(), bound: false }
    this.#surface = surface
    try {
      this.#projectGrid(grid)
      if (!inline && trigger !== undefined) {
        root.setAttribute('role', 'dialog')
        root.setAttribute('aria-modal', 'false')
        // A dialog needs a name; one its author gave stays.
        if (this.#options.label !== undefined && !root.hasAttribute?.('aria-labelledby') && !root.hasAttribute?.('aria-label')) {
          root.setAttribute('aria-label', this.#options.label)
        }
        surface.disableTrigger = createDisabledOwner(trigger)
        surface.disableTrigger(this.#options.disabled === true)
        this.#state.trigger = trigger
        this.#connect(surface, trigger, options)
      }
      if (this.getActive()) this.#bind(surface)
      this.refresh()
      if (this.#focusPending) this.#scheduleFocus()
    } catch (error) {
      try { this.#detach() } catch { /* Preserve the attachment failure. */ }
      throw error
    }
  }

  #connect(surface: Surface, trigger: HTMLElement, options: ChoicePopupOptions): void {
    const { root, anchor } = surface.elements
    const host = this.#owner.createHost?.({
      surface: root, trigger, anchor, layerHost: options.layerHost, manageVisibility: options.manageVisibility !== false,
    }, options)
    if (host === undefined) return
    surface.host = host
    host.connect({
      ...this.#state.port(this.#family, host),
      focusTarget: () => getDatePickerEntry(surface.elements.grid) ?? undefined,
      positioned: () => { if (this.#surface === surface) this.#focusEntry() },
      suspend: () => {
        if (this.#surface !== surface || !this.#active) return
        this.#active = false
        this.#dropFocus()
        this.#unbind(surface)
        this.#owner.suspend()
      },
      resume: () => {
        if (this.#surface !== surface) return
        this.#active = true
        surface.open = this.#readOpen()
        this.#bind(surface)
        this.#owner.resume()
        this.refresh()
      },
    })
    if (!this.#active) host.suspend()
  }

  // Shows an accepted change of the open state, or places an open popup again after its content changed.
  refresh(): void {
    const open = this.#readOpen(), surface = this.#surface
    if (!open) this.#focusPending = false
    if (surface === null) return
    const { trigger } = surface.elements, previous = surface.open
    surface.open = open
    trigger?.setAttribute('aria-haspopup', 'dialog')
    trigger?.setAttribute('aria-expanded', String(open))
    if (open !== previous) surface.host?.reconcile(previous)
    else if (open) surface.host?.update()
  }

  // Focuses the entry of the grid once the popup is attached and placed.
  focusGrid(reveal = true): void {
    this.#reveal = reveal || (this.#focusPending && this.#reveal)
    this.#focusPending = true
    this.#scheduleFocus()
  }

  #scheduleFocus(): void {
    if (this.#focusQueued) return
    this.#focusQueued = true
    const generation = this.#generation
    // Renderers project the cells of a new month within the same task.
    queueMicrotask(() => {
      if (generation !== this.#generation) return
      this.#focusQueued = false
      const elements = this.#surface?.elements
      if (elements?.trigger !== undefined) revealControl(elements.root, elements.anchor ?? elements.trigger)
      this.#focusEntry()
    })
  }

  #focusEntry(): void {
    if (!this.#focusPending) return
    if (!this.getActive() || !this.#readOpen()) { this.#focusPending = false; return }
    const surface = this.#surface
    if (surface === null) return
    const { root, grid } = surface.elements, inline = this.#options.inline === true
    // Placing the popup may already have focused the entry.
    if (surface.host?.acceptsFocus() === false || !this.#focusPending) return
    const entry = getDatePickerEntry(grid)
    if (entry === null) return
    this.#focusPending = false
    // An inline calendar scrolls the page like any focus; a popup reveals its entry only inside itself.
    if (!this.#reveal) focusElement(entry)
    else if (inline) entry.focus()
    else focusPopupItem(entry, root)
  }

  #dropFocus(): void {
    this.#generation++
    this.#focusQueued = false
    this.#focusPending = false
  }

  #readOpen(): boolean { return this.#options.inline === true || this.#owner.readOpen() }

  suspend(): void {
    if (!this.#active) return
    const surface = this.#surface
    if (surface?.host !== undefined) { surface.host.suspend(); return }
    this.#active = false
    this.#dropFocus()
    if (surface !== null) this.#unbind(surface)
    this.#owner.suspend()
  }

  resume(): void {
    if (this.#active || this.#disposed) return
    const surface = this.#surface
    if (surface?.host !== undefined) { surface.host.resume(); return }
    this.#active = true
    if (surface !== null) this.#bind(surface)
    this.#owner.resume()
  }

  disconnect(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#dropFocus()
    this.#state.surface = undefined
    try { this.#detach() } finally { this.#owner.suspend() }
  }

  #detach(): void {
    const old = this.#surface
    if (old === null) return
    this.#surface = null
    // A requested focus waits for the next surface of a popup that stays open.
    this.#generation++
    this.#focusQueued = false
    this.#unbind(old)
    old.elements.trigger?.setAttribute('aria-expanded', 'false')
    old.disableTrigger?.(false)
    old.host?.disconnect()
  }

  #fromGrid(run: () => void): void {
    const previous = this.#gridInput
    this.#gridInput = true
    try { run() } finally { this.#gridInput = previous }
  }

  #projectGrid(grid: HTMLElement): void {
    grid.setAttribute('role', 'grid')
    setInteractionAttributes(grid, this.#options, false, true)
    if (this.#owner.multiselectable === true) grid.setAttribute('aria-multiselectable', 'true')
    if (this.#options.label !== undefined) grid.setAttribute('aria-label', this.#options.label)
  }

  #bind(surface: Surface): void {
    if (surface.bound) return
    const { trigger, grid } = surface.elements
    this.#listeners.add(trigger, 'click', this.#trigger)
    this.#listeners.add(grid, 'keydown', this.#keydown)
    this.#listeners.add(grid, 'click', this.#click)
    surface.bound = true
  }

  #unbind(surface: Surface): void {
    if (!surface.bound) return
    this.#listeners.remove()
    surface.bound = false
  }
}

export function pickerPopupElements(options: Partial<PickerPopupElements>): PickerPopupElements | null {
  const { root, grid, trigger, anchor } = options
  return root === undefined || grid === undefined || trigger === undefined ? null
    : { root, grid, trigger, ...(anchor === undefined ? {} : { anchor }) }
}

// Inline surfaces need only their content root and grid.
export function pickerSurfaceElements(options: Partial<PickerPopupElements> & { readonly inline?: boolean }): PickerSurfaceElements | null {
  const { root, grid } = options
  return options.inline !== true ? pickerPopupElements(options) : root === undefined || grid === undefined ? null : { root, grid }
}
