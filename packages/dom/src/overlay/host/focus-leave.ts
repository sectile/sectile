/**
 * Reports focus leaving overlays. One set of document listeners, present only while some layer closes on focus leave.
 */
import { isLibraryFocus } from '../focus.js'
import type { DOMLayerManager } from '../layer/manager.js'
import type { CreateOverlayFocusLeave, OverlayFocusContext } from './capability.contracts.js'

const watchers = new WeakMap<DOMLayerManager, FocusWatcher>()

export const createFocusLeave: CreateOverlayFocusLeave = (context) => {
  let release: (() => void) | undefined
  return {
    sync: (enabled) => {
      if (enabled) release ??= watcherOf(context.layers).add(context)
      else { release?.(); release = undefined }
    },
  }
}

/**
 * Asks for the layers that focus left in a move the library made itself; `movedOn` names a layer that is left even
 * though the target still counts as inside it.
 */
export function reportLibraryFocusLeave(layers: DOMLayerManager, movedOn: string, move: FocusMove): void {
  const watcher = watchers.get(layers)
  if (watcher !== undefined) watcher.report(move, movedOn)
}

export interface FocusMove {
  readonly from: Node
  /** Null when the focus left the document. */
  readonly to: Node | null
  readonly event: Event
}

function watcherOf(layers: DOMLayerManager): FocusWatcher {
  let watcher = watchers.get(layers)
  if (watcher === undefined) watchers.set(layers, watcher = new FocusWatcher(layers))
  return watcher
}

class FocusWatcher {
  readonly #layers: DOMLayerManager
  readonly #entries = new Set<OverlayFocusContext>()
  /** Listener counts, because a shadow root keeps its own focus moves from the document. */
  readonly #roots = new Map<Node, number>()
  readonly #seen = new WeakSet<Event>()
  /** A Tab that may carry the focus out of the document, where no target names the move. */
  #tab: KeyboardEvent | undefined
  #pressed = false

  public constructor(layers: DOMLayerManager) { this.#layers = layers }

  public add(entry: OverlayFocusContext): () => void {
    const document = entry.surface.ownerDocument, scope = entry.surface.getRootNode?.()
    // Minimal event hosts may have no document to watch.
    const roots = [document, scope === document ? undefined : scope].filter((root) => root !== undefined)
    this.#entries.add(entry)
    for (const root of roots) this.#listen(root, 1)
    return () => {
      if (!this.#entries.delete(entry)) return
      for (const root of roots) this.#listen(root, -1)
    }
  }

  #listen(root: Node, change: 1 | -1): void {
    const before = this.#roots.get(root) ?? 0, after = before + change
    if (after === 0) this.#roots.delete(root)
    else this.#roots.set(root, after)
    if (before !== 0 && after !== 0) return
    const method = after === 0 ? 'removeEventListener' : 'addEventListener'
    root[method]?.('focusout', this.#focusout as EventListener)
    if (root.nodeType !== 9) return
    root[method]?.('keydown', this.#keydown as EventListener, true)
    root[method]?.('keyup', this.#keyup, true)
    for (const type of ['pointerdown', 'mousedown']) root[method]?.(type, this.#press, true)
    for (const type of ['mouseup', 'click', 'pointercancel']) root[method]?.(type, this.#release, true)
    if (after === 0) { this.#tab = undefined; this.#pressed = false }
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    this.#pressed = false
    this.#tab = event.key === 'Tab' ? event : undefined
  }
  readonly #keyup = (): void => { this.#tab = undefined }
  readonly #press = (): void => { this.#pressed = true; this.#tab = undefined }
  readonly #release = (): void => { this.#pressed = false }

  readonly #focusout = (event: FocusEvent): void => {
    if (this.#seen.has(event)) return
    this.#seen.add(event)
    const tab = this.#tab
    this.#tab = undefined
    // Focus moved by a pointer press belongs to that press, and the library's own moves report themselves.
    if (this.#pressed || isLibraryFocus()) return
    const to = event.relatedTarget as Node | null
    // Without a target and a Tab, the window blurred or the focused element went away.
    if (to === null && (tab === undefined || tab.defaultPrevented)) return
    this.report({ from: (event.composedPath?.()[0] ?? event.target) as Node, to, event: tab ?? event })
  }

  public report(move: FocusMove, movedOn?: string): void {
    const left: string[] = []
    for (const entry of this.#entries) {
      if (entry.layerID === movedOn || (this.#holds(entry, move.from) && (move.to === null || !this.#holds(entry, move.to)))) left.push(entry.layerID)
    }
    if (left.length !== 0) this.#layers.leaveFocus(left, move.event)
  }

  /** The surface, its opener and reference, excluded elements and every layer opened from it. */
  #holds(entry: OverlayFocusContext, node: Node): boolean {
    if (holds(entry.surface, node) || holds(entry.trigger, node) || holds(entry.anchor?.(), node)) return true
    return entry.behavior().interactOutsideExclusions?.some((element) => holds(element, node)) === true
      || this.#layers.getDescendantElements(entry.layerID).some((element) => holds(element, node))
  }
}

function holds(element: Node | undefined, node: Node): boolean {
  if (element === undefined) return false
  for (let current: Node | null = node; current !== null; current = current.parentNode ?? (current as ShadowRoot).host ?? null) {
    if (current === element) return true
  }
  return false
}
