import { elementAt, gestureParent, within } from '../interaction/gesture.js'

/** How far inside an edge scrolling starts, how far outside it goes on, and how fast it gets, in CSS pixels. */
const EDGE = 28, OUTSIDE = 16, FASTEST = 12
/** How far the pointer heads for an edge before that edge scrolls, so pressing an item that rests at an edge scrolls nothing. */
const HEADING = 4
/** The frame `FASTEST` is measured in, in milliseconds. */
const FRAME = 1000 / 60

export type Axis = 'x' | 'y'
type Overflow = Pick<CSSStyleDeclaration, 'overflowX' | 'overflowY'>

interface ScrollContainer {
  readonly element: Element
  readonly page: boolean
  /** Whether it is the area that is dragged in or inside it, so that everything it scrolls belongs to the drag. */
  readonly inside: boolean
  readonly x: boolean
  readonly y: boolean
}

export interface DragScrollTarget {
  /** The area the drag belongs to. */
  readonly root: HTMLElement
  /** The dragged item, whose containers apply while the pointer is over nothing of the root. */
  readonly source: Element
  /** Whether held edges scroll. What scrolls for another reason is followed either way. */
  readonly edges: boolean
  /** The axis the items follow each other on. */
  readonly along: Axis
  /** Whether a container inside the root holds something that can be dragged or dropped on. */
  holds(container: Element): boolean
  /** Whether an item lies past a position on an axis, which is asked for the other axis: a list of lines, or of columns. */
  reaches(axis: Axis, position: number, direction: number): boolean
  /** The place under the resting pointer changed. */
  onScroll(): void
}

/**
 * Scrolls for a pointer drag, from its start until `stop`. A pointer held at the edge of a scroll container brings in
 * the rest of the list: the containers under the pointer come first, then those around the list up to the page, and
 * one outside the list scrolls only while part of the list is hidden behind that edge. Whatever scrolls while the
 * pointer rests is reported, so the drop place follows a wheel as well.
 *
 * Resources: one capturing scroll listener on the document and one on every shadow root around the list, and at most one
 * animation frame, which is requested by a pointer move and again only while something scrolls. Cost per frame: one hit
 * test and one box per container, and one box per item, up to the first that counts, while the pointer is held at an
 * edge across the list.
 */
