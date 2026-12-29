import type { StableID } from '@sectile/core'
import {
  getCarouselFit, getCarouselScrollOffset, resolveCarouselScroll,
  type CarouselEvent, type CarouselScrollLayout,
} from '@sectile/core/carousel'
import { sameStableIDOrder } from '@sectile/core/identity'
import type { CarouselController } from '../carousel.js'
import { holdsFocus } from './focus-loss.js'

export interface CarouselScrollerOptions<ID extends StableID = StableID> {
  readonly controller: Pick<CarouselController<ID>, 'configuration' | 'follow' | 'getPosition' | 'slides'>
  /** The element that scrolls. Its slides have one size, and it snaps to their starts. */
  readonly scroller: HTMLElement
  /** Gives the carousel what a person does here, as `handleEvent` of its connection does. */
  readonly handleEvent: (event: CarouselEvent<ID>) => void
  /**
   * How the slides move for a button, an indicator or the application. Defaults to `smooth`, and to `instant` for a
   * person who asked for less motion.
   */
  readonly getScrollBehavior?: (scroller: HTMLElement) => 'smooth' | 'instant'
}

export interface CarouselScrollerConnection<ID extends StableID = StableID> {
  setSlide(element: HTMLElement, id: ID): void
  /** Lets go of a slide whose element leaves the page. */
  releaseSlide(element: HTMLElement, id: ID): void
  disconnect(): void
}

interface Layout extends CarouselScrollLayout {
  readonly vertical: boolean
  /** Whether the slides follow each other to the left. */
  readonly backward: boolean
  /** The size of one slide, and of the place that shows them. */
  readonly size: number
  readonly extent: number
}

/** A browser rounds every length that it tells. */
const NEAR = 2
/** A scroll has ended once no event has come for this time. Not every supported browser has `scrollend`. */
const SETTLE_MS = 150
/** A scroll that has not begun by then does not begin, as on a page that nobody sees. */
const START_MS = 1000

/** The scrollers that had a connection before. What another one is scrolled to was done while the page had no scripts. */
const CONNECTED: WeakSet<HTMLElement> = /* @__PURE__ */ new WeakSet()

/**
 * Connects a carousel to an element that scrolls its slides. The browser moves them for a person, and the slide that is
 * nearest becomes the current one. A slide that becomes current in another way is scrolled to.
 *
 * A scroll event reads a constant number of lengths. A slide that becomes current writes at most one attribute for each
 * slide.
 */
export function connectCarouselScroller<ID extends StableID>(options: CarouselScrollerOptions<ID>): CarouselScrollerConnection<ID> {
  return new DOMCarouselScroller(options)
}

class DOMCarouselScroller<ID extends StableID> implements CarouselScrollerConnection<ID> {
  readonly #options: CarouselScrollerOptions<ID>
  readonly #elements = new Map<ID, HTMLElement>()
  readonly #observer: ResizeObserver | undefined
  readonly #unfollow: () => void
  /** What the layout belongs to, and the slide that was current when it was last looked at. */
  #ids: readonly ID[]
  #orientation: 'horizontal' | 'vertical' | undefined
  #index: number | null
  /** Null while the slides have no size, as in a tab that is not shown, or once they are others. */
  #layout: Layout | null = null
  /** Where the current slide belongs, once the scroller was sent there or a person brought it there. */
  #target: number | null = null
  /** Who moves the slides now. */
  #mover: 'person' | 'page' | null = null
  /** The slides that a person passes, and the last one. The owner may answer to each of them later. */
  readonly #passed = new Set<number>()
  #last: number | null = null
  /** Whether a person did something since the page began to move the slides, and how far these were from their place. */
  #touched = false
  #distance = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  #arrived: boolean

