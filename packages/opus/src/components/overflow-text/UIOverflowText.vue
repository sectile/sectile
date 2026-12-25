<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { isMotionEnabled } from '../../styles/css-duration'
import { observeReducedMotion } from '../../utils/reduced-motion'
import { OVERFLOW_REVEAL_DELAY, overflowRevealDuration, placeWholeText } from './overflow-reveal'

const props = defineProps<{
  text?: string | undefined
  suffix?: string
  preserveExtension?: boolean
  trigger?: HTMLElement | 'parent' | null
  disabled?: boolean
}>()

const slots = defineSlots<{ default?(): unknown }>()
const label = computed(() => {
  const text = props.text ?? ''
  const dot = props.preserveExtension && props.suffix === undefined ? text.lastIndexOf('.') : -1
  if (dot > 0 && dot < text.length - 1) return { text: text.slice(0, dot), suffix: text.slice(dot) }
  return { text, suffix: props.suffix }
})

const root = useTemplateRef<HTMLElement>('root')
const viewport = useTemplateRef<HTMLElement>('viewport')
const track = useTemplateRef<HTMLElement>('track')
const panel = useTemplateRef<HTMLElement>('panel')
const revealing = ref(false)
const offset = ref(0)
/** Without motion the whole text appears at once, in a panel over the cut-off one. */
const whole = ref(false)
let restart: (() => void) | undefined
const motionStyle = computed(() => offset.value ? {
  '--opus-overflow-text-offset': `${offset.value}px`,
  '--opus-overflow-text-duration': `${overflowRevealDuration(offset.value)}ms`,
} : undefined)

watch([root, viewport, track, () => props.trigger, () => props.disabled], ([element, clip, line, configuredTrigger, disabled], _, onCleanup) => {
  if (!element || !clip || !line || disabled) return
  const target = (configuredTrigger === 'parent' ? element.parentElement : configuredTrigger) ?? element
  const view = element.ownerDocument.defaultView
  if (!view) return

  const listeners = new AbortController()
  const { signal } = listeners
  const hasVisibleFocus = () => target.matches(':focus-visible') || Boolean(target.querySelector(':focus-visible'))
  const hasInteractiveContent = () => Boolean(line.querySelector('[href], button, input, select, textarea, [tabindex], [contenteditable]'))
  let hovered = false
  let focused = hasVisibleFocus()
  let active: 'slide' | 'whole' | undefined
  let timer: number | undefined
  let focusFrame = 0
  let resize: ResizeObserver | undefined
  let mutation: MutationObserver | undefined
  let width = 0

  const schedule = () => {
    view.clearTimeout(timer)
    offset.value = 0
    whole.value = false
    revealing.value = active === 'slide' && !hasInteractiveContent()
    if (!active) return
    timer = view.setTimeout(() => {
      const available = clip.clientWidth
      const hidden = line.scrollWidth - available
      const readable = !hasInteractiveContent()
      revealing.value = active === 'slide' && readable
      if (!available || hidden <= 0 || !readable) return
      if (active === 'whole') {
        whole.value = true
        return
      }
      const rtl = view.getComputedStyle(clip).direction === 'rtl'
      offset.value = rtl ? hidden : -hidden
    }, OVERFLOW_REVEAL_DELAY)
  }

  const sync = () => {
    const next = hovered || focused ? isMotionEnabled(element) ? 'slide' : 'whole' : undefined
    if (active === next) return

    active = next
    if (active) {
      if (typeof ResizeObserver !== 'undefined') {
        width = clip.clientWidth
        resize ??= new ResizeObserver(() => {
          const nextWidth = clip.clientWidth
          if (nextWidth === width) return
          width = nextWidth
          schedule()
        })
        resize.observe(clip)
      }
      if (slots.default && typeof MutationObserver !== 'undefined') {
        mutation ??= new MutationObserver(schedule)
        mutation.observe(line, { subtree: true, characterData: true, childList: true })
      }
    } else {
      resize?.disconnect()
      mutation?.disconnect()
    }
    schedule()
  }

  const syncFocus = () => {
    view.cancelAnimationFrame(focusFrame)
    // Composite controls can move focus before the browser settles its focus-visible state.
    focusFrame = view.requestAnimationFrame(() => {
      focused = hasVisibleFocus()
      sync()
    })
  }

  target.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || event.buttons) return
    hovered = true
    sync()
  }, { signal })
  target.addEventListener('pointerleave', () => {
    hovered = false
    sync()
  }, { signal })
  target.addEventListener('focusin', syncFocus, { signal })
  target.addEventListener('focusout', syncFocus, { signal })
  target.addEventListener('keydown', syncFocus, { signal })
  const stopObservingMotion = observeReducedMotion(element.ownerDocument, sync)
  const stopWatchingContent = watch(label, schedule, { flush: 'post' })
  restart = schedule
  sync()

  onCleanup(() => {
    listeners.abort()
    stopObservingMotion?.()
    resize?.disconnect()
    mutation?.disconnect()
    view.clearTimeout(timer)
    view.cancelAnimationFrame(focusFrame)
    stopWatchingContent()
    revealing.value = false
    whole.value = false
    offset.value = 0
  })
}, { flush: 'post' })