export class DragScroll {
  #target: DragScrollTarget | undefined
  readonly #view: Window
  #frame = 0
  #time: number | undefined
  #x: number
  #y: number
  /** The least and the greatest position since the start on each axis, which tell where the pointer heads. */
  readonly #reach: { readonly x: [number, number]; readonly y: [number, number] }
  #start: Element | undefined
  #containers: readonly ScrollContainer[] = []
  readonly #trees: readonly (Document | ShadowRoot)[]
  readonly #scrolled = (event: Event): void => {
    const target = this.#target, scroller = event.target as Node | null
    if (target && scroller && (scroller === target.root.ownerDocument || target.root.contains(scroller) || within(target.root, scroller))) target.onScroll()
  }

  public constructor(target: DragScrollTarget, view: Window, point: { readonly x: number; readonly y: number }) {
    this.#target = target
    this.#view = view
    this.#x = point.x
    this.#y = point.y
    this.#reach = { x: [point.x, point.x], y: [point.y, point.y] }
    this.#trees = treesAround(target.root)
    for (const tree of this.#trees) tree.addEventListener('scroll', this.#scrolled, { capture: true, passive: true })
  }

  /** The pointer is at a point, which may be where it was before something scrolled. */
  public move(x: number, y: number): void {
    if (!this.#target) return
    this.#x = x
    this.#y = y
    for (const [reach, position] of [[this.#reach.x, x], [this.#reach.y, y]] as const) {
      reach[0] = Math.min(reach[0], position)
      reach[1] = Math.max(reach[1], position)
    }
    this.#request()
  }

  public stop(): void {
    const target = this.#target
    if (!target) return
    this.#target = undefined
    this.#start = undefined
    this.#containers = []
    if (this.#frame !== 0) this.#view.cancelAnimationFrame(this.#frame)
    this.#frame = 0
    for (const tree of this.#trees) tree.removeEventListener('scroll', this.#scrolled, { capture: true })
  }

  #request(): void {
    if (this.#frame === 0 && this.#target?.edges) this.#frame = this.#view.requestAnimationFrame(this.#run)
  }

  readonly #run = (time: number): void => {
    this.#frame = 0
    const target = this.#target
    if (!target) return
    // Speed is a matter of time, so a display with more frames takes smaller steps. A late frame does not jump.
    const elapsed = this.#time === undefined ? FRAME : Math.min(Math.max(time - this.#time, 0), FRAME * 2)
    const containers = this.#resolve(target)
    const x = this.#scroll(containers, 'x', elapsed), y = this.#scroll(containers, 'y', elapsed)
    // The scroll event of this step reports the new place under the pointer.
    this.#time = x || y ? time : undefined
    if (x || y) this.#request()
  }

  /** The scroll containers around the pointer from the inside out. Kept while the pointer stays on one element. */
  #resolve({ root, source, holds }: DragScrollTarget): readonly ScrollContainer[] {
    const document = root.ownerDocument
    const hit = elementAt(root, this.#x, this.#y)
    // A pointer that leaves the list just past an edge goes on with the containers it was over.
    const start = hit != null && root.contains(hit) ? hit : this.#start ?? source
    if (start === this.#start) return this.#containers
    const containers: ScrollContainer[] = []
    const page = document.scrollingElement
    const pageStyle = this.#view.getComputedStyle(document.documentElement)
    // The page takes the overflow of the body unless the root element has one, and then the body scrolls nothing itself.
    const bodyScrolls = pageStyle.overflowX !== 'visible' || pageStyle.overflowY !== 'visible'
    let fixed = false
    for (let element: Element | null = start; element !== null && !fixed; element = gestureParent(element)) {
      if (element === page || element === document.documentElement || (element === document.body && !bodyScrolls)) continue
      const style = this.#view.getComputedStyle(element)
      const inside = root.contains(element), scrolls = scrollsBy(style, false)
      if ((scrolls.x || scrolls.y) && (!inside || holds(element))) containers.push({ element, page: false, inside, ...scrolls })
      // The page moves under what is fixed to the window, so scrolling it brings in nothing.
      fixed = style.position === 'fixed'
    }
    if (page !== null && !fixed) {
      const style = bodyScrolls || document.body === null ? pageStyle : this.#view.getComputedStyle(document.body)
      containers.push({ element: page, page: true, inside: false, ...scrollsBy(style, true) })
    }
    // The same holds for a pointer just past the edge of a column, over the room between two of them.
    const left = containers.some(({ inside }) => inside) ? [] : this.#containers.filter(({ inside }) => inside)
    this.#start = start
    return this.#containers = [...left, ...containers]
  }

  /** Takes one step on an axis with the first container that moves, and tells whether one did. */
  #scroll(containers: readonly ScrollContainer[], axis: Axis, elapsed: number): boolean {
    const { root, along, reaches } = this.#target!
    const vertical = axis === 'y'
    const position = vertical ? this.#y : this.#x, across = vertical ? this.#x : this.#y
    const [least, greatest] = this.#reach[axis]
    for (const container of containers) {
      if (!container[axis]) continue
      const { element } = container
      const { clientWidth, clientHeight } = element
      // What scrolls is shown inside the borders and beside the scrollbars.
      const box = container.page ? undefined : element.getBoundingClientRect()
      const left = box === undefined ? 0 : box.left + element.clientLeft, top = box === undefined ? 0 : box.top + element.clientTop
      const [start, end, crossStart, crossEnd] = vertical
        ? [top, top + clientHeight, left, left + clientWidth]
        : [left, left + clientWidth, top, top + clientHeight]
      if (across < crossStart - OUTSIDE || across > crossEnd + OUTSIDE) continue
      const speed = speedAt(position, start, end)
      if (speed === 0 || (speed < 0 ? greatest - position : position - least) < HEADING) continue
      const edge = speed < 0 ? start : end
      if (!container.inside && !this.#hides(root, axis, edge, speed)) continue
      // A row that is only wider than its list, or the rows under a dragged column, are no place to bring in.
      if (axis !== along && !reaches(axis, edge, speed)) continue
      const step = Math.sign(speed) * Math.max(1, Math.abs(speed) * elapsed / FRAME)
      const before = vertical ? element.scrollTop : element.scrollLeft
      element.scrollBy({ left: vertical ? 0 : step, top: vertical ? step : 0, behavior: 'instant' })
      if ((vertical ? element.scrollTop : element.scrollLeft) !== before) return true
    }
    return false
  }

  /** Whether part of the list lies behind an edge of a container around it. */
  #hides(root: HTMLElement, axis: Axis, edge: number, direction: number): boolean {
    const box = root.getBoundingClientRect()
    // What overflows the root belongs to it as well, such as a strip that is wider than its frame.
    const extent = axis === 'y' ? Math.max(box.height, root.scrollHeight) : Math.max(box.width, root.scrollWidth)
    // A root without a box of its own says nothing about where its items are.
    if (extent === 0) return true
    const backwards = axis === 'x' && this.#view.getComputedStyle(root).direction === 'rtl'
    const start = axis === 'y' ? box.top : backwards ? box.right - extent : box.left
    return direction < 0 ? start < edge : start + extent > edge
  }
}

/** The document and every shadow root around an element. A scroll is told only inside the tree of what scrolls. */
function treesAround(element: Element): readonly (Document | ShadowRoot)[] {
  const trees: (Document | ShadowRoot)[] = [element.ownerDocument]
  for (let tree = element.getRootNode() as Partial<ShadowRoot>; tree.host !== undefined; tree = tree.host.getRootNode() as Partial<ShadowRoot>) trees.push(tree as ShadowRoot)
  return trees
}

/** Pixels to scroll in one frame:more of them the closer the pointer is to an edge or past it, none away from both. */
function speedAt(position: number, start: number, end: number): number {
  if (position < start - OUTSIDE || position > end + OUTSIDE) return 0
  const edge = Math.min(EDGE, (end - start) / 3)
  const depth = position < start + edge ? position - start - edge : Math.max(0, position - end + edge)
  return Math.sign(depth) * Math.min(FASTEST, Math.max(1, Math.abs(depth) / 2))
}

/** The axes a person can scroll. One that only clips its content could be scrolled by a script as well, and is left alone. */
function scrollsBy(style: Overflow, page: boolean): { readonly x: boolean; readonly y: boolean } {
  const scrolls = (overflow: string): boolean => /^(auto|scroll|overlay)$/u.test(overflow) || (page && overflow === 'visible')
  return { x: scrolls(style.overflowX), y: scrolls(style.overflowY) }
}
