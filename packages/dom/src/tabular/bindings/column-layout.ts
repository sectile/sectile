import { getTabularPinOffsets, resolveTabularColumnExtents, resolveTabularPinnedExtents, TABULAR_PINNED_COLUMN_SIZE } from '@sectile/tabular/model'
import type { TabularColumnDefinition, TabularColumnID } from '@sectile/tabular'

const SIZE_PROPERTY = '--sectile-column-size-'
const OFFSET_PROPERTY = '--sectile-column-offset-'
const TOTAL_PROPERTY = '--sectile-columns-size'
/** The custom property a pinned cell reads its sticky offset from; the connection points it at the column's own offset. */
export const PIN_OFFSET_PROPERTY = '--sectile-pin-offset'
/** The properties of a cell, and of a grid's header, that may read a column's custom properties. */
const READER_PROPERTIES = ['inline-size', 'margin-inline-start', 'margin-inline-end', PIN_OFFSET_PROPERTY, 'grid-template-columns'] as const
const COLUMN_PREFIX = '--sectile-column-'
const COLUMN_REFERENCE = /var\((--sectile-column-(?:size|offset)-\d+)\)/g

export interface ColumnPartitions {
  readonly start: readonly TabularColumnID[]
  readonly center: readonly TabularColumnID[]
  readonly end: readonly TabularColumnID[]
}

export interface ColumnLayoutInputs {
  readonly partitions: ColumnPartitions
  readonly definitions: ReadonlyMap<TabularColumnID, TabularColumnDefinition>
  readonly sizes: Readonly<Record<TabularColumnID, number>>
}

export interface ColumnLayoutOptions {
  readonly root: HTMLElement
  readonly viewport?: HTMLElement | undefined
  /** Grids lay out in flex rows, so a column with no size or weight takes the default size instead of its content. */
  readonly intrinsic: 'content' | 'default'
}

interface PinPlacement {
  readonly region: 'start' | 'end'
  readonly edge: boolean
}

/** One visible column's definite extent (-1 while it takes its content) and pin, updated in place. */
interface ColumnEntry {
  extent: number
  pin: PinPlacement | undefined
  seen: number
}

interface ColumnDefinitions {
  readonly start: readonly TabularColumnDefinition[]
  readonly center: readonly TabularColumnDefinition[]
  readonly end: readonly TabularColumnDefinition[]
}

/** The definitions of the visible columns by pin region; a grid has no content to size a column by, so one that declares neither a size nor a weight shares what is left. */
function defineColumns(inputs: ColumnLayoutInputs, intrinsic: 'content' | 'default'): ColumnDefinitions {
  const { partitions, definitions } = inputs
  const define = (ids: readonly TabularColumnID[], fill: boolean): readonly TabularColumnDefinition[] => ids.map((id) => {
    const definition = definitions.get(id) ?? { id }
    return fill && definition.size === undefined && definition.grow === undefined
      ? { ...definition, grow: 1, minSize: definition.minSize ?? TABULAR_PINNED_COLUMN_SIZE } : definition
  })
  const fill = intrinsic === 'default'
  return { start: define(partitions.start, false), center: define(partitions.center, fill), end: define(partitions.end, false) }
}

type ColumnSlots = ReadonlyMap<TabularColumnID, number>

/** The columns a layout is stated for: the visible ones by pin region and the schema that numbers them. */
export type ColumnLayoutColumns = Pick<ColumnLayoutInputs, 'partitions' | 'definitions'>

// A column's number in its custom properties is its position in the schema. Hiding, moving or pinning a column leaves
// that alone, so the connection and a render that states the layout again give one column one number.
const slots = new WeakMap<object, ColumnSlots>()
const NO_SLOTS: ColumnSlots = new Map()

