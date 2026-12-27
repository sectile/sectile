import type {
  TabularDOMColumnSizeState,
  TabularDOMColumnSizeOptions,
  TabularDOMColumnReorderOptions,
  TabularDOMColumnResizeHandleOptions,
} from '../tabular.contracts.js'
import type {
  TabularColumnDefinition,
  TabularColumnID,
  TabularResult,
} from '@sectile/tabular'
import { clampTabularColumnSize, TABULAR_MIN_COLUMN_SIZE } from '@sectile/tabular/model'
import { clientScale } from '../../internal/client-scale.js'
import {
  domFailure,
  ok,
} from '../tabular.result.js'
import { ColumnLayout, type ColumnPartitions } from './column-layout.js'
import { ColumnReorder, type ColumnMoveRequest, type DropRequest } from './column-reorder.js'
import {
  type BindingScope,
  bindEvent,
} from './scope.js'

export class ColumnSizeStore {
  readonly #controlled: boolean
  readonly #onChange: ((state: TabularDOMColumnSizeState) => void) | undefined
  #state: TabularDOMColumnSizeState

  public constructor(options: TabularDOMColumnSizeOptions) {
    this.#controlled = options.columnSizes !== undefined
    this.#onChange = options.onColumnSizesChange
    const initial = options.columnSizes ?? options.defaultColumnSizes ?? {}
    this.#state = freezeColumnSizes(0, initial)
  }

