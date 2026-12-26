import type { TabularColumnID, TabularColumnMoveTarget } from '@sectile/tabular'
import { createReorder, getReorderItemAttributes, type ReorderInteractionChange, type SequenceReorderConnection } from '../../reorder.js'
import { focusedElementOf } from '../../internal/focus-loss.js'
import type { TabularDOMColumnReorderOptions } from '../tabular.contracts.js'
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

const SHORTCUTS = String(getReorderItemAttributes({ columns: true, column: true })['aria-keyshortcuts'])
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

/**
 * The lifted column of a pointer drag. Its header and cells follow the pointer through `--sectile-reorder-dx` on
 * each of them and are marked `data-reorder-lifted`; the columns the gap passes are marked `data-reorder-shift` with the
 * physical side they move to, by `--sectile-reorder-size`, the lifted column's width. The marks are the whole
 * projection: a style sheet turns them into movement, and a move writes only the lifted elements.
 */
interface Lift {
  readonly sourceID: TabularColumnID
  readonly size: number
  readonly minimum: number
  readonly maximum: number
  /** The header row, which moves with what scrolls, and where it and the root were. */
  readonly row: Element
  readonly rowLeft: number
  readonly rootLeft: number
  originX: number | null
  gap: string
  marked: HTMLElement[]
  shifted: HTMLElement[]
}

/** Where a header was when a column was lifted. A pinned one stays in view, so scrolling does not move it. */
interface Place {
  readonly rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number }
  readonly scrolls: boolean
}

/**
 * Pointer and keyboard reordering of column headers. The pointer drag is the Sequence reorder
 * connection in its controlled form, so it only proposes: Tabular decides, and the order it accepts is
 * written back with `sync`. The keyboard is a header listener, so a move never leaves the header the
 * person is on. One connection exists while any header is bound; the last release disconnects it.
 */
export class ColumnReorder {
  readonly #host: ColumnReorderHost
  readonly #items = new Map<TabularColumnID, ReorderItem>()
  #connection: SequenceReorderConnection<TabularColumnID> | null = null
  #direction: 'ltr' | 'rtl' = 'ltr'
  #ids: readonly TabularColumnID[] = []
  #source: HTMLElement | null = null
  #target: HTMLElement | null = null
  #releaseCapture: (() => void) | null = null
  #lift: Lift | null = null
  #places: Map<HTMLElement, Place> | null = null
  #clearing = 0
  #admitted: { readonly partitions: ColumnPartitions; readonly columnID: TabularColumnID; readonly beforeID: TabularColumnID | null; readonly allowed: boolean } | null = null