function columnSlots({ definitions, partitions }: ColumnLayoutColumns): ColumnSlots {
  // Columns declared before the first view have no schema yet and are numbered as they stand; the view numbers them anew.
  const owner = definitions.size === 0 ? partitions : definitions
  let found = slots.get(owner)
  if (found === undefined) {
    const ids = definitions.size === 0 ? [...partitions.start, ...partitions.center, ...partitions.end] : Array.from(definitions.keys())
    found = new Map(ids.map((id, slot) => [id, slot]))
    slots.set(owner, found)
  }
  return found
}

/** Whether every column of the schema still has its number, as after a view that changed only rows. */
function holdsNumbers(known: ColumnSlots, definitions: ColumnLayoutColumns['definitions']): boolean {
  if (definitions.size === 0 || known.size !== definitions.size) return false
  let slot = 0
  for (const id of definitions.keys()) if (known.get(id) !== slot++) return false
  return true
}

/** The sizes of `ids` joined by `separator`, or empty when one of them has no number, as for a header that precedes its column. */
function sizeReferences(known: ColumnSlots, ids: readonly TabularColumnID[], separator: string): string {
  const references: string[] = []
  for (const id of ids) {
    const slot = known.get(id)
    if (slot === undefined) return ''
    references.push(`var(${SIZE_PROPERTY}${slot})`)
  }
  return references.join(separator)
}

/** The inline size of a cell or header: its column's, or those of the columns it spans together. */
function cellSize(known: ColumnSlots, columnID: TabularColumnID, spanned: readonly TabularColumnID[] | undefined): string {
  if (spanned === undefined || spanned.length < 2) return sizeReferences(known, [columnID], '')
  const sum = sizeReferences(known, spanned, ' + ')
  return sum === '' ? '' : `calc(${sum})`
}

/** The columns whose room a cell makes up for, because its row leaves their cells out. */
export interface ColumnCellRoom {
  /** The columns immediately before the cell. */
  readonly before: readonly TabularColumnID[]
  /**
   * Whether the cell is the first of its row that is pinned to the end and follows left-out scrolling columns. It takes
   * the room its row has free, since a margin of a definite size would hold it back from its edge while the row scrolls.
   */
  readonly fill: boolean
  /**
   * All columns up to the cell's last one, when it ends a row with such a cell. It keeps what the row has beyond it, so
   * the free room is that of the left-out columns alone.
   */
  readonly through: readonly TabularColumnID[] | undefined
}

/** The margins of a cell that makes up for left-out ones. */
function roomMargins(known: ColumnSlots, room: ColumnCellRoom): readonly (readonly ['margin-inline-start' | 'margin-inline-end', string])[] {
  const before = sizeReferences(known, room.before, ' + ')
  const through = room.through === undefined ? '' : sizeReferences(known, room.through, ' + ')
  return [
    ['margin-inline-start', room.fill ? 'auto' : before === '' ? '' : `calc(${before})`],
    ['margin-inline-end', through === '' ? '' : `max(0px, 100% - (${through}))`],
  ]
}

/**
 * The visible columns as grid tracks, so a header of several rows lays out by the sizes the rows below it have. Before
 * the first view there is no schema to place a header by, and so no tracks.
 */
function headerTracks(known: ColumnSlots, { definitions, partitions: { start, center, end } }: ColumnLayoutColumns): string {
  return definitions.size === 0 ? '' : sizeReferences(known, [...start, ...center, ...end], ' ')
}

/**
 * The inline size, and the margins that make up for omitted columns, of one header or body cell, as
 * `ColumnLayout.projectCell` writes them once a client mounts. A cell that spans columns lists them.
 */
export function serverColumnCellStyle(
  columns: ColumnLayoutColumns,
  columnID: TabularColumnID,
  spanned?: readonly TabularColumnID[],
  room?: ColumnCellRoom,
): string | undefined {
  const known = columnSlots(columns)
  let style = ''
  for (const [property, value] of [['inline-size', cellSize(known, columnID, spanned)], ...(room === undefined ? [] : roomMargins(known, room))]) {
    if (value !== '') style += `${property}:${value};`
  }
  return style === '' ? undefined : style
}