  public getState(): TabularDOMColumnSizeState { return this.#state }

  /** Takes the owner's sizes together with the values that `others` takes: a refusal of either leaves both as they were. */
  public synchronize<Value>(values: Readonly<Record<TabularColumnID, number>> | undefined, others: () => TabularResult<Value>): TabularResult<Value> {
    if (this.#controlled !== (values !== undefined)) {
      return domFailure('invalid-controlled-shape', 'Controlled column sizes must preserve construction-time ownership.')
    }
    const valid = values === undefined ? ok(true) : validateColumnSizes(values)
    if (!valid.ok) return valid
    const taken = others()
    if (taken.ok && values !== undefined && !sameColumnSizes(this.#state.values, values)) this.#state = freezeColumnSizes(this.#state.revision + 1, values)
    return taken
  }

  /** Proposes one column's size, or with `undefined` returns the column to its declared size. */
  public propose(columnID: TabularColumnID, size: number | undefined): TabularResult<TabularDOMColumnSizeState> {
    return this.proposeAll({ [columnID]: size })
  }

  /** Proposes the sizes of several columns as one change; `undefined` returns a column to its declared size. */
  public proposeAll(sizes: Readonly<Record<TabularColumnID, number | undefined>>): TabularResult<TabularDOMColumnSizeState> {
    const values: Record<TabularColumnID, number> = { ...this.#state.values }
    for (const [columnID, size] of Object.entries(sizes)) {
      if (size === undefined) { delete values[columnID]; continue }
      if (!Number.isFinite(size) || size <= 0) return domFailure('invalid-column-definition', 'Column size must be a positive finite number.', { columnID, size })
      values[columnID] = size
    }
    if (sameColumnSizes(this.#state.values, values)) return ok(this.#state)
    const next = freezeColumnSizes(this.#state.revision + 1, values)
    this.#onChange?.(next)
    if (!this.#controlled) this.#state = next
    return ok(this.#controlled ? this.#state : next)
  }
}

export function validateColumnSizeOptions(options: TabularDOMColumnSizeOptions): TabularResult<true> {
  return validateColumnSizes(options.columnSizes ?? options.defaultColumnSizes ?? {})
}

export interface ColumnSurfaceHost {
  /** The accepted view's column definitions by ID; empty before any view. */
  definitions(): ReadonlyMap<TabularColumnID, TabularColumnDefinition>
  partitions(): ColumnPartitions
  /** The rendered body cells of one column, which an automatic size measures with its header. */
  cells(columnID: TabularColumnID): Iterable<HTMLElement>
  /** Dispatches the profile event `move-column`; true when Tabular accepted it. */
  move(columnID: TabularColumnID, target: ColumnMoveRequest): boolean
  /** Whether Tabular would accept a pointer drop of the column at `target`; it changes nothing. */
  allows(columnID: TabularColumnID, target: DropRequest): boolean
  /** A size proposal was made; the connection refreshes and reports the snapshot. */
  changed(): void
}

export interface ColumnSurfaceOptions {
  readonly root: HTMLElement
  readonly scope: BindingScope
  readonly sizing: TabularDOMColumnSizeOptions
  readonly intrinsic: 'content' | 'default'
  readonly host: ColumnSurfaceHost
  readonly refreshers: Set<() => void>
}

/**
 * Everything a connection owns about column geometry and order: the size overrides, the layout that
 * writes them, resize handles and header reordering. Both table and grid connections compose one.
 */
export class TabularColumnSurface {
  public readonly sizes: ColumnSizeStore
  public readonly layout: ColumnLayout
  readonly #options: ColumnSurfaceOptions
  readonly #reorder: ColumnReorder

  public constructor(options: ColumnSurfaceOptions) {
    this.#options = options
    this.sizes = new ColumnSizeStore(options.sizing)
    this.layout = new ColumnLayout({ root: options.root, viewport: options.sizing.viewport, intrinsic: options.intrinsic })
    this.#reorder = new ColumnReorder({
      root: options.root,
      scope: options.scope,
      partitions: () => options.host.partitions(),
      move: (columnID, target) => options.host.move(columnID, target),
      allows: (columnID, target) => options.host.allows(columnID, target),
    })
    this.sync()
  }

  /** Writes the layout for the current projection, sizes and schema, and the accepted order to the drag connection. */
  public sync(): void {
    const { host } = this.#options
    this.layout.sync({ partitions: host.partitions(), definitions: host.definitions(), sizes: this.sizes.getState().values })
    this.#reorder.sync()
  }

  public moveLabel(columnID: TabularColumnID): string {
    return this.#reorder.labelOf(columnID)
      ?? this.#options.host.definitions().get(columnID)?.label
      ?? columnID
  }

  public bindReorder(element: HTMLElement, options: TabularDOMColumnReorderOptions): () => void {
    return this.#reorder.bind(element, options)
  }

  public dispose(): void {
    this.#reorder.dispose()
    this.layout.dispose()
  }

  public bindResizeHandle(element: HTMLElement, options: TabularDOMColumnResizeHandleOptions): () => void {
    const { scope, host, refreshers } = this.#options
    if (!scope.active) return () => {}
    let bindingActive = true
    const columnID = options.columnID
    const step = options.step ?? 8
    const definition = () => host.definitions().get(columnID)
    // A declared maximum wins over the default and a declared minimum, as it does when a size is clamped.
    const minimum = (): number => Math.min(definition()?.minSize ?? TABULAR_MIN_COLUMN_SIZE, definition()?.maxSize ?? Number.POSITIVE_INFINITY)
    const autoSize = (): boolean => options.autoSize ?? definition()?.autoSize === true
    const direction = (): 'ltr' | 'rtl' => element.ownerDocument.defaultView?.getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr'
    element.setAttribute('role', 'separator')
    element.setAttribute('aria-orientation', 'vertical')
    element.setAttribute('data-column-id', columnID)
    element.tabIndex = 0
    let automaticSize: number | undefined
    const currentSize = (sample = false): number => {
      const configured = this.sizes.getState().values[columnID]
      if (configured !== undefined) { automaticSize = undefined; return configured }
      const resolved = this.layout.extentOf(columnID)
      if (resolved !== undefined) { automaticSize = undefined; return resolved }
      if (sample || automaticSize === undefined) {
        const header = element.closest<HTMLElement>('[data-part="column-header"]')
        const span = Number(header?.getAttribute('aria-colspan') ?? header?.getAttribute('colspan') ?? '1')
        const width = span === 1 ? header?.getBoundingClientRect().width : undefined
        // A dialog that opens shows the header smaller for a moment.
        automaticSize = width !== undefined && Number.isFinite(width) && width > 0
          ? clampTabularColumnSize(definition(), width / clientScale(width, header!.offsetWidth)) : minimum()
      }
      return automaticSize ?? minimum()
    }
    // Without a declared maximum a column may grow to the width of the area it sits in.
    const maximum = (): number => definition()?.maxSize ?? Math.max(currentSize(), this.layout.viewportSize())
    const refresh = (): void => {
      element.setAttribute('aria-valuemin', String(Math.round(minimum())))
      element.setAttribute('aria-valuemax', String(Math.round(maximum())))
      element.setAttribute('aria-valuenow', String(Math.round(currentSize())))
    }
    /**
     * Resizing changes the column it is done on and no other: the columns that share the free width are held at the
     * width they have now, so the table gets wider or narrower and scrolls instead of taking the change from them.
     */
    const growers = (): Record<TabularColumnID, number | undefined> => {
      const held: Record<TabularColumnID, number | undefined> = {}
      const declared = this.sizes.getState().values
      for (const id of host.partitions().center) {
        const other = host.definitions().get(id)
        if (id === columnID || other === undefined || (other.grow ?? 0) <= 0 || Object.hasOwn(declared, id)) continue
        const extent = this.layout.extentOf(id)
        if (extent !== undefined) held[id] = clampTabularColumnSize(other, extent)
      }
      return held
    }
    const propose = (size: number | undefined, held: Record<TabularColumnID, number | undefined> = growers()): void => {
      const bounded = size === undefined ? undefined : clampTabularColumnSize(definition(), size)
      if (this.sizes.proposeAll({ ...held, [columnID]: bounded }).ok) host.changed()
    }
    let releaseDrag: (() => void) | undefined
    let cancelDrag: (() => void) | undefined
    let dragPointer: number | undefined
    const fit = (): void => {
      if (!autoSize()) return
      const header = element.closest<HTMLElement>('[data-part="column-header"]')
      const width = measureContentWidth([...(header === null ? [] : [header]), ...host.cells(columnID)])
      if (width > 0) propose(Math.ceil(width))
    }
    const keydown = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const { key } = event
      if (key === 'Escape') {
        if (cancelDrag === undefined) return
        event.preventDefault()
        cancelDrag()
        return
      }
      if (key === 'Enter') {
        if (!autoSize()) return
        event.preventDefault()
        fit()
        return
      }
      let size: number
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        // The arrow that points away from the column's inline start widens it, so the keys mirror in right-to-left.
        const widen = (key === 'ArrowRight') !== (direction() === 'rtl')
        size = currentSize(true) + (widen ? 1 : -1) * step * (event.shiftKey ? 4 : 1)
      } else if (key === 'Home') size = minimum()
      else if (key === 'End') size = maximum()
      else return
      event.preventDefault()
      // A column at its limit stays as it is, and so do the columns that share the free width.
      if (clampTabularColumnSize(definition(), size) !== currentSize()) propose(size)
    }
    const pointerdown = (event: PointerEvent): void => {
      if (event.button !== 0 || !bindingActive || !scope.active) return
      // A second finger on the handle does not take the drag over.
      if (dragPointer !== undefined && dragPointer !== event.pointerId) return
      event.preventDefault()
      // The handle sits inside its header; a resize must not also start dragging the header.
      event.stopPropagation()
      element.focus({ preventScroll: true })
      if (!bindingActive || !scope.active) return
      releaseDrag?.()
      const start = event.clientX
      const pointerID = event.pointerId
      const initial = currentSize(true)
      const declared = this.sizes.getState().values[columnID]
      const held = growers()
      const sign = direction() === 'rtl' ? -1 : 1
      refresh()
      const view = element.ownerDocument.defaultView
      if (view === null) return
      let resized = false
      const move = (next: PointerEvent): void => {
        if (next.pointerId !== pointerID) return
        const size = clampTabularColumnSize(definition(), initial + sign * (next.clientX - start))
        // Until the column has another size, nothing holds it or the columns that share the free width.
        if (!resized && size === clampTabularColumnSize(definition(), initial)) return
        resized = true
        propose(size, held)
      }
      const end = (next: PointerEvent): void => { if (next.pointerId === pointerID) release() }
      const cancel = (next: PointerEvent): void => { if (next.pointerId === pointerID) cancelDrag?.() }
      const release = scope.retain(() => {
        view.removeEventListener('pointermove', move)
        view.removeEventListener('pointerup', end)
        view.removeEventListener('pointercancel', cancel)
        element.removeAttribute('data-dragging')
        this.layout.endGesture()
        if (releaseDrag === release) { releaseDrag = undefined; cancelDrag = undefined; dragPointer = undefined }
      })
      releaseDrag = release
      dragPointer = pointerID
      // Escape puts the column back where the drag began, to its declared size when it had no override. So does a pointer
      // that the browser takes away, as it does to scroll the page.
      cancelDrag = () => {
        release()
        if (!resized) return
        if (this.sizes.proposeAll({ ...Object.fromEntries(Object.keys(held).map((id) => [id, undefined])), [columnID]: declared }).ok) host.changed()
      }
      element.setAttribute('data-dragging', '')
      this.layout.beginGesture()
      view.addEventListener('pointermove', move)
      view.addEventListener('pointerup', end)
      view.addEventListener('pointercancel', cancel)
    }
    const removeKey = bindEvent(scope, element, 'keydown', keydown)
    const removeFocus = bindEvent(scope, element, 'focus', () => { currentSize(true); refresh() })
    const removePointer = bindEvent(scope, element, 'pointerdown', pointerdown)
    const removeDouble = bindEvent(scope, element, 'dblclick', fit)
    refreshers.add(refresh)
    refresh()
    return scope.retain(() => { bindingActive = false; releaseDrag?.(); removeKey(); removeFocus(); removePointer(); removeDouble(); refreshers.delete(refresh) })
  }
}

/**
 * The widest content of the elements on one line, header cell and rendered body cells alike. Wrapping is
 * switched off for the reads and put back after them, so the measure is the natural size and not the
 * current one; the handle, which sits at the edge, is left out. Under virtualization only the rendered
 * cells are measured.
 */
function measureContentWidth(elements: readonly HTMLElement[]): number {
  const saved = elements.map((element) => element.style.whiteSpace)
  for (const element of elements) element.style.whiteSpace = 'nowrap'
  let widest = 0
  try {
    for (const element of elements) widest = Math.max(widest, contentWidth(element))
  } finally {
    elements.forEach((element, index) => { element.style.whiteSpace = saved[index]! })
  }
  return widest
}

function contentWidth(element: HTMLElement): number {
  const range = element.ownerDocument.createRange()
  let left = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  for (const node of Array.from(element.childNodes)) {
    if ((node as Element).matches?.('[data-part="column-resize-handle"]') === true) continue
    range.selectNode(node)
    const rect = range.getBoundingClientRect()
    if (rect.width === 0) continue
    left = Math.min(left, rect.left)
    right = Math.max(right, rect.right)
  }
  if (!(right > left)) return 0
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  const frame = style === undefined ? 0 : [style.paddingInlineStart, style.paddingInlineEnd, style.borderInlineStartWidth, style.borderInlineEndWidth]
    .reduce((sum, value) => sum + (parseFloat(value) || 0), 0)
  return right - left + frame
}

function validateColumnSizes(values: Readonly<Record<TabularColumnID, number>>): TabularResult<true> {
  for (const [columnID, size] of Object.entries(values)) {
    if (!Number.isFinite(size) || size <= 0) return domFailure('invalid-column-definition', 'Column sizes must be positive finite numbers.', { columnID, size })
  }
  return ok(true)
}

function sameColumnSizes(left: Readonly<Record<TabularColumnID, number>>, right: Readonly<Record<TabularColumnID, number>>): boolean {
  const columnIDs = Object.keys(left)
  return columnIDs.length === Object.keys(right).length && columnIDs.every((columnID) => left[columnID] === right[columnID])
}

function freezeColumnSizes(revision: number, values: Readonly<Record<TabularColumnID, number>>): TabularDOMColumnSizeState {
  return Object.freeze({ revision, values: Object.freeze({ ...values }) })
}