  public constructor(options: CarouselScrollerOptions<ID>) {
    const { controller, scroller } = options
    this.#options = options
    this.#ids = controller.slides.ids
    this.#orientation = controller.configuration.orientation
    this.#index = controller.getPosition().index
    this.#arrived = CONNECTED.has(scroller)
    CONNECTED.add(scroller)
    scroller.addEventListener('scroll', this.#scrolled, { passive: true })
    for (const type of ['touchstart', 'wheel']) scroller.addEventListener(type, this.#touch, { passive: true })
    const { ResizeObserver } = scroller.ownerDocument.defaultView ?? globalThis
    this.#observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { this.#measure() }) : undefined
    this.#unfollow = controller.follow(this.#changed)
    this.#observe()
  }

  public setSlide(element: HTMLElement, id: ID): void {
    if (this.#elements.get(id) === element) return
    this.#elements.set(id, element)
    this.#observe()
  }

  public releaseSlide(element: HTMLElement, id: ID): void {
    if (this.#elements.get(id) !== element) return
    this.#elements.delete(id)
    element.inert = false
    this.#observe()
  }

  public disconnect(): void {
    const { scroller } = this.#options
    this.#unfollow()
    this.#observer?.disconnect()
    this.#rest()
    scroller.removeEventListener('scroll', this.#scrolled)
    for (const type of ['touchstart', 'wheel']) scroller.removeEventListener(type, this.#touch)
    for (const element of this.#elements.values()) element.inert = false
    this.#elements.clear()
    this.#layout = null
  }

  /** Reads the layout once the browser has made it, which is before anything new is painted. */
  #observe(): void {
    const observer = this.#observer, first = this.#element(0)
    if (observer === undefined) return
    observer.disconnect()
    observer.observe(this.#options.scroller)
    if (first !== undefined) observer.observe(first)
  }

  readonly #changed = (): void => {
    const { controller } = this.#options, { slides: { ids }, configuration: { orientation } } = controller
    const { index } = controller.getPosition(), stays = index === this.#index
    this.#index = index
    if (!sameStableIDOrder(ids, this.#ids) || orientation !== this.#orientation) {
      this.#ids = ids
      this.#orientation = orientation
      // The elements of other slides are not there yet, and the present slide may have another place among them.
      this.#layout = null
      this.#observe()
    } else if (!stays && !(this.#mover === 'person' && index !== null && this.#passed.has(index))) {
      this.#rest()
      this.#show(false)
    }
  }

  readonly #touch = (): void => { this.#touched = true }

  readonly #scrolled = (): void => {
    // A browser that lays the slides out again scrolls as well.
    if (!this.#measure()) return
    const layout = this.#layout
    if (layout === null) return
    const offset = this.#offset(layout), distance = this.#target === null ? Infinity : Math.abs(offset - this.#target)
    if (this.#mover !== 'person') {
      if (distance <= NEAR) { this.#rest(); return }
      // A person may stop the slides on their way and move them elsewhere.
      if (this.#mover === 'page' && !(this.#touched && distance > this.#distance + NEAR)) {
        this.#distance = distance
        this.#wait(SETTLE_MS)
        return
      }
      // The carousel hears of a person who begins to move, which can stop its rotation.
      this.#pass(this.#index)
    }
    this.#wait(SETTLE_MS)
    const index = this.#nearest(layout)
    if (index !== this.#last) this.#pass(index)
  }

  /** Whether the slides lie as they did. Otherwise the current one is put in its place at once, whoever moved them. */
  #measure(): boolean {
    const before = this.#layout, layout = this.#read()
    if (before === layout || (before !== null && layout !== null && same(before, layout))) return true
    this.#layout = layout
    this.#target = null
    this.#rest()
    if (layout === null) return false
    const { controller, handleEvent } = this.#options
    const index = this.#arrived || this.#offset(layout) <= NEAR ? this.#index : this.#nearest(layout)
    // A style sheet can have brought the current slide there, which nobody did.
    if (index !== this.#index) {
      this.#pass(index)
      this.#wait(SETTLE_MS)
    } else this.#show(true)
    this.#arrived = true
    const { count, visible: shown } = controller.getPosition(), visible = getCarouselFit(count, layout)
    if (visible !== shown) handleEvent({ type: 'fit', visible })
    return false
  }

  #read(): Layout | null {
    const { controller: { slides: { size: count } }, scroller } = this.#options
    const first = this.#element(0), last = this.#element(count - 1), vertical = this.#orientation === 'vertical'
    if (first === undefined || last === undefined) return null
    const extent = vertical ? scroller.clientHeight : scroller.clientWidth
    const size = vertical ? first.offsetHeight : first.offsetWidth
    if (extent === 0 || size === 0) return null
    // These lengths leave out the scale of a popup that opens. The way to the last slide has the error of one length.
    const way = vertical ? last.offsetTop - first.offsetTop : last.offsetLeft - first.offsetLeft
    return {
      vertical, extent, size, backward: !vertical && way < 0,
      stride: count > 1 ? Math.abs(way) / (count - 1) : size,
      limit: Math.max(0, (vertical ? scroller.scrollHeight : scroller.scrollWidth) - extent),
    }
  }

  #element(index: number): HTMLElement | undefined {
    const id = this.#options.controller.slides.at(index)
    return id === null ? undefined : this.#elements.get(id)
  }

  /** How far the slides are scrolled from the first one, which is less than nothing where an end is elastic. */
  #offset({ vertical, backward }: Layout): number {
    const { scroller } = this.#options
    return vertical ? scroller.scrollTop : backward ? -scroller.scrollLeft : scroller.scrollLeft
  }

  #nearest(layout: Layout): number | null {
    return resolveCarouselScroll(this.#options.controller.getPosition(), this.#offset(layout), layout)
  }

  /** Brings the current slide to its place, unless a person moves the slides. */
  #show(instant: boolean): void {
    const layout = this.#layout
    if (layout === null) return
    const target = getCarouselScrollOffset(this.#index ?? 0, layout)
    if (target !== this.#target) this.#go(target, layout, instant)
    this.#cover(layout)
  }

  #go(target: number, layout: Layout, instant: boolean): void {
    const { scroller } = this.#options, distance = Math.abs(this.#offset(layout) - target)
    this.#target = target
    // Slides that are there already may be on their way to another place, which this ends.
    const behavior = instant || distance <= NEAR ? 'instant' : this.#behavior()
    if (behavior === 'smooth') {
      this.#mover = 'page'
      this.#touched = false
      this.#distance = distance
      this.#wait(START_MS)
    }
    scroller.scrollTo(layout.vertical ? { top: target, behavior } : { left: layout.backward ? -target : target, behavior })
  }

  #behavior(): 'smooth' | 'instant' {
    const { getScrollBehavior, scroller } = this.#options
    if (getScrollBehavior !== undefined) return getScrollBehavior(scroller)
    return scroller.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true ? 'instant' : 'smooth'
  }

  /** Makes the slide current that a person brings into view. */
  #pass(index: number | null): void {
    const { controller, handleEvent } = this.#options, id = index === null ? null : controller.slides.at(index)
    this.#mover = 'person'
    this.#last = index
    if (index === null || id === null) return
    this.#passed.add(index)
    handleEvent({ type: 'interact', move: { type: 'focus', id } })
  }

  #wait(delayMs: number): void {
    clearTimeout(this.#timer)
    this.#timer = setTimeout(this.#stopped, delayMs)
  }

  #rest(): void {
    clearTimeout(this.#timer)
    this.#mover = null
    this.#passed.clear()
  }

  /** The slides do not move any more, and nobody has seen them arrive. */
  readonly #stopped = (): void => {
    const layout = this.#layout, page = this.#mover === 'page'
    this.#rest()
    if (layout === null) return
    // The browser still brings the slide of a person to its place. One that the owner refused goes back.
    const accepted = !page && this.#nearest(layout) === this.#index
    this.#target = accepted ? getCarouselScrollOffset(this.#index ?? 0, layout) : null
    this.#show(page)
  }

  /** Takes the slides that nobody sees out of the reach of Tab and of assistive technology. */
  #cover(layout: Layout): void {
    const { slides } = this.#options.controller, { stride, size, extent } = layout
    const offset = getCarouselScrollOffset(this.#index ?? 0, layout)
    for (const [id, element] of this.#elements) {
      const index = slides.indexOf(id)
      if (index === null) continue
      const start = index * stride - offset, seen = start + size > NEAR && start < extent - NEAR
      // A slide with the focus keeps it, and is looked at again with the next change.
      const inert = !seen && !holdsFocus(element)
      if (element.inert !== inert) element.inert = inert
    }
  }
}

function same(left: Layout, right: Layout): boolean {
  return left.vertical === right.vertical && left.backward === right.backward && left.size === right.size
    && left.extent === right.extent && left.stride === right.stride && left.limit === right.limit
}
