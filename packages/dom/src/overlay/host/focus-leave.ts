/**
 * Reports focus leaving overlays. One set of document listeners, present only while some layer closes on focus leave.
 */
import { isLibraryFocus, noteFocusLeave } from '../focus.js'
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
 * Asks for the layers that focus leaves in a move the browser does not report: one the library made itself, or a Tab
 * that may have nowhere to go. `movedOn` names a layer that is left even though the target still counts as inside it.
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
  /** Layers this Tab has already asked for; the browser's own move with it does not ask again. */
  #asked: readonly string[] = []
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
    if (after === 0) { this.#endTab(); this.#pressed = false }
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    this.#pressed = false
    this.#endTab()
    if (event.key === 'Tab') this.#tab = event
  }
  readonly #keyup = (): void => { this.#endTab() }
  readonly #press = (): void => { this.#pressed = true; this.#endTab() }
  readonly #release = (): void => { this.#pressed = false }

  readonly #focusout = (event: FocusEvent): void => {
    if (this.#seen.has(event)) return
    this.#seen.add(event)
    const tab = this.#tab, asked = tab === undefined ? [] : this.#asked
    this.#endTab()
    // Focus moved by a pointer press belongs to that press, and the library's own moves report themselves.
    if (this.#pressed || isLibraryFocus()) return
    const to = event.relatedTarget as Node | null
    // Without a target and a Tab, the window blurred or the focused element went away.
    if (to === null && (tab === undefined || tab.defaultPrevented)) return
    const left = this.#left({ from: (event.composedPath?.()[0] ?? event.target) as Node, to }).filter((id) => !asked.includes(id))
    if (left.length === 0) return
    noteFocusLeave(event)
    this.#layers.leaveFocus(left, tab ?? event)
  }

  public report(move: FocusMove, movedOn: string): void {
    const left = this.#left(move, movedOn)
    this.#asked = left
    if (left.length !== 0) this.#layers.leaveFocus(left, move.event)
  }

  #endTab(): void { this.#tab = undefined; this.#asked = [] }

  #left(move: Pick<FocusMove, 'from' | 'to'>, movedOn?: string): string[] {
    const left: string[] = []
    for (const entry of this.#entries) {
      if (entry.layerID === movedOn || (this.#holds(entry, move.from) && (move.to === null || !this.#holds(entry, move.to)))) left.push(entry.layerID)
    }
    return left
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
