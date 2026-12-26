import { watch } from 'vue'
import { readCssDuration } from '../../styles/css-duration'
import { readElementScale } from '../../utils/element-geometry'
import { observeReducedMotion, prefersReducedMotion } from '../../utils/reduced-motion'

interface MotionOptions {
  readonly open?: () => boolean
  readonly continuous?: () => boolean
  readonly trackAnchor?: boolean | (() => boolean)
  readonly retargetOnStyleChange?: boolean
  readonly animateSize?: boolean
  readonly compress?: boolean
  readonly enabled?: () => boolean
}

type View = Window & typeof globalThis
type Job = () => (() => void) | undefined

const frameQueues = new WeakMap<Document, {
  add(job: Job, track: boolean): void
  setTracked(job: Job, track: boolean): void
  remove(job: Job): void
  schedule(job: Job): void
}>()

function queueFor(document: Document, window: View) {
  const existing = frameQueues.get(document)
  if (existing) return existing
  const tracked = new Set<Job>()
  const pending = new Set<Job>()
  let frame = 0

  function request() {
    if (!frame && !document.hidden && (tracked.size || pending.size)) frame = window.requestAnimationFrame(flush)
  }
  function flush() {
    frame = 0
    const jobs = [...new Set([...tracked, ...pending])]
    pending.clear()
    const writes = jobs.map(job => job())
    for (const write of writes) write?.()
    request()
  }
  function visibility() {
    if (document.hidden && frame) {
      window.cancelAnimationFrame(frame)
      frame = 0
    } else {
      request()
    }
  }
  document.addEventListener('visibilitychange', visibility)
  function setTracked(job: Job, track: boolean) {
    if (track) {
      tracked.add(job)
      request()
    } else {
      tracked.delete(job)
    }
  }
  const queue = {
    add(job: Job, track: boolean) {
      setTracked(job, track)
      queue.schedule(job)
    },
    setTracked,
    remove(job: Job) {
      tracked.delete(job)
      pending.delete(job)
      if (!tracked.size && !pending.size && frame) {
        window.cancelAnimationFrame(frame)
        frame = 0
      }
    },
    schedule(job: Job) {
      pending.add(job)
      request()
    },
  }
  frameQueues.set(document, queue)
  return queue
}

function closeEnough(a: DOMRect, b: DOMRect) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) < 0.5
}

function suspend(animation: Animation | undefined) {
  if (!animation?.effect) return
  const effect = animation.effect
  const time = animation.currentTime
  animation.effect = null
  return () => {
    animation.effect = effect
    animation.currentTime = time
  }
}

function localScale(element: HTMLElement, documentView: View, box: DOMRect) {
  const scale = readElementScale(element, box)
  if (!scale) return
  for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
    const { transform, rotate } = documentView.getComputedStyle(ancestor)
    if (rotate && rotate !== 'none' && rotate !== '0deg') return
    if (transform === 'none') continue
    const matrix = new documentView.DOMMatrixReadOnly(transform)
    if (!matrix.is2D || matrix.b || matrix.c || matrix.a <= 0 || matrix.d <= 0) return
  }
  return scale
}

function ancestorOffset(element: HTMLElement, window: View, containingBlock: Element | null) {
  let x = 0
  let y = 0
  let belowContainingBlock = true
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent === containingBlock) belowContainingBlock = false
    if (!parent.hasAttribute('data-opus-layout-moving')) continue
    const css = window.getComputedStyle(parent)
    if (css.scale && !['none', '1', '1 1'].includes(css.scale)) return
    if (!belowContainingBlock) continue
    const scale = localScale(parent, window, parent.getBoundingClientRect())
    if (!scale) return
    const [horizontal, vertical] = css.translate.split(' ').map(Number.parseFloat)
    x += (horizontal || 0) * scale.x
    y += (vertical || 0) * scale.y
  }
  return { x, y }
}

/** The children in flow, whose text would wrap again at every width the surface passes through. */
function contentWidths(surface: HTMLElement, window: View) {
  return Array.from(surface.children, child => {
    const { position, display, width } = window.getComputedStyle(child)
    return position === 'absolute' || position === 'fixed' || display === 'inline' || !(Number.parseFloat(width) > 0)
      ? undefined : { child, width }
  }).filter(entry => entry !== undefined)
}

function entering(element: HTMLElement, hold: Animation | undefined, motion: Animation | undefined) {
  return element.getAnimations?.().some(animation => animation !== hold && animation !== motion
    && (animation.playState === 'running' || animation.pending) && 'transitionProperty' in animation
    && ['opacity', 'translate', 'transform', '--opus-overlay-offset'].includes(String(animation.transitionProperty)))
}

