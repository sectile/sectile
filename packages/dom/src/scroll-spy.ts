import { failResult, okResult, type Result } from '@sectile/core/result'
import { intersectRects, type Rect } from '@sectile/core/geometry'
import { isWellFormedPlainText } from '@sectile/core/text'
import { createExtentIndex, type ExtentIndex } from '@sectile/virtual/extent-index'
import { readViewportRect } from './internal/viewport.js'

export type ScrollSpyErrorCode = 'dom.scroll-spy-invalid' | 'dom.scroll-spy-unavailable' | 'dom.scroll-spy-disposed' | 'dom.scroll-spy-reentrant'
export type ScrollSpyHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6
export interface ScrollSpyHeading { readonly id: string; readonly label: string; readonly level: ScrollSpyHeadingLevel; readonly depth: number }
export interface ScrollSpySnapshot {
  readonly headings: readonly ScrollSpyHeading[]
  /** Continuous row coordinates; each heading owns the interval until the next. */
  readonly start: number; readonly end: number
  /** Inclusive visible row bounds, or -1/-1 for an empty intersection. */
  readonly first: number; readonly last: number
}
const activeIndex = (snapshot: ScrollSpySnapshot): number => {
  const atEnd = snapshot.start > 0 && snapshot.end === snapshot.headings.length
  return atEnd ? snapshot.last : snapshot.first
}
export function getScrollSpyActiveHeading(snapshot: ScrollSpySnapshot): ScrollSpyHeading | undefined {
  return snapshot.headings[activeIndex(snapshot)]
}
/**
 * How far the reading line has moved through the active heading's interval, from 0 to 1.
 * It is 0 when the article end selected a heading that the reading line has not reached.
 */
export function getScrollSpyActiveProgress(snapshot: ScrollSpySnapshot): number {
  const index = activeIndex(snapshot)
  return index < 0 ? 0 : Math.max(0, Math.min(1, snapshot.start - index))
}

export interface ScrollSpyOptions {
  /** Unique stable prefix for IDs assigned to headings that have no authored ID. */
  readonly id: string
  readonly content: HTMLElement
  /** Ignore one presentation subtree, including its own mutation feedback. */
  readonly exclude?: HTMLElement
  readonly scrollRoot?: HTMLElement | Document
  readonly levels?: readonly ScrollSpyHeadingLevel[]
  /**
   * Track the elements matching this selector instead of headings, such as `section[id]`.
   * A matched heading keeps its level; other elements take their nesting depth among the matches.
   * Labels come from `aria-label`, `aria-labelledby`, the first heading inside, then the text.
   */
  readonly selector?: string
  /**
   * Occluded block-start pixels inside the actual visible scrollport.
   * Defaults to the scroll root's `scroll-padding-top`.
   */
  readonly offset?: number
  readonly onChange: (snapshot: ScrollSpySnapshot) => void
  readonly onError?: (error: import('@sectile/core').SectileError<ScrollSpyErrorCode>) => void
}
export interface ScrollSpyNavigationOptions {
  readonly behavior?: ScrollBehavior
  readonly focus?: boolean
  readonly hash?: 'push' | 'replace'
}
export interface ScrollSpyConnection {
  getSnapshot(): ScrollSpySnapshot
  refresh(): Result<ScrollSpySnapshot, ScrollSpyErrorCode>
  scrollToHeading(id: string, options?: ScrollSpyNavigationOptions): Result<boolean, ScrollSpyErrorCode>
  disconnect(): void
}
const empty: ScrollSpySnapshot = /* @__PURE__ */ Object.freeze({ headings: Object.freeze([]), start: 0, end: 0, first: -1, last: -1 })
const capacity = /* @__PURE__ */ (() => createExtentIndex([]).maxItems)()
const invalid = (message: string): Result<never, ScrollSpyErrorCode> => failResult('construction', 'dom.scroll-spy-invalid', message)
const disposed = (): Result<never, ScrollSpyErrorCode> => failResult('construction', 'dom.scroll-spy-disposed', 'ScrollSpy is disconnected')
const validID = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && !/\s/u.test(value) && isWellFormedPlainText(value)
interface Host {
  content: HTMLElement; root: HTMLElement | Document; document: Document; view: Window & typeof globalThis
  exclude: HTMLElement | undefined
  change: ScrollSpyOptions['onChange'] | undefined; error: ScrollSpyOptions['onError']
}