watch(panel, (element, _, onCleanup) => {
  const view = element?.ownerDocument.defaultView
  if (!element || !view || !root.value) return
  // The top layer lies above every parent that cuts its content off.
  if (typeof element.showPopover === 'function') element.showPopover()
  placeWholeText(element, root.value)

  // The panel can cover its neighbours, so Escape removes it, and it does not stay behind when the page scrolls.
  const listeners = new AbortController()
  view.addEventListener('keydown', event => {
    if (event.key === 'Escape') whole.value = false
  }, { signal: listeners.signal, capture: true })
  view.addEventListener('scroll', () => restart?.(), { signal: listeners.signal, capture: true, passive: true })
  onCleanup(() => listeners.abort())
}, { flush: 'post' })
</script>

<template>
  <span ref="root" class="opus-overflow-text" :data-revealing="revealing || undefined" :data-revealed="offset !== 0 || undefined">
    <span ref="viewport" class="opus-overflow-text__viewport">
      <span ref="track" class="opus-overflow-text__track" :style="motionStyle"><slot>{{ label.text }}</slot></span>
    </span><span v-if="label.suffix" class="opus-overflow-text__suffix">{{ label.suffix }}</span>
    <span v-if="whole" ref="panel" class="opus-overflow-text__whole" popover="manual" aria-hidden="true"><slot>{{ label.text }}</slot>{{ label.suffix }}</span>
  </span>
</template>

<style scoped>
.opus-overflow-text {
  display: inline-flex;
  min-inline-size: 0;
  max-inline-size: 100%;
  overflow: hidden;
  white-space: nowrap;
}

.opus-overflow-text__viewport {
  min-inline-size: 0;
  overflow: hidden;
}

.opus-overflow-text__track {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opus-overflow-text__suffix {
  flex: none;
}

.opus-overflow-text__whole {
  position: fixed;
  box-sizing: border-box;
  inline-size: max-content;
  max-inline-size: min(max(32rem, var(--opus-overflow-text-width, 0px)), calc(100vw - 1rem));
  block-size: max-content;
  margin: 0;
  padding: var(--opus-space-2xs) var(--opus-space-xs);
  inset: 0 auto auto 0;
  overflow: visible;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
  box-shadow: var(--opus-shadow-elevated);
  color: var(--opus-color-text);
  overflow-wrap: anywhere;
  text-align: start;
  white-space: normal;
}

@media (prefers-reduced-motion: no-preference) {
  .opus-overflow-text[data-revealing] .opus-overflow-text__track {
    text-overflow: clip;
  }

  .opus-overflow-text[data-revealed] .opus-overflow-text__track {
    inline-size: max-content;
    animation: opus-overflow-text-reveal var(--opus-overflow-text-duration) linear both;
  }
}

@keyframes opus-overflow-text-reveal {
  to { transform: translateX(var(--opus-overflow-text-offset)); }
}
</style>