/** The tracks of a grid's header, as `ColumnLayout.projectHeader` writes them once a client mounts. */
export function serverHeaderStyle(columns: ColumnLayoutColumns): string | undefined {
  const tracks = headerTracks(columnSlots(columns), columns)
  return tracks === '' ? undefined : `grid-template-columns:${tracks};`
}

/**
 * The inline size of a native table with columns that grow: its container's, but no less than its columns have and no
 * more than they may take, since a table of another size squeezes or stretches every column.
 */
function growingTableSize(columns: ColumnDefinitions, sizes: Readonly<Record<TabularColumnID, number>>, pinned: number): string {
  const { extents, total } = resolveTabularColumnExtents(columns.center, sizes, 0)
  const least = pinned + total
  let room = 0
  columns.center.forEach((column, index) => {
    if ((column.grow ?? 0) > 0 && !Object.hasOwn(sizes, column.id)) room += (column.maxSize ?? Number.POSITIVE_INFINITY) - extents[index]!
  })
  return Number.isFinite(room) ? `clamp(${least}px, 100%, ${least + room}px)` : `max(${least}px, 100%)`
}

/**
 * The root's layout as a server render states it: the custom properties and `data-column-sizing` that
 * `ColumnLayout` writes once a client measures the area. A column that grows is stated relative to the
 * width of the row it sits in, so the first frame divides the room as the measured one does, except where
 * a `maxSize` redistributes what a capped column leaves.
 */
export function serverColumnLayout(inputs: ColumnLayoutInputs, intrinsic: 'content' | 'default'): { readonly sized: boolean; readonly style: string } {
  const columns = defineColumns(inputs, intrinsic)
  const { partitions, sizes } = inputs
  const known = columnSlots(inputs)
  const start = getTabularPinOffsets(resolveTabularPinnedExtents(columns.start, sizes).extents, 'start')
  const end = getTabularPinOffsets(resolveTabularPinnedExtents(columns.end, sizes).extents, 'end')
  // With nothing to share the extents are the bases, and their total is what the growers leave out of the row.
  const center = resolveTabularColumnExtents(columns.center, sizes, 0)
  const occupied = start.total + end.total + center.total
  let weight = 0
  columns.center.forEach((column) => { if (!Object.hasOwn(sizes, column.id)) weight += column.grow ?? 0 })
  const declarations: string[] = []
  let sized = false
  let complete = true
  const emit = (id: TabularColumnID, size: string | null, offset?: number): void => {
    const slot = known.get(id)!
    if (size === null) complete = false
    else { sized = true; declarations.push(`${SIZE_PROPERTY}${slot}:${size}`) }
    if (offset !== undefined) declarations.push(`${OFFSET_PROPERTY}${slot}:${offset}px`)
  }
  let total = 0
  partitions.start.forEach((id, index) => { total += start.sizes[index]!; emit(id, `${start.sizes[index]}px`, start.offsets[index]!) })
  columns.center.forEach((column, index) => {
    const base = center.extents[index]
    const grow = Object.hasOwn(sizes, column.id) ? 0 : column.grow ?? 0
    if (base === null || base === undefined) { emit(column.id, null); return }
    total += base
    if (grow === 0 || weight === 0) { emit(column.id, `${base}px`); return }
    // Never narrower than its base, never wider than its `maxSize`; the free room is shared by weight.
    const grown = `max(${base}px, calc(${base}px + (100% - ${occupied}px) * ${Number((grow / weight).toFixed(6))}))`
    emit(column.id, column.maxSize === undefined ? grown : `min(${column.maxSize}px, ${grown})`)
  })
  partitions.end.forEach((id, index) => { total += end.sizes[index]!; emit(id, `${end.sizes[index]}px`, end.offsets[index]!) })
  if (sized && complete && (weight === 0 || intrinsic === 'content')) {
    declarations.push(`${TOTAL_PROPERTY}:${weight === 0 ? `${total}px` : growingTableSize(columns, sizes, start.total + end.total)}`)
  }
  return { sized, style: declarations.length === 0 ? '' : `${declarations.join(';')};` }
}