/** Observe one scoped outline. Scroll, fragment and focus effects require an explicit navigation call. */
export function connectScrollSpy(options: ScrollSpyOptions): Result<ScrollSpyConnection, ScrollSpyErrorCode> {
  const content = options.content, document = content?.ownerDocument, view = document?.defaultView
  const root = options.scrollRoot ?? document, id = options.id, offset = options.offset
  const levels = options.levels ?? [2, 3], custom = options.selector
  if (custom !== undefined && (options.levels !== undefined || typeof custom !== 'string' || !custom.trim() || !validSelector(content, custom))) {
    return invalid('ScrollSpy requires either heading levels or one valid section selector')
  }
  if (!content || content.nodeType !== 1 || !document || !view || !root || !validID(id)
    || offset !== undefined && (!Number.isFinite(offset) || offset < 0) || typeof options.onChange !== 'function'
    || options.onError !== undefined && typeof options.onError !== 'function'
    || options.exclude !== undefined && (!options.exclude || options.exclude.nodeType !== 1 || options.exclude.ownerDocument !== document || options.exclude === content || options.exclude.contains(content))
    || !Array.isArray(levels) || !levels.length || levels.length > 6 || new Set(levels).size !== levels.length
    || levels.some(level => !Number.isInteger(level) || level < 1 || level > 6)
    || root !== document && (root.nodeType !== 1 || root.ownerDocument !== document || !root.contains(content))) {
    return invalid('ScrollSpy requires one content/root document, a unique ID, valid heading levels and a finite nonnegative offset')
  }
  const selector = custom ?? levels.map(level => 'h' + level).join(',')
  if (typeof view.ResizeObserver !== 'function' || typeof view.MutationObserver !== 'function'
    || typeof view.requestAnimationFrame !== 'function' || typeof view.cancelAnimationFrame !== 'function') {
    return failResult('construction', 'dom.scroll-spy-unavailable', 'ScrollSpy requires native frame, resize and mutation observation')
  }
  return connect({ content, root, document, view, exclude: options.exclude, change: options.onChange, error: options.onError }, id, selector, offset)
}

function validSelector(content: HTMLElement | undefined, selector: string): boolean {
  try { content?.matches(selector); return true } catch { return false }
}

const headingTag = /^H([1-6])$/u
const textOf = (element: Element | null | undefined): string => element?.textContent?.trim() ?? ''

/** Approximate the accessible name of a tracked section without walking the full name computation. */
function sectionLabel(element: HTMLElement): string {
  if (headingTag.test(element.tagName)) return textOf(element)
  const label = element.getAttribute('aria-label')?.trim()
  if (label) return label
  const scope = element.getRootNode() as Document | ShadowRoot
  const named = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/u)
    .map(id => id ? textOf(scope.getElementById?.(id)) : '').filter(Boolean).join(' ')
  return named || textOf(element.querySelector('h1,h2,h3,h4,h5,h6')) || textOf(element)
}

interface Frame { readonly left: number; readonly top: number; readonly x: number; readonly y: number }
const documentFrame: Frame = /* @__PURE__ */ Object.freeze({ left: 0, top: 0, x: 1, y: 1 })
/** Transform scale from layout to client pixels. Differences within a pixel are layout rounding, not a transform. */
const clientScale = (client: number, layout: number): number => client > 0 && layout > 0 && Math.abs(client - layout) > 1 ? client / layout : 1

/** Pixel length of a computed block-start scroll padding or margin; percentages and `auto` count as zero. */
function scrollInset(value: string): number {
  if (!value.endsWith('px')) return 0
  const pixels = Number.parseFloat(value)
  return Number.isFinite(pixels) && pixels > 0 ? pixels : 0
}

