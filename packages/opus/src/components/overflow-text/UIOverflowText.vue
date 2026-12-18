<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { isMotionEnabled } from '../../styles/css-duration'
import { observeReducedMotion } from '../../utils/reduced-motion'
import { OVERFLOW_REVEAL_DELAY, overflowRevealDuration } from './overflow-reveal'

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
const revealing = ref(false)
const offset = ref(0)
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
  let active = false
  let timer: number | undefined
  let focusFrame = 0
  let resize: ResizeObserver | undefined
  let mutation: MutationObserver | undefined
  let width = 0

  const schedule = () => {
    view.clearTimeout(timer)
    offset.value = 0
    revealing.value = active && !hasInteractiveContent()
    if (!active) return
    timer = view.setTimeout(() => {
      const available = clip.clientWidth
      const hidden = line.scrollWidth - available
      revealing.value = !hasInteractiveContent()
      if (!available || hidden <= 0 || !revealing.value) return
      const rtl = view.getComputedStyle(clip).direction === 'rtl'
      offset.value = rtl ? hidden : -hidden
    }, OVERFLOW_REVEAL_DELAY)
  }

  const sync = () => {
    const next = (hovered || focused) && isMotionEnabled(element)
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
    offset.value = 0
  })
}, { flush: 'post' })
</script>

<template>
  <span ref="root" class="opus-overflow-text" :data-revealing="revealing || undefined" :data-revealed="offset !== 0 || undefined">
    <span ref="viewport" class="opus-overflow-text__viewport">
      <span ref="track" class="opus-overflow-text__track" :style="motionStyle"><slot>{{ label.text }}</slot></span>
    </span><span v-if="label.suffix" class="opus-overflow-text__suffix">{{ label.suffix }}</span>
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