/**
 * Column inline sizes and pinned offsets as custom properties on the root, one pair per column slot.
 * A cell points its `inline-size` and sticky offset at its slot once; a resize then writes only the
 * custom properties whose value changed, never a cell. One observer exists while a column grows and
 * one scroll listener while a column is pinned; `dispose` removes both, the pending frame and every
 * property and attribute written here.
 *
 * A gesture is the exception. A root custom property is inherited, so writing one restyles every
 * descendant: once is fine, once a frame is not. After the first write of a gesture, a changed value
 * goes straight to the cells that read it, which costs the cells of the changed columns and nothing
 * else. The end of the gesture writes the root once and points those cells at it again.
 */
export class ColumnLayout {
  readonly #root: HTMLElement
  readonly #viewportOption: HTMLElement | undefined
  readonly #intrinsic: 'content' | 'default'
  readonly #entries = new Map<TabularColumnID, ColumnEntry>()
  readonly #written = new Map<string, string>()
  #pinned = false
  #slots = NO_SLOTS
  #tracks = ''
  #first: TabularColumnID | undefined
  #generation = 0
  #inputs: ColumnLayoutInputs | null = null
  #partitions: ColumnPartitions | null = null
  #definitions: ReadonlyMap<TabularColumnID, TabularColumnDefinition> | null = null
  #columns: { readonly start: readonly TabularColumnDefinition[]; readonly center: readonly TabularColumnDefinition[]; readonly end: readonly TabularColumnDefinition[] } | null = null
  #growing = false
  #available = 0
  #viewport: HTMLElement | null = null
  #observer: ResizeObserver | null = null
  #tracking: HTMLElement | null = null
  #frame = 0
  #edges = { start: false, end: false }
  #active = true
  #gesture = false
  #live: LiveCells | null = null
  readonly #onScroll = (): void => this.#scheduleEdges()
  readonly #runEdges = (): void => {
    this.#frame = 0
    if (this.#active) this.#applyEdges()
  }

  public constructor(options: ColumnLayoutOptions) {
    this.#root = options.root
    this.#viewportOption = options.viewport
    this.#intrinsic = options.intrinsic
  }