  public constructor(host: ColumnReorderHost) { this.#host = host }

  public direction(): 'ltr' | 'rtl' {
    const view = this.#host.root.ownerDocument.defaultView
    return view?.getComputedStyle(this.#host.root).direction === 'rtl' ? 'rtl' : 'ltr'
  }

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
    element.setAttribute('aria-keyshortcuts', SHORTCUTS)
    // The keyboard moves a column from its header, so the header takes focus unless the page already placed it in the tab order.
    const focusable = element.hasAttribute('tabindex')
    if (!focusable) element.tabIndex = 0
    this.#ensure()
    this.#connection?.setItemAttributes(element, columnID)
    const removeKey = bindEvent(scope, element, 'keydown', (event) => this.#keydown(event, element, columnID))
    return scope.retain(() => {
      removeKey()
      if (!focusable) element.removeAttribute('tabindex')
      if (this.#items.get(columnID)?.element === element) this.#items.delete(columnID)
      this.#connection?.removeItem(element)
      element.removeAttribute('aria-keyshortcuts')
      if (this.#items.size === 0) this.#close()
    })
  }

  /** Writes the accepted column order back to the drag connection. */
  public sync(): void {
    if (this.#connection === null) return
    const ids = this.#visible()
    if (ids.length === this.#ids.length && ids.every((id, index) => id === this.#ids[index])) return
    this.#ids = ids
    this.#connection.syncOrder(ids)
  }

  public dispose(): void {
    this.#items.clear()
    this.#close()
  }

  #visible(): readonly TabularColumnID[] {
    const { start, center, end } = this.#host.partitions()
    return [...start, ...center, ...end]
  }

  #ensure(): void {
    const direction = this.direction()
    if (this.#connection !== null && direction === this.#direction) return
    this.#closeConnection()
    this.#direction = direction
    this.#ids = this.#visible()
    const { root, scope } = this.#host
    this.#connection = createReorder<TabularColumnID>({
      root,
      ids: this.#ids,
      orientation: 'horizontal',
      direction,
      controlled: true,
      semantics: 'none',
      activationDistance: 4,
      // The columns move aside while one is dragged; the gap is chosen against where they would be without it.
      itemRect: (element) => {
        const place = this.#places?.get(element)
        if (place === undefined) return element.getBoundingClientRect()
        const scrolled = this.#scrolled(element)
        return scrolled === 0 ? place.rect : { ...place.rect, left: place.rect.left + scrolled }
      },
      onInteractionChange: (change) => this.#interaction(change),
    })
    for (const [columnID, item] of this.#items) this.#connection.setItemAttributes(item.element, columnID)
    // A reading direction that changed since the last drag is noticed before the press reaches the connection.
    const check = (): void => { if (this.direction() !== this.#direction) this.#ensure() }
    root.addEventListener('pointerdown', check, true)
    this.#releaseCapture = scope.retain(() => root.removeEventListener('pointerdown', check, true))
  }

  #close(): void {
    this.#closeConnection()
    this.#direction = 'ltr'
  }

  #closeConnection(): void {
    this.#mark(null, null)
    this.#clearLift()
    this.#releaseCapture?.()
    this.#releaseCapture = null
    this.#connection?.disconnect()
    this.#connection = null
  }

  /**
   * Projects a drag on the headers: the source carries `data-reorder-source` with the input that started it, the
   * header at the gap carries `data-reorder-drop` (`before` or `after`), and `data-reorder-drop-allowed="false"`
   * when Tabular would refuse the move there. The root carries `data-reorder-active` for the whole drag.
   */
  #mark(source: HTMLElement | null, target: HTMLElement | null, drop?: 'before' | 'after', allowed = true): void {
    if (this.#source !== source) {
      this.#source?.removeAttribute('data-reorder-source')
      source?.setAttribute('data-reorder-source', 'pointer')
      this.#source = source
      if (source === null) { this.#admitted = null; this.#host.root.removeAttribute('data-reorder-active') }
      else this.#host.root.setAttribute('data-reorder-active', '')
    }
    if (this.#target !== target) {
      this.#target?.removeAttribute('data-reorder-drop')
      this.#target?.removeAttribute('data-reorder-drop-allowed')
    }
    this.#target = target
    if (target === null) return
    if (drop !== undefined && target.getAttribute('data-reorder-drop') !== drop) target.setAttribute('data-reorder-drop', drop)
    if (allowed) target.removeAttribute('data-reorder-drop-allowed')
    else if (target.getAttribute('data-reorder-drop-allowed') !== 'false') target.setAttribute('data-reorder-drop-allowed', 'false')
  }

  #interaction(change: ReorderInteractionChange<TabularColumnID>): void {
    const { interaction } = change
    const source = interaction.sourceID === null ? null : this.#items.get(interaction.sourceID)?.element ?? null
    if (change.type === 'commit') {
      this.#mark(null, null)
      // The header listener owns the keyboard, so only a pointer drop becomes a move here.
      if (interaction.input === 'pointer' && interaction.sourceID !== null && interaction.allowed) this.#drop(interaction.sourceID, interaction.target?.beforeID ?? null)
      this.#releaseLift()
      return
    }
    if (change.type === 'cancel' || change.type === 'end' || source === null) { this.#mark(null, null); this.#releaseLift(); return }
    if (change.type === 'start') {
      this.#mark(source, null)
      this.#clearLift()
      if (interaction.input === 'pointer') this.#raise(interaction.sourceID!, interaction.clientPoint, source)
      return
    }
    const before = interaction.target?.beforeID ?? null
    const ids = this.#ids
    const anchor = before !== null ? before : ids[ids.length - 1] ?? null
    const element = anchor === null || anchor === interaction.sourceID ? null : this.#items.get(anchor)?.element ?? null
    const allowed = interaction.allowed && this.#admits(interaction.sourceID!, before)
    // The lift measures the table, so it comes before the marks that restyle it.
    if (interaction.input === 'pointer') this.#raise(interaction.sourceID!, interaction.clientPoint, source)
    this.#mark(source, element, before !== null ? 'before' : 'after', allowed)
    if (interaction.input === 'pointer') this.#shift(interaction.sourceID!, before, allowed)
  }

  /** How far a header has scrolled since the column was lifted. */
  #scrolled(header: HTMLElement): number {
    const lift = this.#lift
    return lift !== null && this.#places?.get(header)?.scrolls === true ? lift.row.getBoundingClientRect().left - lift.rowLeft : 0
  }

  #columnElements(columnID: TabularColumnID): HTMLElement[] {
    const header = this.#items.get(columnID)?.element
    const cells = this.#host.root.querySelectorAll<HTMLElement>(`[data-part="cell"][data-column-id="${columnID.replace(/["\\]/g, '\\$&')}"]`)
    return header === undefined ? Array.from(cells) : [header, ...Array.from(cells)]
  }

  /** Lifts the dragged column: it follows the pointer, kept inside the root. */
  #raise(columnID: TabularColumnID, point: { readonly x: number } | null, header: HTMLElement): void {
    const { root } = this.#host
    let lift = this.#lift
    if (lift === null) {
      const rect = header.getBoundingClientRect()
      const bounds = root.getBoundingClientRect()
      const row = header.parentElement ?? root
      const view = root.ownerDocument.defaultView
      this.#places = new Map()
      for (const { element } of this.#items.values()) {
        const { left, top, width, height } = element.getBoundingClientRect()
        this.#places.set(element, { rect: { left, top, width, height }, scrolls: view?.getComputedStyle(element).position !== 'sticky' })
      }
      lift = {
        sourceID: columnID, size: rect.width, minimum: bounds.left - rect.left, maximum: bounds.right - rect.right,
        row, rowLeft: row.getBoundingClientRect().left, rootLeft: bounds.left,
        originX: null, gap: '', marked: this.#columnElements(columnID), shifted: [],
      }
      for (const element of lift.marked) element.setAttribute('data-reorder-lifted', '')
      root.style.setProperty('--sectile-reorder-size', `${rect.width}px`)
      this.#lift = lift
    }
    if (point === null) return
    lift.originX ??= point.x
    // The column keeps to the pointer while the table scrolls under it, and to the table, which may itself be what scrolls.
    const moved = root.getBoundingClientRect().left - lift.rootLeft
    const offset = Math.min(Math.max(point.x - lift.originX, lift.minimum + moved), lift.maximum + moved) - this.#scrolled(header)
    // The offset changes on every move. On the root it would restyle every cell of the table, not only this column's.
    for (const element of lift.marked) element.style.setProperty('--sectile-reorder-dx', `${offset}px`)
  }

  /** Opens the gap: the columns between the lifted one and the gap move aside by its width. */
  #shift(columnID: TabularColumnID, beforeID: TabularColumnID | null, allowed: boolean): void {
    const lift = this.#lift
    if (lift === null) return
    const ids = this.#ids
    const from = ids.indexOf(columnID)
    const to = beforeID === null ? ids.length : ids.indexOf(beforeID)
    const key = allowed && from >= 0 && to >= 0 ? `${from}:${to}` : ''
    if (key === lift.gap) return
    lift.gap = key
    for (const element of lift.shifted) element.removeAttribute('data-reorder-shift')
    lift.shifted = []
    if (key === '') return
    const rtl = this.#direction === 'rtl'
    const mark = (index: number, side: 'left' | 'right'): void => {
      for (const element of this.#columnElements(ids[index]!)) {
        element.setAttribute('data-reorder-shift', side)
        lift.shifted.push(element)
      }
    }
    if (to > from + 1) for (let index = from + 1; index < to; index += 1) mark(index, rtl ? 'right' : 'left')
    else if (to < from) for (let index = to; index < from; index += 1) mark(index, rtl ? 'left' : 'right')
  }

