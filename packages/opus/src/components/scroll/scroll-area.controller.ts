import { computed, readonly, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { clientRectToLocal, elementViewportFrame } from '../../utils/element-geometry'
import { prefersReducedMotion } from '../../utils/reduced-motion'

export const scrollEdges = ['top', 'right', 'bottom', 'left'] as const
export type ScrollEdge = typeof scrollEdges[number]
type ScrollElement = MaybeRefOrGetter<HTMLElement | null | undefined>

export interface ScrollAreaOptions {
  content?: ScrollElement
}

export interface ScrollToElementOptions {
  axis?: 'horizontal' | 'vertical' | 'both'
  align?: 'nearest' | 'center'
  behavior?: ScrollBehavior
}

export interface ScrollPosition {
  left?: number | undefined
  top?: number | undefined
  behavior?: ScrollBehavior | undefined
}

export interface ScrollState {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly scrollWidth: number
  readonly scrollHeight: number
  readonly distance: Readonly<Record<ScrollEdge, number>>
  readonly atEdge: Readonly<Record<ScrollEdge, boolean>>
}

function scrollState(x = 0, y = 0, width = 0, height = 0, scrollWidth = 0, scrollHeight = 0): ScrollState {
  const distance = {
    top: y,
    right: Math.max(0, scrollWidth - width - x),
    bottom: Math.max(0, scrollHeight - height - y),
    left: x,
  }
  return {
    x, y, width, height, scrollWidth, scrollHeight, distance,
    atEdge: {
      top: isAtScrollEdge(y), right: isAtScrollEdge(distance.right),
      bottom: isAtScrollEdge(distance.bottom), left: isAtScrollEdge(x),
    },
  }
}

function clampOffset(value: number, max: number) {
  return Math.max(0, Math.min(value, max))
}

export function isAtScrollEdge(distance: number) {
  return distance <= 1
}

export function horizontalScrollOffset(scrollLeft: number, maximum: number, rtl: boolean) {
  return clampOffset(scrollLeft + (rtl ? maximum : 0), maximum)
}

export function useScrollArea(target: ScrollElement, options: ScrollAreaOptions = {}) {
  const element = computed(() => toValue(target) ?? null)
  const state = shallowRef(scrollState())
  const isScrolling = ref(false)

  function refresh() {
    const node = element.value
    const width = node?.clientWidth ?? 0
    const height = node?.clientHeight ?? 0
    const scrollWidth = node?.scrollWidth ?? 0
    const scrollHeight = node?.scrollHeight ?? 0
    const maxX = Math.max(0, scrollWidth - width)
    const rtl = node !== null && getComputedStyle(node).direction === 'rtl'
    const x = horizontalScrollOffset(node?.scrollLeft ?? 0, maxX, rtl)
    const y = clampOffset(node?.scrollTop ?? 0, Math.max(0, scrollHeight - height))
    const previous = state.value
    if (x !== previous.x || y !== previous.y || width !== previous.width || height !== previous.height ||
      scrollWidth !== previous.scrollWidth || scrollHeight !== previous.scrollHeight) {
      state.value = scrollState(x, y, width, height, scrollWidth, scrollHeight)
    }
    return state.value
  }

  watch([element, () => toValue(options.content)], ([node, content], _, onCleanup) => {
    if (!node) {
      refresh()
      return
    }
    // The observer's first callback measures after the browser's own layout, so mounting does not force one.

    let idle: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      clearTimeout(idle)
      isScrolling.value = false
    }
    const scroll = () => {
      refresh()
      isScrolling.value = true
      clearTimeout(idle)
      idle = setTimeout(settle, 150)
    }
    const resize = new ResizeObserver(refresh)
    resize.observe(node)
    if (content && content !== node) resize.observe(content)
    const mutations = new MutationObserver(refresh)
    mutations.observe(content ?? node, { childList: true, subtree: true, characterData: true })
    node.addEventListener('scroll', scroll, { passive: true })
    node.addEventListener('scrollend', settle)
    node.addEventListener('load', refresh, true)
    onCleanup(() => {
      settle()
      resize.disconnect()
      mutations.disconnect()
      node.removeEventListener('scroll', scroll)
      node.removeEventListener('scrollend', settle)
      node.removeEventListener('load', refresh, true)
    })
  }, { immediate: true, flush: 'post' })

  function scrollTo({ left, top, behavior }: ScrollPosition) {
    const node = element.value
    if (!node) return
    const current = refresh()
    const maxX = Math.max(0, current.scrollWidth - current.width)
    const rtl = getComputedStyle(node).direction === 'rtl'
    const x = clampOffset(left ?? current.x, maxX) - (rtl ? maxX : 0)
    const y = clampOffset(top ?? current.y, current.scrollHeight - current.height)
    const resolved = prefersReducedMotion(node.ownerDocument) ? 'instant' : behavior
    node.scrollTo({ left: x, top: y, ...(resolved === undefined ? {} : { behavior: resolved }) })
  }

  function scrollBy({ left = 0, top = 0, behavior }: ScrollPosition) {
    const current = refresh()
    scrollTo({ left: current.x + left, top: current.y + top, behavior })
  }

  function scrollToEdge(edge: ScrollEdge, behavior?: ScrollBehavior) {
    const current = refresh()
    if (edge === 'top' || edge === 'bottom') {
      scrollTo({ top: edge === 'top' ? 0 : current.scrollHeight - current.height, behavior })
    } else {
      scrollTo({ left: edge === 'left' ? 0 : current.scrollWidth - current.width, behavior })
    }
  }

  function scrollToElement(target: Element | null, { axis = 'both', align = 'nearest', behavior = 'instant' }: ScrollToElementOptions = {}) {
    const node = element.value
    if (!node || !target || target === node || !node.contains(target) || !target.getClientRects().length) return
    const frame = elementViewportFrame(node)
    if (!frame) return
    const bounds = clientRectToLocal(frame, target.getBoundingClientRect())
    const current = refresh()
    function offset(start: number, end: number, size: number) {
      if (align === 'center') return (start + end - size) / 2
      if (start < 0 && end > size) return 0
      if (start < 0) return end - start > size ? end - size : start
      if (end > size) return end - start > size ? start : end - size
      return 0
    }
    scrollTo({
      left: axis !== 'vertical' && current.width ? current.x + offset(bounds.x, bounds.x + bounds.width, current.width) : undefined,
      top: axis !== 'horizontal' && current.height ? current.y + offset(bounds.y, bounds.y + bounds.height, current.height) : undefined,
      behavior,
    })
  }

  return { element, state: readonly(state), isScrolling: readonly(isScrolling), refresh, scrollTo, scrollBy, scrollToEdge, scrollToElement }
}

export type ScrollAreaController = ReturnType<typeof useScrollArea>
