import type { TabularColumnID, TabularColumnMoveTarget } from '@sectile/tabular'
import { focusedElementOf } from '../../internal/focus-loss.js'
import { REORDER_SHORTCUTS } from '../../internal/reorder-shortcuts.js'
import type { TabularDOMColumnReorderOptions } from '../tabular.contracts.js'
import type { ColumnDrag } from './column-drag.js'
import type { ColumnPartitions } from './column-layout.js'
import { type BindingScope, bindEvent } from './scope.js'

export type ColumnMoveRequest = TabularColumnMoveTarget | 'previous' | 'next'

export interface ColumnReorderHost {
  readonly root: HTMLElement
  readonly scope: BindingScope
  partitions(): ColumnPartitions
  /** Dispatches the profile event `move-column`; true when Tabular accepted it. */
  move(columnID: TabularColumnID, target: ColumnMoveRequest): boolean
  /** Whether Tabular would accept a pointer drop of the column at `target`; it changes nothing. */
  allows(columnID: TabularColumnID, target: DropRequest): boolean
}

/** A pointer drop in the column's own region: before a neighbour, or at the end of its sibling group. */
export type DropRequest = 'end' | { readonly before: TabularColumnID }

interface ReorderItem {
  readonly element: HTMLElement
  readonly label: string | undefined
}

const CONTROLS = 'button,[role="button"],[role="menu"],[role="separator"],[popover],[hidden]'

/** The header's own text, without the text of the buttons, menus and handles inside it. */
function headingText(header: HTMLElement): string {
  const walker = header.ownerDocument.createTreeWalker(header, 4)
  let text = ''
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement
    if (parent !== null && parent.closest(CONTROLS) !== null && header.contains(parent.closest(CONTROLS))) continue
    text += node.textContent ?? ''
  }
  return text.replace(/\s+/g, ' ').trim()
}

const TEXT_ENTRY ='input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'

/** The pointer part, once a table with a header that can move has fetched it. */
let loadedDrag: typeof ColumnDrag | undefined

/**
 * Pointer and keyboard reordering of column headers. The keyboard is a header listener, so a move never leaves the
 * header the person is on, and works as soon as the header is bound. The pointer drag is fetched by the first
 * header that is bound, so a table whose columns stay in place does not carry it. One drag exists while any header
 * is bound; the last release disconnects it.
 */
export class ColumnReorder {
  readonly #host: ColumnReorderHost
  readonly #items = new Map<TabularColumnID, ReorderItem>()
  #drag: ColumnDrag | null = null

  public constructor(host: ColumnReorderHost) { this.#host = host }

  /** The name a move of this column announces, from the binding's label or the header's text. */
  public labelOf(columnID: TabularColumnID): string | null {
    const item = this.#items.get(columnID)
    if (item === undefined) return null
    const label = item.label ?? headingText(item.element)
    return label === '' ? null : label
  }

  public bind(element: HTMLElement, options: TabularDOMColumnReorderOptions): () => void {
    const { scope } = this.#host
    if (!scope.active) return () => {}
    const { columnID } = options
    this.#items.set(columnID, { element, label: options.label })
    element.setAttribute('aria-keyshortcuts', REORDER_SHORTCUTS.column)
    // The keyboard moves a column from its header, so the header takes focus unless the page already placed it in the tab order.
    const focusable = element.hasAttribute('tabindex')
    if (!focusable) element.tabIndex = 0
    if (this.#drag !== null) this.#drag.add(element, columnID)
    else if (loadedDrag !== undefined) this.#connect(loadedDrag)
    else void this.#load()
    const removeKey = bindEvent(scope, element, 'keydown', (event) => this.#keydown(event, element, columnID))
    return scope.retain(() => {
      removeKey()
      if (!focusable) element.removeAttribute('tabindex')
      if (this.#items.get(columnID)?.element === element) this.#items.delete(columnID)
      this.#drag?.remove(element)
      element.removeAttribute('aria-keyshortcuts')
      if (this.#items.size === 0) this.#close()
    })
  }

  /** Writes the accepted column order back to the drag connection. */
  public sync(): void { this.#drag?.sync() }

  public dispose(): void {
    this.#items.clear()
    this.#close()
  }

  async #load(): Promise<void> {
    loadedDrag ??= (await import('./column-drag.js')).ColumnDrag
    // The headers may have gone in the meantime, and each of them asked for the drag.
    if (this.#drag === null && this.#items.size > 0 && this.#host.scope.active) this.#connect(loadedDrag)
  }

  #connect(Drag: typeof ColumnDrag): void {
    const { root, scope, partitions, move, allows } = this.#host
    this.#drag = new Drag({
      root, scope, partitions, move, allows,
      direction: () => this.#direction(),
      headerOf: (columnID) => this.#items.get(columnID)?.element ?? null,
      headers: () => Array.from(this.#items, ([columnID, { element }]) => [columnID, element] as const),
    })
  }

  #close(): void {
    this.#drag?.disconnect()
    this.#drag = null
  }

  #direction(): 'ltr' | 'rtl' {
    const view = this.#host.root.ownerDocument.defaultView
    return view?.getComputedStyle(this.#host.root).direction === 'rtl' ? 'rtl' : 'ltr'
  }

  #keydown(event: KeyboardEvent, element: HTMLElement, columnID: TabularColumnID): void {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || event.isComposing) return
    if ((event.target as Element | null)?.matches?.(TEXT_ENTRY) === true) return
    const rtl = this.#direction() === 'rtl'
    const target: ColumnMoveRequest | null = event.key === 'ArrowLeft' ? (rtl ? 'next' : 'previous')
      : event.key === 'ArrowRight' ? (rtl ? 'previous' : 'next')
        : event.key === 'Home' ? 'start' : event.key === 'End' ? 'end' : null
    if (target === null) return
    event.preventDefault()
    const focused = focusedElementOf(element)
    if (!this.#host.move(columnID, target) || focused === null) return
    // Moving a header can detach and reinsert it, which drops focus; the person stays where they were.
    queueMicrotask(() => {
      if (this.#host.scope.active && focused.isConnected && focusedElementOf(focused) !== focused) (focused as HTMLElement).focus({ preventScroll: true })
    })
  }
}
