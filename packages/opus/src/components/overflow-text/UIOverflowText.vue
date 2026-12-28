<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { placeWholeText, useOverflowReveal } from '@sectile/vue/overflow-reveal'
import { isMotionEnabled } from '../../styles/css-duration'
import { overflowRevealDuration } from './overflow-reveal'

const props = defineProps<{
  text?: string | undefined
  suffix?: string
  preserveExtension?: boolean
  trigger?: HTMLElement | 'parent' | null
  disabled?: boolean
}>()

defineSlots<{ default?(): unknown }>()
const label = computed(() => {
  const text = props.text ?? ''
  const dot = props.preserveExtension && props.suffix === undefined ? text.lastIndexOf('.') : -1
  if (dot > 0 && dot < text.length - 1) return { text: text.slice(0, dot), suffix: text.slice(dot) }
  return { text, suffix: props.suffix }
})

const root = useTemplateRef<HTMLElement>('root')
const viewport = useTemplateRef<HTMLElement>('viewport')
const panel = useTemplateRef<HTMLElement>('panel')
/** The text answers the pointer at once: its ellipsis goes, and the line slides after the delay. */
const revealing = ref(false)
const offset = ref(0)
/** Without motion the whole text appears at once, in a panel over the cut-off one. */
const whole = ref(false)
const motionStyle = computed(() => offset.value ? {
  '--opus-overflow-text-offset': `${offset.value}px`,
  '--opus-overflow-text-duration': `${overflowRevealDuration(offset.value)}ms`,
} : undefined)

useOverflowReveal({
  root: () => (props.trigger === 'parent' ? root.value?.parentElement : props.trigger) ?? root.value,
  disabled: () => props.disabled,
  find: () => viewport.value,
  prepare(box) {
    revealing.value = isMotionEnabled(box)
    return () => { revealing.value = false }
  },
  show({ box, hidden, direction }) {
    if (isMotionEnabled(box)) {
      offset.value = direction === 'rtl' ? hidden : -hidden
      return { hide() { offset.value = 0 } }
    }
    whole.value = true
    return { covers: true, hide() { whole.value = false } }
  },
})

watch(panel, element => { if (element && root.value) placeWholeText(element, root.value) }, { flush: 'post' })
</script>

<template>
  <span ref="root" class="opus-overflow-text" :data-revealing="revealing || undefined" :data-revealed="offset !== 0 || undefined">
    <span ref="viewport" class="opus-overflow-text__viewport">
      <span class="opus-overflow-text__track" :style="motionStyle"><slot>{{ label.text }}</slot></span>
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
  text-overflow: ellipsis;
}

.opus-overflow-text__suffix {
  flex: none;
}

.opus-overflow-text__whole {
  position: fixed;
  box-sizing: border-box;
  inline-size: max-content;
  max-inline-size: min(max(32rem, var(--sectile-position-anchor-width, 0px)), calc(100vw - 1rem));
  block-size: max-content;
  margin: 0;
  padding: var(--opus-space-2xs) var(--opus-space-xs);
  inset: 0 auto auto 0;
  overflow: visible;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-raised);
  box-shadow: var(--opus-shadow-elevated);
  color: var(--opus-color-text);
  overflow-wrap: anywhere;
  text-align: start;
  white-space: normal;
}

@media (prefers-reduced-motion: no-preference) {
  .opus-overflow-text[data-revealing] .opus-overflow-text__viewport {
    text-overflow: clip;
  }

  .opus-overflow-text[data-revealed] .opus-overflow-text__track {
    display: inline-block;
    animation: opus-overflow-text-reveal var(--opus-overflow-text-duration) linear both;
  }
}

@keyframes opus-overflow-text-reveal {
  to { transform: translateX(var(--opus-overflow-text-offset)); }
}
</style>