  /** The inline size the layout fills, as last measured; 0 while no column grows. */
  public get available(): number { return this.#available }

  /** The content-box inline size of the viewport right now; one layout read, for gestures and not for frames. */
  public viewportSize(): number {
    return this.#active ? this.#measure(this.#viewport ??= this.#resolveViewport()) : 0
  }

  /** The definite inline size the layout gave a visible column, or undefined when it takes its content. */
  public extentOf(columnID: TabularColumnID): number | undefined {
    const extent = this.#entries.get(columnID)?.extent
    return extent === undefined || extent < 0 ? undefined : extent
  }

  public sync(inputs: ColumnLayoutInputs): void {
    if (!this.#active) return
    this.#inputs = inputs
    if (inputs.partitions !== this.#partitions || inputs.definitions !== this.#definitions) {
      this.#settle()
      this.#index(inputs)
    }
    this.#observe()
    this.#track()
    this.#write()
  }

  /** Starts a run of writes that follow a pointer; `endGesture` ends it. */
  public beginGesture(): void { this.#gesture = this.#active }

  public endGesture(): void {
    this.#gesture = false
    this.#settle()
  }

  /**
   * Points one header or body cell at its column's size and pinned offset. A cell that spans columns
   * lists them, itself first, takes their sizes together and pins as one box.
   */
  public projectCell(element: HTMLElement, columnID: TabularColumnID, spanned?: readonly TabularColumnID[], room?: ColumnCellRoom): void {
    // Without `room` the host renders every cell, and the margins are not the layout's.
    if (room !== undefined) for (const [property, value] of roomMargins(this.#slots, room)) this.#point(element, property, value)
    this.#point(element, 'inline-size', cellSize(this.#slots, columnID, spanned))
    this.#projectPin(element, columnID, spanned?.[spanned.length - 1] ?? columnID)
  }

  /**
   * Pins a header that spans several columns as one box. Its width follows its columns, so it takes no
   * size; the edge divider goes on it only when it reaches the region's edge column.
   */
  public projectSpan(element: HTMLElement, firstID: TabularColumnID, lastID: TabularColumnID): void {
    this.#projectPin(element, firstID, lastID)
  }

  /**
   * Gives a header that spans columns of a flex line the inline size of those columns together; a table
   * header takes it from its colspan. It follows the columns' sizes, so a resize moves it too.
   */
  public projectSpanSize(element: HTMLElement, spanned: readonly TabularColumnID[]): void {
    this.#point(element, 'inline-size', cellSize(this.#slots, spanned[0]!, spanned))
  }

  /** Gives a grid's header the visible columns as its tracks, which its cells are placed on by column and depth. */
  public projectHeader(element: HTMLElement): void {
    this.#point(element, 'grid-template-columns', this.#tracks)
  }

  /**
   * Pins a box over the columns from `firstID` to `lastID`; it holds the offset of the column nearest its edge. The box
   * of the first column says so, since it is not always the first element of its row.
   */
  #projectPin(element: HTMLElement, firstID: TabularColumnID, lastID: TabularColumnID): void {
    if (firstID === this.#first) element.setAttribute('data-first-column', '')
    else element.removeAttribute('data-first-column')
    const pin = this.#entry(firstID).pin
    if (pin === undefined) {
      element.removeAttribute('data-pinned')
      element.removeAttribute('data-pin-edge')
      this.#point(element, PIN_OFFSET_PROPERTY, '')
      return
    }
    element.setAttribute('data-pinned', pin.region)
    if ((pin.region === 'start' ? this.#entry(lastID).pin : pin)?.edge === true) element.setAttribute('data-pin-edge', pin.region)
    else element.removeAttribute('data-pin-edge')
    this.#point(element, PIN_OFFSET_PROPERTY, `var(${OFFSET_PROPERTY}${this.#slots.get(pin.region === 'start' ? firstID : lastID)})`)
  }

  /** Gives a cell property its expression over the column properties, or its present value during a gesture. */
  #point(element: HTMLElement, property: string, expression: string): void {
    if (this.#live !== null) this.#live.point(element, property, expression)
    else assign(element.style, property, expression)
  }

  /** Writes what a gesture kept out of the root, and points its cells at the root again. */
  #settle(): void {
    const live = this.#live
    if (live === null) return
    this.#live = null
    for (const [property, value] of live.values) this.#root.style.setProperty(property, value)
    live.restore()
  }

  public dispose(): void {
    if (!this.#active) return
    this.endGesture()
    this.#active = false
    this.#observer?.disconnect()
    this.#observer = null
    this.#untrack()
    const style = this.#root.style
    for (const property of this.#written.keys()) style.removeProperty(property)
    this.#written.clear()
    this.#root.removeAttribute('data-column-sizing')
    this.#entries.clear()
    this.#inputs = this.#partitions = this.#definitions = this.#columns = this.#viewport = null
  }

  #entry(columnID: TabularColumnID): ColumnEntry {
    let entry = this.#entries.get(columnID)
    if (entry === undefined) this.#entries.set(columnID, entry = { extent: -1, pin: undefined, seen: this.#generation })
    return entry
  }

  #index(inputs: ColumnLayoutInputs): void {
    const { partitions, definitions } = inputs
    this.#partitions = partitions
    this.#definitions = definitions
    if (!holdsNumbers(this.#slots, definitions)) this.#slots = columnSlots(inputs)
    this.#tracks = headerTracks(this.#slots, inputs)
    this.#first = partitions.start[0] ?? partitions.center[0] ?? partitions.end[0]
    const columns = defineColumns(inputs, this.#intrinsic)
    this.#columns = columns
    const generation = ++this.#generation
    const visit = (ids: readonly TabularColumnID[], region: 'start' | 'end' | null): void => {
      const last = ids.length - 1
      ids.forEach((id, index) => {
        const entry = this.#entry(id)
        entry.seen = generation
        entry.pin = region === null ? undefined : { region, edge: region === 'start' ? index === last : index === 0 }
      })
    }
    visit(partitions.start, 'start')
    visit(partitions.center, null)
    visit(partitions.end, 'end')
    this.#pinned = partitions.start.length > 0 || partitions.end.length > 0
    this.#growing = columns.center.some((column) => (column.grow ?? 0) > 0)
    // A column that was visible and is not keeps no entry, so churn in a wide schema cannot grow the table.
    for (const [id, entry] of this.#entries) if (entry.seen !== generation) this.#entries.delete(id)
  }

  #write(): void {
    const inputs = this.#inputs
    const columns = this.#columns
    if (inputs === null || columns === null) return
    const { partitions, sizes } = inputs
    const next = new Map<string, string>()
    // Pinned regions never grow, so their offsets follow from their own sizes alone.
    const start = getTabularPinOffsets(resolveTabularPinnedExtents(columns.start, sizes).extents, 'start')
    const end = getTabularPinOffsets(resolveTabularPinnedExtents(columns.end, sizes).extents, 'end')
    const center = resolveTabularColumnExtents(columns.center, sizes, this.#available - start.total - end.total)
    let sized = false
    let total = 0
    let complete = true
    const emit = (id: TabularColumnID, size: number | null, offset?: number): void => {
      const slot = this.#slots.get(id)!
      const definite = size ?? (this.#intrinsic === 'default' ? TABULAR_PINNED_COLUMN_SIZE : null)
      this.#entry(id).extent = definite ?? -1
      if (definite === null) complete = false
      else { sized = true; total += definite; next.set(`${SIZE_PROPERTY}${slot}`, `${definite}px`) }
      if (offset !== undefined) next.set(`${OFFSET_PROPERTY}${slot}`, `${offset}px`)
    }
    partitions.start.forEach((id, index) => emit(id, start.sizes[index]!, start.offsets[index]!))
    partitions.center.forEach((id, index) => emit(id, center.extents[index]!))
    partitions.end.forEach((id, index) => emit(id, end.sizes[index]!, end.offsets[index]!))
    // When every column has a definite size and none grows, the table is exactly as wide as their sum. A grid with a
    // column that grows fills its viewport by itself, while a native table takes its columns' sizes from its own.
    if (sized && complete && (!this.#growing || this.#intrinsic === 'content')) {
      next.set(TOTAL_PROPERTY, this.#growing ? growingTableSize(columns, sizes, start.total + end.total) : `${total}px`)
    }
    const style = this.#root.style
    // Within a gesture the same columns keep their properties and only values change; anything else goes through the root.
    if (this.#live !== null && (sized !== this.#root.hasAttribute('data-column-sizing')
      || next.size !== this.#written.size || [...next.keys()].some((property) => !this.#written.has(property)))) this.#settle()
    const live = this.#live
    for (const [property, value] of next) {
      if (this.#written.get(property) === value) continue
      if (live === null || property === TOTAL_PROPERTY) style.setProperty(property, value)
      else live.set(property, value)
    }
    for (const property of this.#written.keys()) if (!next.has(property)) style.removeProperty(property)
    this.#written.clear()
    for (const [property, value] of next) this.#written.set(property, value)
    // A native table lays out by its column sizes only when some column has one; the style hook is this attribute.
    if (sized !== this.#root.hasAttribute('data-column-sizing')) {
      if (sized) this.#root.setAttribute('data-column-sizing', '')
      else this.#root.removeAttribute('data-column-sizing')
    }
    if (this.#gesture && sized) this.#live ??= new LiveCells(this.#root)
    if (this.#tracking !== null) this.#scheduleEdges()
  }

  #resolveViewport(): HTMLElement {
    if (this.#viewportOption !== undefined) return this.#viewportOption
    const view = this.#root.ownerDocument.defaultView
    // Hosts without a parent report null or undefined at the top; both end the walk.
    for (let element: HTMLElement | null | undefined = this.#root; element != null; element = element.parentElement) {
      const overflow = view?.getComputedStyle(element).overflowX
      if (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') return element
    }
    return this.#root.parentElement ?? this.#root
  }

  /** The content-box inline size, which a scroll container's scrollbar and padding do not take part in. */
  #measure(viewport: HTMLElement): number {
    const style = viewport.ownerDocument.defaultView?.getComputedStyle(viewport)
    const padding = style === undefined ? 0 : (parseFloat(style.paddingInlineStart) || 0) + (parseFloat(style.paddingInlineEnd) || 0)
    return Math.max(0, viewport.clientWidth - padding)
  }

  #observe(): void {
    if (!this.#growing) {
      if (this.#observer !== null) { this.#observer.disconnect(); this.#observer = null }
      this.#available = 0
      return
    }
    if (this.#observer !== null) return
    const viewport = this.#viewport ??= this.#resolveViewport()
    this.#available = this.#measure(viewport)
    const Observer = this.#root.ownerDocument.defaultView?.ResizeObserver
    if (Observer === undefined) return
    this.#observer = new Observer((entries) => {
      const width = entries[entries.length - 1]?.contentRect.width
      if (!this.#active || width === undefined || width === this.#available) return
      this.#available = width
      this.#write()
    })
    this.#observer.observe(viewport)
  }

  #track(): void {
    if (!this.#pinned) { this.#untrack(); return }
    if (this.#tracking !== null) return
    const viewport = this.#viewport ??= this.#resolveViewport()
    this.#tracking = viewport
    viewport.addEventListener('scroll', this.#onScroll, { passive: true })
    this.#scheduleEdges()
  }

  #untrack(): void {
    this.#tracking?.removeEventListener('scroll', this.#onScroll)
    this.#tracking = null
    const view = this.#root.ownerDocument.defaultView
    if (this.#frame !== 0) view?.cancelAnimationFrame(this.#frame)
    this.#frame = 0
    this.#edges = { start: false, end: false }
    this.#root.removeAttribute('data-scrolled-start')
    this.#root.removeAttribute('data-scrolled-end')
  }

  /** One frame at most between a burst of scroll events, or of layout writes, and the attribute update. */
  #scheduleEdges(): void {
    if (this.#frame !== 0 || !this.#active) return
    const view = this.#root.ownerDocument.defaultView
    if (view === null || view === undefined) return
    this.#frame = view.requestAnimationFrame(this.#runEdges)
  }

  #applyEdges(): void {
    const target = this.#tracking
    if (target === null) return
    // Inline offsets are logical: a right-to-left container scrolls through negative `scrollLeft`.
    const offset = Math.abs(target.scrollLeft)
    const range = target.scrollWidth - target.clientWidth
    const start = offset > 0.5
    const end = range > 0.5 && offset < range - 0.5
    if (start !== this.#edges.start) {
      this.#edges = { ...this.#edges, start }
      if (start) this.#root.setAttribute('data-scrolled-start', '')
      else this.#root.removeAttribute('data-scrolled-start')
    }
    if (end !== this.#edges.end) {
      this.#edges = { ...this.#edges, end }
      if (end) this.#root.setAttribute('data-scrolled-end', '')
      else this.#root.removeAttribute('data-scrolled-end')
    }
  }
}

function assign(style: CSSStyleDeclaration, property: string, value: string): void {
  if (style.getPropertyValue(property) === value) return
  if (value === '') style.removeProperty(property)
  else style.setProperty(property, value)
}

interface LiveTarget {
  readonly element: HTMLElement
  readonly property: string
  readonly expression: string
  readonly references: readonly string[]
}

/**
 * The cells of one root that read column properties, by the property they read, for the length of a
 * gesture. Collecting them reads the subtree once, O(cells); `set` then writes only the readers of
 * the property that changed. A cell projected meanwhile joins through `point`. A host that renders its
 * cells again writes the expressions back, which read what the root had before the gesture, so an
 * observer that lives as long as the gesture gives those cells the present value before they are painted.
 */
class LiveCells {
  public readonly values = new Map<string, string>()
  readonly #root: HTMLElement
  readonly #targets = new Map<HTMLElement, Map<string, LiveTarget>>()
  readonly #readers = new Map<string, Set<LiveTarget>>()
  readonly #observer: MutationObserver | undefined

  public constructor(root: HTMLElement) {
    this.#root = root
    for (const element of root.querySelectorAll<HTMLElement>(`[style*="${COLUMN_PREFIX}"]`)) this.#collect(element)
    const Observer = root.ownerDocument.defaultView?.MutationObserver
    if (Observer === undefined) return
    this.#observer = new Observer((records) => this.#answer(records))
    this.#observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] })
  }

  public set(property: string, value: string): void {
    this.#own(() => {
      this.values.set(property, value)
      for (const target of this.#readers.get(property) ?? []) this.#apply(target)
    })
  }

  public point(element: HTMLElement, property: string, expression: string): void {
    this.#own(() => {
      const target = this.#track(element, property, expression)
      if (target === undefined) assign(element.style, property, expression)
      else this.#apply(target)
    })
  }

  /** Makes a change of its own without being told of it, after answering what the host wrote before. */
  #own(change: () => void): void {
    const pending = this.#observer?.takeRecords() ?? []
    if (pending.length > 0) this.#answer(pending)
    change()
    this.#observer?.takeRecords()
  }

  #answer(records: readonly MutationRecord[]): void {
    for (const element of new Set(records.map((record) => record.target as HTMLElement))) this.#collect(element)
    this.#observer?.takeRecords()
  }

  /** Tracks the column properties an element reads and gives it their present values. */
  #collect(element: HTMLElement): void {
    // A table inside a cell numbers its own columns with the same names.
    if (element.closest('[data-column-sizing]') !== this.#root) return
    for (const property of READER_PROPERTIES) {
      const written = element.style.getPropertyValue(property)
      const target = written.includes(COLUMN_PREFIX) ? this.#track(element, property, written) : undefined
      if (target !== undefined) this.#apply(target)
    }
  }

  public restore(): void {
    this.#observer?.disconnect()
    for (const targets of this.#targets.values()) {
      for (const { element, property, expression } of targets.values()) assign(element.style, property, expression)
    }
  }

  #track(element: HTMLElement, property: string, expression: string): LiveTarget | undefined {
    let targets = this.#targets.get(element)
    const previous = targets?.get(property)
    if (previous?.expression === expression) return previous
    if (previous !== undefined) {
      targets!.delete(property)
      for (const name of previous.references) this.#readers.get(name)!.delete(previous)
    }
    const references = Array.from(expression.matchAll(COLUMN_REFERENCE), (match) => match[1]!)
    if (references.length === 0) return undefined
    const target: LiveTarget = { element, property, expression, references }
    if (targets === undefined) this.#targets.set(element, targets = new Map())
    targets.set(property, target)
    for (const name of references) {
      const readers = this.#readers.get(name)
      if (readers === undefined) this.#readers.set(name, new Set([target]))
      else readers.add(target)
    }
    return target
  }

  #apply({ element, property, expression }: LiveTarget): void {
    assign(element.style, property, expression.replace(COLUMN_REFERENCE, (reference, name: string) => this.values.get(name) ?? reference))
  }
}
