import type { PopupAnchorPositionedHandler, PositionOptions, PositionRect } from '../position.js';
export { snapshotPositionRect } from './position/position.connection.js';
import type { PopupBehaviorErrorCode, PopupBehaviorOptions, PopupDismissalOptions } from './popup/popup.connection.js';
import { assertPopupWritable, type DOMPopupConnection, type DOMLayerReparentErrorCode, type DOMLayerPresentationListener, type DOMLayerPresentationSubscription, type LayerHostConnection, type LayerHostTransferErrorCode } from './popup/popup.connection.js';
import type { Result } from '@sectile/core';
import type { RevisionSnapshot } from '@sectile/core/revision';
import { assertPositionOptions, snapshotPositionRect, createPosition, manualPositionConnection, type DOMPositionOptions, type PositionConnection } from './position/position.connection.js';

/** Replacement positioning options. Omitted fields use the construction defaults. */
export interface PopupPositionOptions extends PositionOptions {
  readonly position?: boolean;
  /** Omit to retain the reference; null restores the original trigger fallback. */
  readonly anchor?: HTMLElement | null;
  /** Omit to retain the viewport snapshot; null restores live element geometry. */
  readonly anchorRect?: PositionRect | null;
}

interface PositionedPopupOptions extends PositionOptions {
  readonly root: HTMLElement;
  readonly anchor?: HTMLElement;
  readonly anchorRect?: PositionRect;
  readonly trigger?: HTMLElement;
  readonly arrow?: HTMLElement;
  readonly position?: boolean;
  readonly onAnchorPositioned?: PopupAnchorPositionedHandler;
}

export class PositionedPopup<State extends { readonly open: boolean }, Event> implements DOMPopupConnection<State, Event> {
  readonly #popup: DOMPopupConnection<State, Event>;
  #position: PositionConnection;
  readonly #root: HTMLElement;
  #reference: HTMLElement | undefined;
  #anchorRect: PositionRect | undefined;
  readonly #trigger: HTMLElement | undefined;
  readonly #arrow: HTMLElement | undefined;
  readonly #onAnchorPositioned: PopupAnchorPositionedHandler | undefined;
  #pendingAnchor: HTMLElement | undefined;
  #suspended = false;
  #connected = true;

  public constructor(popup: DOMPopupConnection<State, Event>, options: PositionedPopupOptions) {
    this.#popup = popup;
    this.#suspended = !popup.getActive();
    this.#root = options.root;
    this.#trigger = options.trigger;
    this.#reference = options.anchor ?? options.trigger;
    this.#anchorRect = snapshotPositionRect(options.anchorRect);
    this.#arrow = options.arrow;
    this.#onAnchorPositioned = options.onAnchorPositioned;
    this.#position = options.position === false ? manualPositionConnection
      : createPosition(this.#positionOptions(options, this.#reference, this.#anchorRect));
  }

  #positionOptions(options: PopupPositionOptions, reference: HTMLElement | undefined, anchorRect: PositionRect | undefined): DOMPositionOptions {
    return {
      root: this.#root,
      reference,
      anchorRect,
      arrow: this.#arrow,
      side: options.side,
      align: options.align,
      sideOffset: options.sideOffset,
      collisionPadding: typeof options.collisionPadding === 'object' ? {
        ...(options.collisionPadding.top === undefined ? {} : { top: options.collisionPadding.top }),
        ...(options.collisionPadding.right === undefined ? {} : { right: options.collisionPadding.right }),
        ...(options.collisionPadding.bottom === undefined ? {} : { bottom: options.collisionPadding.bottom }),
        ...(options.collisionPadding.left === undefined ? {} : { left: options.collisionPadding.left }),
      } : options.collisionPadding,
      collisionBoundary: options.collisionBoundary,
      avoidCollisions: options.avoidCollisions,
      flip: options.flip,
      shift: options.shift,
      arrowPadding: options.arrowPadding,
      hideWhenDetached: options.hideWhenDetached,
      strategy: options.strategy,
      tracking: options.tracking,
    };
  }

