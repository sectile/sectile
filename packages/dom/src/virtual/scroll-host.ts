import type { VirtualScrollport, VirtualizerEnvironment } from './virtual.contracts.js'
import type { VirtualInsets, VirtualPoint } from '@sectile/virtual/layout'
import type { VirtualSurfaceFrame } from '@sectile/virtual/surface'
import { createVirtualSurfaceFrame } from '@sectile/virtual/surface'
import { clientScale } from '../internal/client-scale.js'

export type VirtualScrollHost = readonly [
  ownerDocument: Document,
  scrollport: VirtualScrollport,
  geometryTarget: HTMLElement | null,
  view: Window | null,
  scrollElement: Element,
  viewportElement: Element,
  surface: HTMLElement,
]

export interface VirtualScrollPaint {
  jump(): void
  disconnect(): void
}

const scrollPaintHosts = /* @__PURE__ */ new WeakMap<HTMLElement, VirtualScrollPaint & { owners: number }>()

export function connectVirtualScrollPaint(element: HTMLElement | null): VirtualScrollPaint | undefined {
  const view = element?.ownerDocument.defaultView
  if (element === null || !view || typeof view.addEventListener !== 'function' || element.style === undefined) return undefined
  let paint = scrollPaintHosts.get(element)
  if (paint === undefined) {
    paint = createVirtualScrollPaint(element, view)
    scrollPaintHosts.set(element, paint)
  }
  const shared = paint
  shared.owners++
  let connected = true
  return {
    jump(): void { if (connected) shared.jump() },
    disconnect(): void {
      if (!connected) return
      connected = false
      if (--shared.owners !== 0) return
      scrollPaintHosts.delete(element)
      shared.disconnect()
    },
  }
}

function createVirtualScrollPaint(element: HTMLElement, view: Window): VirtualScrollPaint & { owners: number } {
  const property = 'background-image'
  const image = 'linear-gradient(transparent, transparent)'
  let restore: (() => void) | undefined
  let quiet: number | undefined
  let pointer: number | undefined

  const start = (computed = view.getComputedStyle(element)): boolean => {
    if (restore !== undefined) return true
    const style = element.style
    if (computed.backgroundImage !== 'none' || computed.backgroundAttachment !== 'scroll'
      || style.getPropertyPriority(property) !== '') return false
    const previous = style.getPropertyValue(property)
    // A painted overflow element keeps the scroll offset and the replacement
    // rows together on engines that otherwise present a compositor-only scroll.
    style.setProperty(property, image)
    const applied = style.getPropertyValue(property)
    if (applied === previous) return false
    restore = () => {
      if (style.getPropertyValue(property) !== applied || style.getPropertyPriority(property) !== '') return
      if (previous === '') style.removeProperty(property)
      else style.setProperty(property, previous)
    }
    return true
  }
  const silence = (): void => {
    if (quiet !== undefined) view.clearTimeout(quiet)
    quiet = undefined
  }
  const clearPaint = (): void => {
    silence()
    restore?.()
    restore = undefined
  }
  const waitForQuiet = (): void => {
    silence()
    const timeout = view.setTimeout(() => { if (quiet === timeout) clearPaint() }, 120)
    quiet = timeout
  }
  const removeReleaseListeners = (): void => {
    view.removeEventListener('pointerup', onRelease, true)
    view.removeEventListener('pointercancel', onRelease, true)
    view.removeEventListener('blur', onRelease)
  }
  const onRelease = (event: Event): void => {
    if ('pointerId' in event && event.pointerId !== pointer) return
    pointer = undefined
    removeReleaseListeners()
    waitForQuiet()
  }
  const onPointerDown = (event: PointerEvent): void => {
    if (event.target !== element || event.button !== 0 || event.pointerType === 'touch' || pointer !== undefined) return
    const style = view.getComputedStyle(element)
    const bounds = element.getBoundingClientRect()
    if (bounds.width === 0 || bounds.height === 0) return
    const x = (event.clientX - bounds.left) * element.offsetWidth / bounds.width
    const y = (event.clientY - bounds.top) * element.offsetHeight / bounds.height
    const left = Number.parseFloat(style.borderLeftWidth) || 0
    const right = element.offsetWidth - (Number.parseFloat(style.borderRightWidth) || 0)
    const top = Number.parseFloat(style.borderTopWidth) || 0
    const bottom = element.offsetHeight - (Number.parseFloat(style.borderBottomWidth) || 0)
    if (x < left || x >= right || y < top || y >= bottom) return
    const vertical = (x < element.clientLeft || x >= element.clientLeft + element.clientWidth)
      && element.scrollHeight > element.clientHeight
    const horizontal = (y < element.clientTop || y >= element.clientTop + element.clientHeight)
      && element.scrollWidth > element.clientWidth
    if ((!vertical && !horizontal) || !start(style)) return
    pointer = event.pointerId
    silence()
    view.addEventListener('pointerup', onRelease, true)
    view.addEventListener('pointercancel', onRelease, true)
    view.addEventListener('blur', onRelease)
  }

  element.addEventListener('pointerdown', onPointerDown, { passive: true })
  return {
    owners: 0,
    jump(): void {
      if (pointer === undefined && (restore !== undefined || start())) waitForQuiet()
    },
    disconnect(): void {
      element.removeEventListener('pointerdown', onPointerDown)
      removeReleaseListeners()
      clearPaint()
    },
  }
}