function connect(initial: Host, prefix: string, selector: string, explicitOffset: number | undefined): Result<ScrollSpyConnection, ScrollSpyErrorCode> {
  let offset = explicitOffset ?? 0
  let host: Host | undefined = initial, snapshot = empty, headings: HTMLElement[] = [], ancestors: HTMLElement[] = []
  let visibleHeadings = new Set<HTMLElement>()
  let index: ExtentIndex | undefined, origin = 0, generated = 0
  let flowClip: Rect | null = null, localViewport: Rect | null = null
  let frame: number | undefined, dirty = true, collect = true, clipping = true, running = false
  let navigating = false
  let focusTarget: HTMLElement | undefined
  const owned = new Map<HTMLElement, string>()
  const restore = (element: HTMLElement, id: string): void => { if (element.id === id) element.removeAttribute('id') }
  const restoreFocusTarget = (): void => {
    const target = focusTarget
    if (!target) return
    focusTarget = undefined
    target.removeEventListener('blur', restoreFocusTarget)
    if (target.getAttribute('tabindex') === '-1') target.removeAttribute('tabindex')
  }
  const focusHeading = (heading: HTMLElement): void => {
    if (focusTarget !== heading) restoreFocusTarget()
    if (!host) return
    if (!heading.hasAttribute('tabindex')) {
      focusTarget = heading
      heading.addEventListener('blur', restoreFocusTarget)
      heading.setAttribute('tabindex', '-1')
    }
    try { if (host) heading.focus({ preventScroll: true }) }
    finally {
      const root = heading.getRootNode() as Document | ShadowRoot
      if (focusTarget === heading && root.activeElement !== heading) restoreFocusTarget()
    }
  }
  const notify = (next: ScrollSpySnapshot): void => { snapshot = next; host?.change?.(next) }
  const scrollTop = (): number => {
    const h = host!; return h.root === h.document ? h.view.scrollY : (h.root as HTMLElement).scrollTop
  }
  /** The scroll root's client-box origin in client pixels and its transform scale. */
  const rootFrame = (): Frame => {
    const h = host!; if (h.root === h.document) return documentFrame
    const element = h.root as HTMLElement, box = element.getBoundingClientRect()
    const x = clientScale(box.width, element.offsetWidth), y = clientScale(box.height, element.offsetHeight)
    return { left: box.left + element.clientLeft * x, top: box.top + element.clientTop * y, x, y }
  }
  const measureClip = (): Frame => {
    const h = host!, viewport = readViewportRect(h.document, h.view)
    const root = h.root === h.document ? undefined : h.root as HTMLElement
    const frame = rootFrame(), { left, top } = frame
    if (explicitOffset === undefined) offset = scrollInset(h.view.getComputedStyle(root ?? h.document.documentElement).scrollPaddingTop)
    const xOffset = root ? root.scrollLeft : h.view.scrollX, yOffset = scrollTop()
    // Flow coordinates are the root's unscaled layout pixels, offset by its scroll position.
    const flowX = (client: number): number => (client - left) / frame.x + xOffset
    const flowY = (client: number): number => (client - top) / frame.y + yOffset
    const contentBox = h.content.getBoundingClientRect(), x = Math.min(0, flowX(contentBox.left)), y = Math.min(0, flowY(contentBox.top))
    const scroller = root ?? h.document.scrollingElement
    let flow: Rect | null = { x, y, width: Math.max(scroller?.scrollWidth ?? 0, flowX(contentBox.right), viewport.width + xOffset) - x,
      height: Math.max(scroller?.scrollHeight ?? 0, flowY(contentBox.bottom), viewport.height + yOffset) - y }
    let visible: Rect | null = root ? intersectRects(viewport, { x: left, y: top, width: root.clientWidth * frame.x, height: root.clientHeight * frame.y }) : viewport
    for (const element of ancestors) {
      const style = h.view.getComputedStyle(element), x = /^(auto|scroll|hidden|clip)$/u.test(style.overflowX), y = /^(auto|scroll|hidden|clip)$/u.test(style.overflowY)
      if (!x && !y) continue
      const inside = !root || root.contains(element), previous = inside ? flow : visible
      if (!previous) continue
      const box = element.getBoundingClientRect()
      // Inside the root, clips stay in layout pixels; outside, they use their own client scale.
      const scaleX = inside ? frame.x : clientScale(box.width, element.offsetWidth), scaleY = inside ? frame.y : clientScale(box.height, element.offsetHeight)
      const clientX = box.left + element.clientLeft * scaleX, clientY = box.top + element.clientTop * scaleY
      const clipped = intersectRects(previous, {
        x: x ? inside ? flowX(clientX) : clientX : previous.x,
        y: y ? inside ? flowY(clientY) : clientY : previous.y,
        width: x ? element.clientWidth * (inside ? 1 : scaleX) : previous.width, height: y ? element.clientHeight * (inside ? 1 : scaleY) : previous.height,
      })
      if (inside) flow = clipped; else visible = clipped
    }
    flowClip = flow
    localViewport = visible ? { x: (visible.x - left) / frame.x, y: (visible.y - top) / frame.y, width: visible.width / frame.x, height: visible.height / frame.y } : null
    return frame
  }
  const resize = (): void => { dirty = true; clipping = true; schedule() }
  const windowResize = (): void => { collect = true; resize() }
  const viewport = (): void => { clipping = true; schedule() }
  const observer = new initial.view.ResizeObserver(entries => {
    const h = host
    if (h) for (const entry of entries) {
      const element = entry.target
      if (element instanceof h.view.HTMLElement && element.matches(selector)
        && (element.getClientRects().length > 0) !== visibleHeadings.has(element)) { collect = true; break }
    }
    resize()
  })
  /** Observe or release the flow boxes of one subtree. The presentation subtree keeps only its root box observed. */
  const track = (element: Element, observe: boolean): void => {
    const exclude = host!.exclude, pending = [element]
    for (let next = pending.pop(); next; next = pending.pop()) {
      if (observe) observer.observe(next); else observer.unobserve(next)
      if (next !== exclude) for (let child = next.lastElementChild; child; child = child.previousElementSibling) pending.push(child)
    }
  }
  /** Match the observed boxes of a changed subtree to where it is now, whatever order its records arrived in. */
  const place = (node: Node): void => {
    if (node.nodeType !== 1) return
    const h = host!, element = node as Element
    track(element, element !== h.content && h.content.contains(element) && !(h.exclude && h.exclude !== element && h.exclude.contains(element)))
  }
  /** Keep flow observation current from changed subtrees only; returns whether a record concerns article content. */
  const apply = (records: readonly MutationRecord[]): boolean => {
    const h = host!; let changed = false
    for (const record of records) {
      if (h.exclude?.contains(record.target)) continue
      changed = true
      if (record.type !== 'childList') continue
      for (const node of record.removedNodes) place(node)
      for (const node of record.addedNodes) place(node)
    }
    return changed
  }
  const mutations = new initial.view.MutationObserver(records => {
    if (!host) return
    if (apply(records) || !records.length) { collect = true; resize() }
  })
  const discover = (): Result<readonly ScrollSpyHeading[], ScrollSpyErrorCode> => {
    const h = host!, nodes = h.content.querySelectorAll<HTMLElement>(selector)
    if (nodes.length > capacity) return invalid('ScrollSpy exceeds the canonical extent capacity')
    // Hidden-ancestor facts are resolved once per ancestor shared by the candidates, not for the whole content subtree.
    const contentExcluded = h.content.closest('[hidden],[inert],[aria-hidden="true"]') !== null, exclusion = new Map<Element, boolean>(), path: Element[] = []
    const excluded = (element: Element): boolean => {
      let state = contentExcluded
      for (let node: Element | null = element; node && node !== h.content; node = node.parentElement) {
        const known = exclusion.get(node)
        if (known !== undefined) { state = known; break }
        path.push(node)
      }
      for (let node = path.pop(); node; node = path.pop()) {
        state ||= node === h.exclude || node.hasAttribute('hidden') || node.hasAttribute('inert') || node.getAttribute('aria-hidden') === 'true'
        exclusion.set(node, state)
      }
      return state
    }
    const next: HTMLElement[] = [], metadata: ScrollSpyHeading[] = [], ids = new Set<string>(), keep = new Set<HTMLElement>(), assign = new Map<HTMLElement, string>(), stack: number[] = []
    const sections: HTMLElement[] = []
    for (const element of nodes) {
      const label = sectionLabel(element)
      if (!label || excluded(element) || !element.getClientRects().length) continue
      if (!isWellFormedPlainText(label)) return invalid('Heading labels require well-formed plain text')
      let id = element.id
      if (!id) {
        if (generated === Number.MAX_SAFE_INTEGER) return invalid('Generated heading identity capacity exhausted')
        id = prefix + '-heading-' + (++generated); assign.set(element, id)
      }
      const collision = h.document.getElementById(id)
      if (!validID(id) || ids.has(id) || collision !== null && collision !== element) return invalid('Heading IDs must be valid and unique')
      const tag = headingTag.exec(element.tagName)
      let level: ScrollSpyHeadingLevel
      if (tag) level = Number(tag[1]) as ScrollSpyHeadingLevel
      else {
        while (sections.length && !sections[sections.length - 1]!.contains(element)) sections.pop()
        level = Math.min(6, sections.length + 1) as ScrollSpyHeadingLevel
        sections.push(element)
      }
      while (stack.length && stack[stack.length - 1]! >= level) stack.pop()
      metadata.push(Object.freeze({ id, label, level, depth: stack.length })); stack.push(level)
      ids.add(id); keep.add(element); next.push(element)
    }
    if (focusTarget && !keep.has(focusTarget)) restoreFocusTarget()
    for (const [element, id] of owned) if (!keep.has(element) || element.id !== id) { restore(element, id); owned.delete(element) }
    for (const [element, id] of assign) { element.id = id; owned.set(element, id) }
    headings = next; visibleHeadings = keep
    // Pending records were read by this discovery, and generated IDs are its own feedback; only their subtrees remain to place.
    apply(mutations.takeRecords())
    const root = h.root === h.document ? undefined : h.root
    let depth = 0, moved = false
    for (let element = h.content.parentElement; element && !moved; element = element.parentElement) {
      if (element !== root) moved = ancestors[depth++] !== element
    }
    if (moved || depth !== ancestors.length) attach()
    return okResult(Object.freeze(metadata))
  }
  /** Observe the current ancestor chain; a former ancestor keeps its box observed only when it now belongs to the content flow. */
  const attach = (): void => {
    const h = host!, root = h.root === h.document ? undefined : h.root
    for (const element of ancestors) if (!element.contains(h.content)) { if (h.content.contains(element)) place(element); else observer.unobserve(element) }
    ancestors = []
    for (let element = h.content.parentElement; element; element = element.parentElement) if (element !== root) { ancestors.push(element); observer.observe(element) }
    apply(mutations.takeRecords()); mutations.disconnect()
    mutations.observe(h.content, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['id', 'hidden', 'inert', 'aria-hidden', 'class', 'style'] })
    for (const element of ancestors) mutations.observe(element, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'inert', 'aria-hidden'] })
  }
  const project = (edge: number): number => {
    if (!index || edge < origin) return 0
    const local = edge - origin
    if (local >= index.totalExtent) return index.size
    const location = index.locateOffset(local)
    return location ? location.index + location.offsetWithin / (location.extent.kind === 'unknown' ? location.extent.fallback : location.extent.value) : 0
  }
  const flush = (): Result<ScrollSpySnapshot, ScrollSpyErrorCode> => {
    if (!host) return disposed()
    if (running) return failResult('construction', 'dom.scroll-spy-reentrant', 'ScrollSpy is already delivering native measurements')
    if (frame !== undefined) { host.view.cancelAnimationFrame(frame); frame = undefined }
    running = true
    try {
      let metadata = snapshot.headings
      if (collect) { const result = discover(); if (!result.ok) return result; metadata = result.value; collect = false; dirty = true }
      const top = scrollTop()
      if (dirty) {
        const h = host, frame = rootFrame()
        // A section starts where navigation places it, above its scroll margin.
        let previous = Number.NEGATIVE_INFINITY
        const positions = headings.map(element => {
          const edge = (element.getBoundingClientRect().top - frame.top) / frame.y + top
          // Out-of-order edges stay as measured so the block-flow check below rejects them.
          previous = edge < previous ? edge : Math.max(previous, edge - scrollInset(h.view.getComputedStyle(element).scrollMarginTop))
          return previous
        })
        const end = h.root === h.content ? h.content.scrollHeight : (h.content.getBoundingClientRect().bottom - frame.top) / frame.y + top
        if (!Number.isFinite(end) || positions.some((position, i) => !Number.isFinite(position) || position > end || i > 0 && position < positions[i - 1]!
          || !Number.isFinite((positions[i + 1] ?? end) - position))) return invalid('ScrollSpy requires finite normal block-flow heading positions')
        origin = positions[0] ?? end
        index = createExtentIndex(positions.map((position, i) => ({ kind: 'exact', value: (positions[i + 1] ?? end) - position })))
        dirty = false
      }
      if (clipping) { measureClip(); clipping = false }
      const left = host.root === host.document ? host.view.scrollX : (host.root as HTMLElement).scrollLeft
      const visible = flowClip && localViewport && intersectRects(flowClip, { ...localViewport, x: localViewport.x + left, y: localViewport.y + top })
      const startEdge = visible ? visible.y + Math.min(offset, visible.height) : top, endEdge = visible ? visible.y + visible.height : startEdge
      const start = project(startEdge), end = Math.max(start, project(endEdge))
      const next = Object.freeze({ headings: metadata, start, end, first: end > start ? Math.floor(start) : -1, last: end > start ? Math.ceil(end) - 1 : -1 })
      if (metadata !== snapshot.headings || start !== snapshot.start || end !== snapshot.end) notify(next)
      return okResult(host ? snapshot : empty)
    } finally { running = false }
  }
  const deliver = (): void => {
    frame = undefined; if (!host) return
    report(flush())
  }
  const report = (result: Result<ScrollSpySnapshot, ScrollSpyErrorCode>): Result<ScrollSpySnapshot, ScrollSpyErrorCode> => {
    if (!result.ok && result.error.code !== 'dom.scroll-spy-reentrant' && host) {
      collect = true; dirty = true; clipping = true
      if (snapshot !== empty) notify(empty)
      host?.error?.(result.error)
    }
    return result
  }
  function schedule(): void { if (host && frame === undefined) frame = host.view.requestAnimationFrame(deliver) }
  const onScroll = (event: Event): void => {
    const h = host; if (!h) return
    const target = event.target
    if (target === h.root || h.root === h.document && (target === h.view || target === h.document)) { schedule(); return }
    if (target === h.view || target === h.document) { viewport(); return }
    if (target instanceof h.view.Element && h.content.contains(target)) { dirty = true; schedule() }
    else if (target instanceof h.view.Element && target.contains(h.content)) {
      if (h.root !== h.document && h.root.contains(target)) dirty = true
      viewport()
    }
  }
  const disconnect = (): void => {
    const h = host; if (!h) return; host = undefined
    h.view.removeEventListener('scroll', onScroll, true); h.view.removeEventListener('resize', windowResize)
    if (h.root !== h.document) h.root.removeEventListener('scroll', onScroll)
    h.view.visualViewport?.removeEventListener('resize', viewport); h.view.visualViewport?.removeEventListener('scroll', viewport)
    h.document.fonts?.removeEventListener('loadingdone', resize); h.document.fonts?.removeEventListener('loadingerror', resize)
    observer.disconnect(); mutations.disconnect()
    if (frame !== undefined) h.view.cancelAnimationFrame(frame)
    frame = undefined; h.change = undefined; h.error = undefined
    restoreFocusTarget()
    for (const [element, id] of owned) restore(element, id)
    owned.clear(); visibleHeadings.clear(); headings = []; ancestors = []; index = undefined; snapshot = empty; flowClip = null; localViewport = null
  }
  const scrollToHeading = (id: string, options: ScrollSpyNavigationOptions = {}): Result<boolean, ScrollSpyErrorCode> => {
    const h = host
    if (!h) return disposed()
    if (navigating) return failResult('transition-rejection', 'dom.scroll-spy-reentrant', 'ScrollSpy is already navigating to a heading')
    if (!validID(id) || options === null || typeof options !== 'object') return invalid('ScrollSpy navigation requires a heading ID and navigation options')
    const { behavior = 'auto', focus = false, hash } = options
    if ((behavior !== 'auto' && behavior !== 'smooth' && behavior !== 'instant') || typeof focus !== 'boolean'
      || (hash !== undefined && hash !== 'push' && hash !== 'replace')) return invalid('Invalid ScrollSpy navigation options')
    if (snapshot === empty) return okResult(false)
    const scope = h.content.getRootNode()
    const heading = (scope.nodeType === 11 ? scope as DocumentFragment : h.document).getElementById(id)
    if (!(heading instanceof h.view.HTMLElement) || !visibleHeadings.has(heading) || !h.content.contains(heading)
      || h.exclude?.contains(heading) || !heading.getClientRects().length || heading.closest('[hidden],[inert],[aria-hidden="true"]')) return okResult(false)
    const documentRoot = h.root === h.document
    const scroller = documentRoot ? h.document.scrollingElement : h.root as HTMLElement
    const target = documentRoot ? h.view : scroller
    if (!scroller || !target || typeof target.scrollTo !== 'function') return failResult('construction', 'dom.scroll-spy-unavailable', 'ScrollSpy requires a scrollable root')
    navigating = true
    try {
      const frame = measureClip()
      const visibleStart = localViewport ? localViewport.y + Math.min(offset, localViewport.height) : offset
      const margin = Number.parseFloat(h.view.getComputedStyle(heading).scrollMarginTop) || 0
      const maximum = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
      const requested = scrollTop() + (heading.getBoundingClientRect().top - frame.top) / frame.y - visibleStart - margin
      if (!Number.isFinite(requested)) return invalid('ScrollSpy requires finite heading coordinates')
      const reducedMotion = h.view.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
      target.scrollTo({ top: Math.max(0, Math.min(maximum, requested)), behavior: reducedMotion ? 'instant' : behavior })
      if (!host) return disposed()
      if (focus) focusHeading(heading)
      if (!host) return disposed()
      if (hash) {
        const fragment = `#${encodeURIComponent(id)}`
        if (h.view.location.hash !== fragment) {
          const history = h.view.history
          if (hash === 'push') history.pushState(history.state, '', fragment)
          else history.replaceState(history.state, '', fragment)
        }
      }
    } catch {
      return failResult('transition-rejection', 'dom.scroll-spy-unavailable', 'ScrollSpy navigation could not complete')
    } finally { navigating = false }
    return okResult(true)
  }
  initial.view.addEventListener('scroll', onScroll, { capture: true, passive: true }); initial.view.addEventListener('resize', windowResize, { passive: true })
  if (initial.root !== initial.document) initial.root.addEventListener('scroll', onScroll, { passive: true })
  initial.view.visualViewport?.addEventListener('resize', viewport, { passive: true }); initial.view.visualViewport?.addEventListener('scroll', viewport, { passive: true })
  initial.document.fonts?.addEventListener('loadingdone', resize); initial.document.fonts?.addEventListener('loadingerror', resize)
  // Every content flow box is observed once; mutation records then add and release only the subtrees they change.
  track(initial.content, true); attach()
  if (initial.root !== initial.document && initial.root !== initial.content) observer.observe(initial.root as HTMLElement)
  let first: Result<ScrollSpySnapshot, ScrollSpyErrorCode>
  try { first = flush() } catch (error) { disconnect(); throw error }
  if (!first.ok) { disconnect(); return first }
  return okResult(Object.freeze({ getSnapshot: () => snapshot, refresh: () => { collect = true; dirty = true; clipping = true; return report(flush()) }, scrollToHeading, disconnect }))
}
