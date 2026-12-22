import type { LayerDismissReason, LayerMode } from '@sectile/core/layer-stack'
import { SectileResultError, type Result } from '@sectile/core/result'
import {
  createDOMLayerID,
  getDOMLayerManager,
  type DOMLayerDismissReason,
  type DOMLayerManager,
  type DOMLayerReparentErrorCode,
  type DOMLayerPresentationListener,
  type DOMLayerPresentationSubscription,
  type LayerHostConnection,
} from './manager.js'
export type { DOMLayerReparentErrorCode, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './manager.js'

export interface DOMLayerBindingOptions {
  readonly layerHost?: LayerHostConnection | null
  readonly surface: HTMLElement
  readonly owner?: HTMLElement
  readonly mode?: LayerMode
  readonly dismissOnEscape?: boolean
  readonly dismissOnInteractOutside?: boolean
  /** Also dismisses as an outside interaction when Tab moves focus out of the surface and its owner. */
  readonly dismissOnTabAway?: boolean
  readonly readOpen: () => boolean
  /** `inputMethod` is present when the keyboard, not a pointer, caused an outside interaction. */
  readonly close: (reason: LayerDismissReason | 'ancestor-closed', inputMethod?: 'keyboard') => void
  /** Releases or restores the owner's additional native work. */
  readonly presentation: { suspend(): void; resume(): void }
}

export interface DOMLayerBinding {
  getActive(): boolean
  getLayerOrder(): number | null
  hasEscapeInput(event: KeyboardEvent): boolean
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  suspend(): void
  resume(): void
  sync(): void
  repaintTopLayer(): void
  disconnect(): void
}

export function createDOMLayerBinding(options: DOMLayerBindingOptions): DOMLayerBinding {
  return new ManagedDOMLayerBinding(options)
}

class ManagedDOMLayerBinding implements DOMLayerBinding {
  readonly #options: DOMLayerBindingOptions
  readonly #id = createDOMLayerID()
  readonly #manager: DOMLayerManager
  readonly #pointerdown: (event: PointerEvent) => void
  /** The Tab press whose focus move has not arrived; any other input replaces or clears it. */
  #tab: KeyboardEvent | undefined
  #tabbedAway = false
  readonly #keydown = (event: Event): void => {
    const key = event as KeyboardEvent
    this.#tab = key.key === 'Tab' && !key.altKey && !key.ctrlKey && !key.metaKey ? key : undefined
  }
  readonly #focusout = (event: Event): void => {
    const tab = this.#tab
    this.#tab = undefined
    if (tab === undefined || tab.defaultPrevented || !this.#options.readOpen()) return
    // No related target means Tab left the last focusable element of the document.
    const next = (event as FocusEvent).relatedTarget
    const { surface, owner } = this.#options
    if (contains(surface, next) || (owner !== undefined && contains(owner, next))) return
    this.#tabbedAway = true
    try { this.#manager.dismiss(this.#id, 'interact-outside') }
    finally { this.#tabbedAway = false }
  }
  #registered = false
  #dismissed = false
  #suspended = false
  #disconnected = false
  #stopPresentation: (() => void) | undefined

  public constructor(options: DOMLayerBindingOptions) {
    this.#options = options
    this.#manager = getDOMLayerManager(options.surface)
    this.#manager.assertWritable()
    this.#pointerdown = (event): void => {
      this.#tab = undefined
      if(options.readOpen() && this.#manager.ownsOutsidePointer(this.#id, event) && !contains(options.surface, event.target)
        && (options.owner === undefined || !contains(options.owner, event.target))) this.#manager.dismiss(this.#id, 'interact-outside', event)
    }
    this.#bind()
  }

  /** A completed move removed the surface from the document, which hid its top-layer popover. */
  public repaintTopLayer(): void {
    if (!this.#disconnected) this.#manager.repaintTopLayer()
  }

  public sync(): void {
    if (this.#disconnected) return
    this.#manager.assertWritable()
    const open = this.#options.readOpen()
    if (this.#suspended) { if (!open) this.#dismissed = false; return }
    if (!open) {
      this.#dismissed = false
      if (this.#registered) {
        this.#manager.close(this.#id)
        this.#registered = false
      }
      return
    }
    if (this.#registered || this.#dismissed || this.#options.layerHost === null || this.#options.layerHost?.active === false) return
    const registered = this.#manager.register({
      id: this.#id,
      surface: this.#options.surface,
      owner: this.#options.owner ?? this.#options.surface,
      ...(this.#options.layerHost === undefined || this.#options.layerHost === null ? {} : { layerHost: this.#options.layerHost }),
      layer: {
        id: this.#id,
        mode: this.#options.mode ?? 'non-modal',
        dismissOnEscape: this.#options.dismissOnEscape !== false,
        dismissOnInteractOutside: this.#options.dismissOnInteractOutside === true,
      },
      close: () => {
        this.#registered = false
        this.#dismissed = true
        if (this.#disconnected) return
        let failed = false, failure: unknown
        try { this.#options.close('ancestor-closed') }
        catch (error) { failed = true; failure = error }
        try { if (this.#options.readOpen()) this.#suspendFromLayer() }
        catch (error) { if (!failed) { failed = true; failure = error } }
        if (failed) throw failure
      },
      suspend: () => { this.#suspendFromLayer() },
      requestDismiss: (reason: DOMLayerDismissReason) => {
        // A bound surface never asks to close on focus leave.
        if (reason === 'focus-leave') return false
        let failed = false, failure: unknown
        try { this.#options.close(reason, this.#tabbedAway ? 'keyboard' : undefined) }
        catch (error) { failed = true; failure = error }
        try { if (!this.#options.readOpen() && this.#manager.getOrder(this.#id) !== null) this.#manager.close(this.#id) }
        catch (error) { if (!failed) { failed = true; failure = error } }
        if (failed) throw failure
        return true
      },
    })
    this.#registered = registered && this.getActive() && this.#manager.getOrder(this.#id) !== null
  }

  public getActive(): boolean { return !this.#suspended && !this.#disconnected && this.#options.layerHost !== null && this.#options.layerHost?.active !== false }
  public getLayerOrder(): number | null { return this.#manager.getOrder(this.#id) }
  public hasEscapeInput(event: KeyboardEvent): boolean { return this.#manager.hasEscapeInput(event) }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    const result = this.#manager.subscribePresentation(this.#id, listener)
    if (result.ok) this.#stopPresentation = result.value
    return result
  }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> { return this.#manager.reparent(this.#id, parent) }

  public suspend(): void {
    this.#manager.assertWritable()
    if (!this.getActive()) return
    let failed = false, failure: unknown
    try {
      const result = this.#manager.suspend(this.#id)
      if (!result.ok) throw new SectileResultError(result.error)
    } catch (error) { failed = true; failure = error }
    if (this.#manager.getOrder(this.#id) === null) {
      try { this.#suspendFromLayer() } catch (error) { if (!failed) { failed = true; failure = error } }
    }
    if (failed) throw failure
  }

  #suspendFromLayer(): void {
    if (this.#suspended) return
    this.#suspended = true
    this.#registered = false
    let failed = false, failure: unknown
    try { this.#unbind() } catch (error) { failed = true; failure = error }
    try { this.#options.presentation.suspend() }
    catch (error) { if (!failed) { failed = true; failure = error } }
    if (failed) throw failure
  }

  public resume(): void {
    this.#manager.assertWritable()
    if (this.#disconnected || !this.#suspended) return
    this.#suspended = false
    this.#dismissed = false
    try {
      this.sync()
      if (!this.getActive()) return
      this.#bind()
      this.#options.presentation.resume()
    } catch (error) {
      try { this.suspend() } catch { /* Preserve the initiating admission/effect failure. */ }
      throw error
    }
  }

  public disconnect(): void {
    this.#manager.assertWritable()
    if (this.#disconnected) return
    this.#disconnected = true
    this.#stopPresentation?.(); this.#stopPresentation = undefined
    let failed = false, failure: unknown
    try { if (this.#registered) this.#manager.close(this.#id) }
    catch (error) { failed = true; failure = error }
    try { this.#suspendFromLayer() }
    catch (error) { if (!failed) { failed = true; failure = error } }
    this.#registered = false
    if (failed) throw failure
  }

  #bind(): void {
    this.#manager.setOutsidePointerObserver(this.#pointerdown, this.#options.dismissOnInteractOutside === true)
    if (this.#options.dismissOnTabAway !== true) return
    for (const element of this.#tabElements()) {
      element.addEventListener('keydown', this.#keydown)
      element.addEventListener('focusout', this.#focusout)
    }
  }

  #unbind(): void {
    this.#manager.setOutsidePointerObserver(this.#pointerdown, false)
    this.#tab = undefined
    if (this.#options.dismissOnTabAway !== true) return
    for (const element of this.#tabElements()) {
      element.removeEventListener('keydown', this.#keydown)
      element.removeEventListener('focusout', this.#focusout)
    }
  }

  #tabElements(): readonly HTMLElement[] {
    const { surface, owner } = this.#options
    return owner === undefined || owner === surface ? [surface] : [surface, owner]
  }
}

function contains(root: HTMLElement, target: EventTarget | null): boolean {
  if (target === null) return false
  try {
    return root === target || root.contains(target as Node)
  } catch {
    return false
  }
}