  /** Removes the lift at once. */
  #clearLift(): void {
    const lift = this.#lift
    if (this.#clearing !== 0) { this.#host.root.ownerDocument.defaultView?.cancelAnimationFrame(this.#clearing); this.#clearing = 0 }
    this.#places = null
    if (lift === null) return
    this.#lift = null
    for (const element of lift.marked) {
      element.removeAttribute('data-reorder-lifted')
      element.style.removeProperty('--sectile-reorder-dx')
    }
    for (const element of lift.shifted) element.removeAttribute('data-reorder-shift')
    this.#host.root.style.removeProperty('--sectile-reorder-size')
  }

  /**
   * Removes the lift after the drop is rendered: the accepted order is in the document by the next frame, so the
   * columns go from their moved places to their new ones without being painted at the old ones in between.
   */
  #releaseLift(): void {
    if (this.#lift === null || this.#clearing !== 0) return
    const view = this.#host.root.ownerDocument.defaultView
    if (view === null) { this.#clearLift(); return }
    this.#clearing = view.requestAnimationFrame(() => { this.#clearing = 0; this.#clearLift() })
  }

  /**
   * A drop is a gap in the flat order; it means the column's own region only where the neighbour after the gap is
   * in it. A gap in an earlier region has no request.
   */
  #request(columnID: TabularColumnID, beforeID: TabularColumnID | null): DropRequest | null {
    if (beforeID === null) return 'end'
    const { start, center, end } = this.#host.partitions()
    const regions = [start, center, end]
    const regionOf = (id: TabularColumnID): number => regions.findIndex((ids) => ids.includes(id))
    const own = regionOf(columnID)
    const next = regionOf(beforeID)
    return next === own ? { before: beforeID } : next > own ? 'end' : null
  }

  /** Whether Tabular accepts the drop; it is asked once per gap and column order. */
  #admits(columnID: TabularColumnID, beforeID: TabularColumnID | null): boolean {
    const partitions = this.#host.partitions()
    const held = this.#admitted
    if (held !== null && held.partitions === partitions && held.columnID === columnID && held.beforeID === beforeID) return held.allowed
    const request = this.#request(columnID, beforeID)
    const allowed = request !== null && this.#host.allows(columnID, request)
    this.#admitted = { partitions, columnID, beforeID, allowed }
    return allowed
  }

  #drop(columnID: TabularColumnID, beforeID: TabularColumnID | null): void {
    const request = this.#request(columnID, beforeID)
    if (request !== null) this.#host.move(columnID, request)
  }

  #keydown(event: KeyboardEvent, element: HTMLElement, columnID: TabularColumnID): void {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || event.isComposing) return
    if ((event.target as Element | null)?.matches?.(TEXT_ENTRY) === true) return
    const rtl = this.direction() === 'rtl'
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