export function useOverlayLayoutMotion(
  positioner: () => HTMLElement | null | undefined,
  surface: () => HTMLElement | null | undefined,
  options: MotionOptions = {},
) {
  const tracksAnchor = () => typeof options.trackAnchor === 'function' ? options.trackAnchor() : options.trackAnchor
  let retarget: (() => void) | undefined
  let snapCurrent: (() => void) | undefined
  let takeOffset: (() => { x: number; y: number }) | undefined
  watch([positioner, surface], ([outer, inner], _, onCleanup) => {
    if (!outer || !inner) return
    const document = outer.ownerDocument
    const window = document.defaultView
    if (!window) return
    const queue = queueFor(document, window)
    let layout: DOMRect | undefined
    let painted: DOMRect | undefined
    let containingBlock: Element | null = null
    let animation: Animation | undefined
    let hold: Animation | undefined
    let contents: Animation[] = []
    let immediate = false
    let seenOpen = false
    let wasEntering = false

    function clear() {
      animation?.cancel()
      hold?.cancel()
      for (const content of contents) content.cancel()
      contents = []
      inner?.removeAttribute('data-opus-layout-moving')
      animation = hold = undefined
    }

    function opened() {
      const state = outer!.dataset['state']
      return options.open?.() ?? (state ? state === 'open' : !outer!.hidden)
    }

    function resetGeometry() {
      seenOpen = wasEntering = false
      painted = layout = undefined
      containingBlock = null
      updateTracking()
    }

    function measure() {
      if (!outer!.isConnected || !inner!.isConnected || outer!.hidden) {
        return () => { clear(); resetGeometry() }
      }
      if (!opened()) {
        return () => { animation?.pause(); resetGeometry() }
      }
      if (outer!.inert) return () => { clear(); resetGeometry() }
      const base = window!.getComputedStyle(outer!)
      if (base.visibility === 'hidden') return
      const offsetParent = base.position === 'absolute' || base.position === 'fixed' ? outer!.offsetParent : null
      const nextBlock = offsetParent === document.body || offsetParent === document.documentElement ? null : offsetParent
      // Compare local overlays within their containing block so they move with it.
      const origin = nextBlock?.getBoundingClientRect()
      const offset = ancestorOffset(outer!, window!, nextBlock)
      const x = (origin?.x ?? 0) + (offset?.x ?? 0)
      const y = (origin?.y ?? 0) + (offset?.y ?? 0)
      const isEntering = entering(outer!, hold, animation)
      // Refresh the baseline after the CSS entrance scale has settled.
      // Otherwise the next resize can start from the smaller opening frame.
      const direct = immediate || prefersReducedMotion(document) || options.enabled?.() === false || options.continuous?.()
        || outer!.dataset['swipe'] === 'move' || outer!.hasAttribute('data-opus-overlay-dragging')
        || nextBlock !== containingBlock || !offset || isEntering || wasEntering
      wasEntering = Boolean(isEntering)
      immediate = false
      const basis = (rect: DOMRect) => x || y
        ? new window!.DOMRect(rect.x - x, rect.y - y, rect.width, rect.height) : rect
      const visual = animation ? basis(inner!.getBoundingClientRect()) : undefined
      const from = painted ?? layout
      const suspended = [...contents, hold, animation].map(suspend)
      const resume = () => { for (const restore of suspended) restore?.() }
      const to = basis(inner!.getBoundingClientRect())
      if (!(to.width && to.height)) {
        resume()
        return
      }
      if (seenOpen && !direct && layout && closeEnough(layout, to)) {
        painted = visual ?? to
        resume()
        return
      }
      const css = window!.getComputedStyle(inner!)
      const width = css.width
      const height = css.height
      const outerWidth = base.width
      const outerHeight = base.height
      const duration = readCssDuration(css, '--opus-motion-standard')
      const easing = css.getPropertyValue('--opus-ease-out').trim() || 'ease-out'
      const scale = from && seenOpen && !direct && duration > 0 && typeof inner!.animate === 'function'
        ? localScale(inner!, window!, to) : undefined
      const growth = from && scale ? (to.width - from.width) / scale.x : 0
      const resized = options.animateSize !== false && inner !== outer && Math.abs(growth) >= 0.5
        ? contentWidths(inner!, window!) : []
      const end = css.direction === 'rtl' ? 'left' : 'right'
      const wasOpen = seenOpen
      layout = to
      containingBlock = nextBlock
      seenOpen = true

      return () => {
        clear()
        painted = to
        if (!wasOpen || !from || !scale || closeEnough(from, to)) {
          updateTracking()
          return
        }
        const x = (from.x - to.x) / scale.x
        const y = (from.y - to.y) / scale.y
        const sizes = options.animateSize !== false && inner !== outer && Number.isFinite(Number.parseFloat(width))
          && Number.isFinite(Number.parseFloat(height))
          && (Math.abs(from.width - to.width) >= 0.5 || Math.abs(from.height - to.height) >= 0.5)
        const start = document.timeline?.currentTime
        if (sizes) {
          const geometry = { width: outerWidth, height: outerHeight }
          hold = outer!.animate([geometry, geometry], { duration, fill: 'both' })
          if (start != null) hold.startTime = start
        }
        // The content is laid out at its destination width from the start and uncovered as the surface grows over it.
        const clip = (hidden: number) => end === 'right'
          ? `inset(-100vmax ${hidden}px -100vmax -100vmax)` : `inset(-100vmax -100vmax -100vmax ${hidden}px)`
        contents = sizes ? resized.map(({ child, width }) => {
          const held = { width, flexShrink: '0' }
          const content = child.animate(growth > 0
            ? [{ ...held, clipPath: clip(growth) }, { ...held, clipPath: clip(0) }] : [held, held], { duration, easing, fill: 'both' })
          if (start != null) content.startTime = start
          return content
        }) : []
        // A flex positioner is held at the destination size. Keep it from
        // shrinking the surface before the explicit dimensions interpolate.
        const dimensions = sizes ? { width, height, flexShrink: '0' } : {}
        const moving = inner!.animate([
          {
            translate: `${x}px ${y}px`,
            ...(options.compress ? { scale: `${from.width / to.width} ${from.height / to.height}` } : {}),
            ...(sizes ? {
              ...dimensions,
              width: `${Math.max(0, Number.parseFloat(width) + (from.width - to.width) / scale.x)}px`,
              height: `${Math.max(0, Number.parseFloat(height) + (from.height - to.height) / scale.y)}px`,
            } : {}),
          },
          { translate: '0px 0px', ...(options.compress ? { scale: '1 1' } : {}), ...dimensions },
        ], { duration, easing, fill: 'both', composite: sizes || inner !== outer ? 'replace' : 'add' })
        // Start both effects on this frame so measuring again can safely detach them.
        if (start != null) moving.startTime = start
        animation = moving
        painted = from
        inner!.setAttribute('data-opus-layout-moving', '')
        updateTracking()
        moving.onfinish = () => {
          if (animation !== moving) return
          clear()
          painted = layout
          schedule()
        }
      }
    }

    function track() {
      return Boolean((tracksAnchor() || wasEntering || animation && animation.playState !== 'paused')
        && opened() && !outer!.hidden && outer!.isConnected && !outer!.inert)
    }
    function updateTracking() {
      queue.setTracked(measure, track())
    }
    const schedule = () => queue.add(measure, track())
    const snap = () => { immediate = true; schedule() }
    // An open overlay that changes its placement takes the new one at once: neither CSS nor this motion travels there.
    function replace() {
      const { transition } = outer!.style
      outer!.style.transition = 'none'
      void window!.getComputedStyle(outer!).translate
      outer!.style.transition = transition
      clear()
      painted = layout = undefined
      immediate = true
    }
    // An owner that writes the same placement again has not moved the overlay to another one.
    let placement = outer.dataset['placement']
    const observer = new window.MutationObserver(records => {
      if (outer!.dataset['placement'] !== placement) {
        placement = outer!.dataset['placement']
        if (seenOpen && opened()) replace()
      }
      if (outer !== inner && (tracksAnchor() || options.retargetOnStyleChange)
        && records.some(record => record.target === outer && record.attributeName === 'style')) {
        // A positioning engine can write after our frame callback and before paint.
        measure()?.()
      } else {
        schedule()
      }
    })
    observer.observe(outer, { attributeFilter: ['style', 'hidden', 'inert', 'data-state', 'data-side', 'data-swipe', 'data-placement'] })
    observer.observe(inner, { childList: true, characterData: true, subtree: true, attributeFilter: ['class', 'style', 'hidden'] })
    const resize = typeof window.ResizeObserver === 'function' ? new window.ResizeObserver(schedule) : undefined
    resize?.observe(outer)
    const stop = watch(() => [opened(), tracksAnchor(), options.continuous?.(), options.enabled?.()], schedule, { flush: 'post' })
    const stopObservingMotion = observeReducedMotion(document, snap)
    window.addEventListener('resize', snap)
    window.addEventListener('scroll', snap, { capture: true, passive: true })
    window.visualViewport?.addEventListener('resize', snap)
    window.visualViewport?.addEventListener('scroll', snap)
    retarget = schedule
    snapCurrent = snap
    takeOffset = () => {
      const translate = animation ? window.getComputedStyle(inner).translate : ''
      const [x, y] = translate.split(' ').map(Number.parseFloat)
      clear()
      painted = layout = undefined
      snap()
      return { x: x || 0, y: y || 0 }
    }
    schedule()
    onCleanup(() => {
      stop()
      clear()
      queue.remove(measure)
      observer.disconnect()
      resize?.disconnect()
      stopObservingMotion?.()
      window.removeEventListener('resize', snap)
      window.removeEventListener('scroll', snap, true)
      window.visualViewport?.removeEventListener('resize', snap)
      window.visualViewport?.removeEventListener('scroll', snap)
      retarget = snapCurrent = undefined
      takeOffset = undefined
    })
  }, { immediate: true, flush: 'post' })
  return {
    retarget: () => retarget?.(),
    snap: () => snapCurrent?.(),
    takeOffset: () => takeOffset?.() ?? { x: 0, y: 0 },
  }
}