  #notifyAnchorPositioned(reference: HTMLElement): void {
    if (this.#pendingAnchor !== reference) return;
    this.#pendingAnchor = undefined;
    if (this.#canUpdatePosition() && this.#popup.getSnapshot().state.open && !this.#root.hidden
      && this.#root.isConnected && reference.isConnected && reference.getClientRects().length > 0) {
      this.#onAnchorPositioned?.(reference);
    }
  }
  public getSnapshot(): RevisionSnapshot<State> { return this.#popup.getSnapshot(); }
  public getActive(): boolean { return this.#popup.getActive(); }
  public getLayerOrder(): number | null { return this.#popup.getLayerOrder(); }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription { return this.#popup.subscribeLayerPresentation(listener); }
  public completeLayerExit(generation: number): Result<void> {
    assertPopupWritable(this.#root);
    try { return this.#popup.completeLayerExit(generation); }
    finally {
      if (this.#root.hidden && !this.#popup.getSnapshot().state.open) this.#position.disconnect();
    }
  }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> { return this.#popup.syncLayerParent(parent); }
  public syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode> { return this.#popup.syncLayerHost(host); }
  public syncDismissal(options: PopupDismissalOptions): Result<void> { return this.#popup.syncDismissal(options); }
  public syncBehavior(options: PopupBehaviorOptions): Result<void, PopupBehaviorErrorCode> { return this.#popup.syncBehavior(options); }
  public syncDisabled(disabled: boolean): Result<void> { return this.#popup.syncDisabled(disabled); }
  public syncControlledValue(open: boolean): Result<RevisionSnapshot<State>> { return this.#popup.syncControlledValue(open); }
  public handleEvent(event: Event, inputMethod?: import('./popup/popup.connection.js').PopupInputMethod, reason?: import('./popup/popup.connection.js').PopupCloseReason): boolean { return this.#popup.handleEvent(event, inputMethod, reason); }
  public refresh(): void { this.#popup.refresh(); this.updatePosition(); }
  public prepareMove(): void { this.#popup.prepareMove(); }
  public completeMove(restoreFocus = true): void { this.#popup.completeMove(restoreFocus); if (restoreFocus) this.updatePosition(); }
  public suspend(): void { this.#popup.suspend(); }
  public resume(): void { this.#popup.resume(); }
  public suspendResources(): void {
    this.#suspended = true;
    this.#pendingAnchor = undefined;
    this.#position.disconnect();
  }
  public resumeResources(): void { if (this.#connected) { this.#suspended = false; this.updatePosition(); } }
  public disconnect(): void {
    assertPopupWritable(this.#root);
    this.#connected = false;
    this.#pendingAnchor = undefined;
    try { this.#popup.disconnect(); } finally { this.#position.disconnect(); }
  }
  #canUpdatePosition(): boolean { return this.#connected && !this.#suspended && this.#popup.getActive(); }
  public updatePosition(): void {
    if (!this.#canUpdatePosition()) return;
    if (this.#popup.getSnapshot().state.open) {
      this.#position.update();
      return;
    }
    this.#pendingAnchor = undefined;
    // A retained exit keeps its last placement while retirement cancels pending work.
    if (this.#root.hidden) this.#position.disconnect();
    else this.#position.pause();
  }
  public syncPosition(options: PopupPositionOptions): void {
    assertPopupWritable(this.#root);
    assertPositionOptions(options);
    if (options.position !== undefined && typeof options.position !== 'boolean') throw new TypeError('Position opt-out must be boolean.');
    const anchor = options.anchor;
    if (anchor != null && (anchor.nodeType !== 1 || typeof anchor.getBoundingClientRect !== 'function' || anchor.ownerDocument == null)) {
      throw new TypeError('Popup anchor must be an element reference or null.');
    }
    const reference = anchor === null ? this.#trigger : anchor ?? this.#reference;
    const anchorRect = options.anchorRect === undefined ? this.#anchorRect : snapshotPositionRect(options.anchorRect);
    const canUpdate = this.#canUpdatePosition();
    const open = this.#popup.getSnapshot().state.open;
    if (this.#onAnchorPositioned === undefined || !canUpdate || !open || options.position === false) this.#pendingAnchor = undefined;
    else if (reference !== this.#reference) this.#pendingAnchor = reference;
    this.#reference = reference;
    this.#anchorRect = anchorRect;
    if (options.position === false) {
      this.#position.disconnect();
      this.#position = manualPositionConnection;
      return;
    }
    const next = this.#positionOptions(options, reference, anchorRect);
    const notify = reference !== undefined && this.#pendingAnchor === reference
      ? () => this.#notifyAnchorPositioned(reference) : undefined;
    if (this.#position === manualPositionConnection) this.#position = createPosition(next, notify);
    else this.#position.reconfigure(next, notify);
    if (canUpdate) this.#position.update();
  }
}
