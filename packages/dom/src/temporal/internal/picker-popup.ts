import { failResult, okResult, type Result } from '@sectile/core/result'
import { createHiddenBinding, type HiddenBinding } from '../../interaction/visibility.js'
import { setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import { createDOMLayerBinding, type DOMLayerBinding, type DOMLayerBindingOptions, type DOMLayerPresentationListener, type DOMLayerPresentationSubscription, type DOMLayerReparentErrorCode } from '../../overlay/layer/binding.js'
import { createPickerPosition, type PickerPositionOptions } from '../../overlay/position/picker.js'
import type { PositionConnection } from '../../overlay/position/position.connection.js'
import { getDatePickerEntry } from './date-picker-cell.js'
import { focusPopupItem } from '../../overlay/focus.js'
import type { OpenChangeCause, PopupCloseReason } from '../../overlay/open-change.js'

/** A chosen day, month, year or range closes a picker as a selection. */
export function pickerCloseReason(event: string | { readonly type: string }): PopupCloseReason | undefined {
  const type = typeof event === 'string' ? event : event.type
  return type === 'select' || type.startsWith('select-') || type === 'commit-range' || type === 'value-committed' ? 'select' : undefined
}

export interface PickerPopupElements {
  readonly root: HTMLElement
  readonly trigger: HTMLElement
  readonly grid: HTMLElement
  readonly anchor?: HTMLElement
}

/** Inline surfaces have no trigger; popup surfaces always do. */
type PickerSurfaceElements = Omit<PickerPopupElements, 'trigger'> & { readonly trigger?: HTMLElement }

type PopupOptions = PickerPositionOptions & {
  readonly layerHost?: DOMLayerBindingOptions['layerHost']
  readonly manageVisibility?: boolean
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly label?: string
  /** Private: the surface is always presented in flow, without a trigger, layer, position or dialog semantics. */
  readonly inline?: boolean
}

interface PopupOwner {
  /** Cause the owner's open-change notification reports; the popup names the input of its native listeners. */
  readonly cause: OpenChangeCause
  readOpen(): boolean
  close(restoreFocus: boolean): void
  trigger(): void
  keydown(event: KeyboardEvent): void
  click(event: MouseEvent): void
  suspend(): void
  resume(): void
}

interface Surface {
  readonly elements: PickerSurfaceElements
  layer?: DOMLayerBinding
  position?: PositionConnection
  hidden?: HiddenBinding
  bound: boolean
}

/** Owns only optional popup resources. Switching surfaces never transfers native text editing. */
export class PickerPopup {
  #surface: Surface | null = null
  #active = true
  #disposed = false
  #generation = 0
  #focusTriggerOnClose = false
  readonly #options: PopupOptions
  readonly #owner: PopupOwner
  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || (event.key === 'Escape' && (this.#options.inline === true || this.#surface?.layer?.hasEscapeInput(event)))) return
    this.#owner.cause.run('keyboard', event.key === 'Escape' ? 'escape' : undefined, () => { this.#owner.keydown(event) })
  }
  // Keyboard activation of a button or cell reports a click without a pointer detail.
  readonly #trigger = (event: MouseEvent): void => {
    this.#owner.cause.run(event.detail > 0 ? 'pointer' : 'keyboard', undefined, () => { this.#owner.trigger() })
  }
  readonly #click = (event: MouseEvent): void => {
    this.#owner.cause.run(event.detail > 0 ? 'pointer' : 'keyboard', undefined, () => { this.#owner.click(event) })
  }

  constructor(options: PopupOptions, owner: PopupOwner) {
    this.#options = options
    this.#owner = owner
    this.#active = options.layerHost !== null && options.layerHost?.active !== false
  }

  get elements(): PickerSurfaceElements | null { return this.#surface?.elements ?? null }
  getActive(): boolean { return !this.#disposed && this.#active && (this.#surface?.layer?.getActive() ?? true) }
  getLayerOrder(): number | null { return this.#surface?.layer?.getLayerOrder() ?? null }
  subscribe(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    return this.#surface?.layer?.subscribeLayerPresentation(listener)
      ?? failResult('transition-rejection', 'dom.layer-inactive', 'No picker popup is attached.')
  }
  reparent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> {
    return this.#surface?.layer?.syncLayerParent(parent) ?? okResult(undefined)
  }

  attach(input: PickerSurfaceElements | null): void {
    const inline = this.#options.inline === true
    const elements = inline && input !== null ? { root: input.root, grid: input.grid } : input
    const current = this.#surface?.elements
    if (this.#disposed || (current?.root === elements?.root && current?.trigger === elements?.trigger &&
      current?.grid === elements?.grid && current?.anchor === elements?.anchor)) return
    this.#detach()
    if (elements === null) return
    const { root, grid, trigger } = elements
    const surface: Surface = { elements, bound: false }
    this.#surface = surface
    try {
      if (inline || trigger === undefined) {
        grid.setAttribute('role', 'grid')
        setInteractionAttributes(grid, this.#options)
        if (this.#options.label !== undefined) grid.setAttribute('aria-label', this.#options.label)
        if (this.getActive()) this.#bind(surface)
        this.refresh()
        return
      }
      if (this.#options.manageVisibility !== false) surface.hidden = createHiddenBinding(root)
      surface.layer = createDOMLayerBinding({
        surface: root, owner: trigger,
        ...(this.#options.layerHost === undefined ? {} : { layerHost: this.#options.layerHost }),
        dismissOnInteractOutside: true, dismissOnTabAway: true, readOpen: this.#owner.readOpen,
        // Each close request decides focus return afresh, dropping one an owner refused earlier.
        close: (reason, inputMethod) => { if (this.#surface === surface) { this.#focusTriggerOnClose = false; this.#owner.cause.runLayerClose(reason, () => { this.#owner.close(reason === 'escape') }, inputMethod) } },
        presentation: {
          suspend: () => {
            if (this.#surface !== surface) return
            this.#active = false
            this.#generation++
            this.#unbind(surface)
            surface.position?.disconnect()
            surface.hidden?.setHidden(true)
            this.#owner.suspend()
          },
          resume: () => {
            if (this.#surface !== surface) return
            this.#active = true
            this.#bind(surface)
            this.#owner.resume()
            this.refresh()
          },
        },
      })
      surface.position = createPickerPosition(root, trigger, elements.anchor === undefined
        ? this.#options : { ...this.#options, anchor: elements.anchor })
      root.setAttribute('role', 'dialog')
      root.setAttribute('aria-modal', 'false')
      grid.setAttribute('role', 'grid')
      setInteractionAttributes(trigger, this.#options, true)
      setInteractionAttributes(grid, this.#options)
      if (this.#options.label !== undefined) grid.setAttribute('aria-label', this.#options.label)
      if (this.getActive()) this.#bind(surface)
      else surface.layer.suspend()
      this.refresh()
    } catch (error) {
      this.#detach()
      throw error
    }
  }

  refresh(): void {
    const surface = this.#surface
    if (surface === null) return
    const open = this.#readOpen()
    const { root, trigger } = surface.elements, focused = root.ownerDocument?.activeElement
    const restoreFocus = !open && this.#focusTriggerOnClose && focused != null && root.contains(focused)
    if (!open) this.#focusTriggerOnClose = false
    trigger?.setAttribute('aria-haspopup', 'dialog')
    trigger?.setAttribute('aria-expanded', String(open))
    surface.hidden?.setHidden(!this.getActive() || !open)
    surface.layer?.sync()
    if (this.getActive()) surface.position?.update()
    if (restoreFocus && this.getActive()) trigger?.focus({ preventScroll: true })
  }

  focusGrid(): void {
    const surface = this.#surface
    if (surface === null) return
    const generation = ++this.#generation
    queueMicrotask(() => {
      if (generation === this.#generation && this.#surface === surface && this.getActive() && this.#readOpen()) {
        const entry = getDatePickerEntry(surface.elements.grid)
        // An inline calendar scrolls the page like any focus; a popup reveals its entry only inside itself.
        if (entry === null) return
        if (this.#options.inline === true) entry.focus()
        else focusPopupItem(entry, surface.elements.root)
      }
    })
  }

  focusTrigger(): void {
    this.#generation++
    // A controlled owner applies the close later; refresh returns focus once it does.
    if (this.#readOpen()) { this.#focusTriggerOnClose = true; return }
    if (this.getActive()) this.elements?.trigger?.focus()
  }

  #readOpen(): boolean { return this.#options.inline === true || this.#owner.readOpen() }

  suspend(): void {
    if (!this.#active) return
    const surface = this.#surface
    if (surface?.layer) surface.layer.suspend()
    else {
      this.#active = false; this.#generation++
      if (surface !== null) this.#unbind(surface)
      this.#owner.suspend()
    }
  }

  resume(): void {
    if (this.#active || this.#disposed) return
    const surface = this.#surface
    if (surface?.layer) surface.layer.resume()
    else {
      this.#active = true
      if (surface !== null) this.#bind(surface)
      this.#owner.resume()
    }
  }

  disconnect(): void {
    if (this.#disposed) return
    this.#disposed = true
    try { this.#detach() } finally { this.#owner.suspend() }
  }

  #detach(): void {
    const old = this.#surface
    if (old === null) return
    this.#surface = null
    this.#generation++
    this.#unbind(old)
    try { old.layer?.disconnect() }
    finally { try { old.position?.disconnect() } finally { old.hidden?.disconnect() } }
  }

  #bind(surface: Surface): void {
    if (surface.bound) return
    const { trigger, grid } = surface.elements
    trigger?.addEventListener('click', this.#trigger)
    grid.addEventListener('keydown', this.#keydown)
    grid.addEventListener('click', this.#click)
    surface.bound = true
  }

  #unbind(surface: Surface): void {
    if (!surface.bound) return
    const { trigger, grid } = surface.elements
    trigger?.removeEventListener('click', this.#trigger)
    grid.removeEventListener('keydown', this.#keydown)
    grid.removeEventListener('click', this.#click)
    surface.bound = false
  }
}

export function pickerPopupElements(options: Partial<PickerPopupElements>): PickerPopupElements | null {
  const { root, grid, trigger, anchor } = options
  return root === undefined || grid === undefined || trigger === undefined ? null
    : { root, grid, trigger, ...(anchor === undefined ? {} : { anchor }) }
}

/** Inline surfaces need only their content root and grid. */
export function pickerSurfaceElements(options: Partial<PickerPopupElements> & { readonly inline?: boolean }): PickerSurfaceElements | null {
  const { root, grid } = options
  return options.inline !== true ? pickerPopupElements(options) : root === undefined || grid === undefined ? null : { root, grid }
}

export function calendarFocusEvent(event: string | { readonly type: string }): boolean {
  if (typeof event !== 'string') {
    return event.type === 'select' || event.type === 'select-date' || event.type === 'select-month'
      || event.type === 'select-year' || event.type === 'navigate-period'
  }
  return event.startsWith('next-') || event.startsWith('previous-') || event === 'start-of-week'
    || event === 'end-of-week' || event === 'select-highlighted'
}
