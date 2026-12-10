<script setup lang="ts">
import { Primitive, type PrimitiveAs } from '@sectile/vue/primitive'
import { onMounted, ref, shallowRef, watch } from 'vue'
import { observeElementIntersection } from '../../utils/element-intersection'

const props = withDefaults(defineProps<{
  as?: PrimitiveAs
  asChild?: boolean
  root?: Element | Document | null
  rootMargin?: string
  threshold?: number
  once?: boolean
  disabled?: boolean
  fallback?: boolean
}>(), { threshold: 0 })

const emit = defineEmits<{
  'enter': [context: { readonly value: IntersectionObserverEntry | null }]
  'leave': [context: { readonly value: IntersectionObserverEntry | null }]
}>()
defineSlots<{ default(state: { inView: boolean; hasEntered: boolean }): unknown }>()

const element = shallowRef<Element | null>(null)
const inView = ref(false)
const hasEntered = ref(false)
const mounted = ref(false)
onMounted(() => { mounted.value = true })

function setElement(value: unknown) {
  element.value = value instanceof Element ? value : null
}

function update(visible: boolean, entry: IntersectionObserverEntry | null) {
  if (inView.value === visible) return
  inView.value = visible
  if (visible) {
    hasEntered.value = true
    emit('enter', { value: entry })
  } else {
    emit('leave', { value: entry })
  }
}

watch(element, () => {
  inView.value = false
  hasEntered.value = false
}, { flush: 'sync' })

watch(() => [mounted.value, element.value, props.disabled, props.root, props.rootMargin, props.threshold, props.once, props.fallback] as const,
  ([ready, target, disabled, root, rootMargin, threshold, once, fallback], _, onCleanup) => {
    if (!ready || !target || disabled || (once && hasEntered.value)) return
    const stop = observeElementIntersection(target, entries => {
      if (once && hasEntered.value) return
      const entry = entries.at(-1)
      if (!entry) return
      update(entry.isIntersecting && entry.intersectionRatio >= threshold, entry)
      if (once && hasEntered.value) stop?.()
    }, {
      ...(root === undefined ? {} : { root }),
      ...(rootMargin === undefined ? {} : { rootMargin }),
      threshold,
    })
    if (stop) onCleanup(stop)
    else update(fallback, null)
  }, { flush: 'post', immediate: true })
</script>

<template>
  <Primitive v-bind="as === undefined ? {} : { as }" :as-child="asChild" :element-ref="setElement">
    <slot :in-view="inView" :has-entered="hasEntered" />
  </Primitive>
</template>