export function createScrollHost(
  scrollport: VirtualScrollport,
  surface: HTMLElement,
): VirtualScrollHost {
  const document = (scrollport as { readonly nodeType?: unknown }).nodeType === 9
    ? scrollport as Document
    : (scrollport as HTMLElement).ownerDocument
  const element = scrollport === document ? null : scrollport as HTMLElement
  requireOwned(surface, document)
  if (element === surface) throw new TypeError('distinct elements')
  const view = element === null ? document.defaultView : null
  const scrollingElement = element ?? document.scrollingElement
  if (scrollingElement === null || (element === null && view === null)) {
    throw new TypeError('browser view and scrolling element')
  }
  const root = element ?? (document.compatMode === 'BackCompat' ? document.body : document.documentElement)
  if (root === null) throw new TypeError('document viewport element')
  if (
    element === null
    && (surface === scrollingElement || surface === root || surface === document.body)
  ) throw new TypeError('distinct physical owners')
  return [document, scrollport, element, view, scrollingElement, root, surface]
}

/**
 * Whether the surface takes part in the layout of the page. It does not in a closed dialog or a hidden panel. A
 * document whose root has no box either has no layout at all, as in a test environment, and tells nothing.
 */
export function hostHasBox(host: VirtualScrollHost): boolean {
  return host[6].getClientRects?.().length !== 0 || !host[0].documentElement?.getClientRects?.().length
}

export function readHostSurfaceFrame(
  host: VirtualScrollHost,
  viewportInsets: VirtualInsets,
  previous?: VirtualSurfaceFrame,
): VirtualSurfaceFrame {
  const scroll = host[4]
  const surfaceRect = host[6].getBoundingClientRect()
  const geometry = host[2]
  const scrollportRect = geometry?.getBoundingClientRect()
  const scrollX = finiteOrZero(scroll.scrollLeft)
  const scrollY = finiteOrZero(scroll.scrollTop)
  // The origin is a place in the layout. A transform, such as that of a dialog that opens, changes only what is shown.
  const scaleX = clientScale(scrollportRect?.width ?? 0, finiteOrZero(geometry?.offsetWidth))
  const scaleY = clientScale(scrollportRect?.height ?? 0, finiteOrZero(geometry?.offsetHeight))
  let x = (surfaceRect.left - (scrollportRect?.left ?? 0)) / scaleX
    - Math.max(0, finiteOrZero(geometry?.clientLeft))
    + scrollX
  let y = (surfaceRect.top - (scrollportRect?.top ?? 0)) / scaleY
    - Math.max(0, finiteOrZero(geometry?.clientTop))
    + scrollY
  if (geometry === null && previous !== undefined) {
    x = stableDocumentOrigin(x, previous.origin.x, surfaceRect.left, scrollX)
    y = stableDocumentOrigin(y, previous.origin.y, surfaceRect.top, scrollY)
  }
  return createVirtualSurfaceFrame({
    origin: { x, y },
    viewportInsets,
  })
}

function stableDocumentOrigin(value: number, previous: number, rect: number, scroll: number): number {
  // Native rectangle/scroll arithmetic can introduce float32 roundoff after a
  // scroll. Cap its uncertainty so large page coordinates cannot hide flow shifts.
  const uncertainty = Math.min(1 / 64,
    (Math.abs(rect) + Math.abs(scroll) + Math.abs(previous)) * 2 ** -23)
  return Math.abs(value - previous) <= uncertainty ? previous : value
}

export function clampHostScroll(
  host: VirtualScrollHost,
  point: VirtualPoint,
  leftward: boolean,
): VirtualPoint {
  const scrollport = host[2]
  const maxX = scrollport !== null
    && finiteNonNegative(scrollport.scrollWidth)
    && finiteNonNegative(scrollport.clientWidth)
    ? Math.max(0, scrollport.scrollWidth - scrollport.clientWidth)
    : null
  const maxY = scrollport !== null
    && finiteNonNegative(scrollport.scrollHeight)
    && finiteNonNegative(scrollport.clientHeight)
    ? Math.max(0, scrollport.scrollHeight - scrollport.clientHeight)
    : null
  return Object.freeze({
    x: leftward ? Math.min(0, Math.max(-(maxX ?? Infinity), point.x))
      : maxX === null ? Math.max(0, point.x) : Math.min(Math.max(0, point.x), maxX),
    y: maxY === null ? Math.max(0, point.y) : Math.min(Math.max(0, point.y), maxY),
  })
}

export function hasLeftwardScroll(host: VirtualScrollHost): boolean {
  const style = host[0].defaultView?.getComputedStyle?.(host[4])
  return style?.direction === 'rtl' || style?.writingMode === 'vertical-rl' || style?.writingMode === 'sideways-rl'
}

export function requireOwned(element: HTMLElement, ownerDocument: Document): void {
  if (element.ownerDocument && element.ownerDocument !== ownerDocument) {
    throw new TypeError('scrollport document')
  }
}

function finiteNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0
}

function finiteOrZero(value: number | undefined): number {
  return Number.isFinite(value) ? value! : 0
}

export function browserEnvironment(ownerDocument: Document): VirtualizerEnvironment {
  const view = ownerDocument.defaultView
  if (view === null || typeof view.ResizeObserver !== 'function') {
    throw new TypeError('ResizeObserver')
  }
  return {
    requestFrame: view.requestAnimationFrame.bind(view),
    cancelFrame: view.cancelAnimationFrame.bind(view),
    createResizeObserver: (callback: ResizeObserverCallback): ResizeObserver =>
      new view.ResizeObserver(callback),
  }
}
