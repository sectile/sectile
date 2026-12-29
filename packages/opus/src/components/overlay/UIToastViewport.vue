<script lang="ts">
export type ToastPosition = `${'top' | 'bottom'}-${'start' | 'center' | 'end'}`
</script>

<script setup lang="ts">
import { ToastViewport, type ToastPartProps } from '@sectile/vue/toast'
import type { ObjectDirective } from 'vue'
import { createResizeTargets } from '../../utils/element-resize'
import { useMessages } from '../shared/opus.messages'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { toastMessages } from './toast.messages'

const toastViewportRecipe = defineRecipe({
  slots: { root: {} },
  variants: {
    position: attributeVariants('root', ['data-position'], ['top-start', 'top-center', 'top-end', 'bottom-start', 'bottom-center', 'bottom-end']),
    stack: { expanded: { root: { 'data-opus-toast-expanded': '' } } },
  },
  defaults: { position: 'bottom-end' },
})

const { as, asChild, label, position = 'bottom-end', expand } = defineProps<{
  as?: ToastPartProps['as']
  asChild?: boolean
  label?: string | undefined
  position?: ToastPosition | undefined
  expand?: boolean | undefined
}>()
const messages = useMessages('toast', toastMessages)

const cleanups = new WeakMap<HTMLElement, () => void>()
const cardSelector = '[data-scope="toast"][data-part="root"]'
const vToastStack: ObjectDirective<HTMLElement> = {
  mounted(viewport) {
    const resize = createResizeTargets(layout, { box: 'border-box' })
    const mutations = new MutationObserver(layout)

    function layout() {
      const cards = Array.from(viewport.querySelectorAll<HTMLElement>(cardSelector))
        .filter((card) => card.closest('[data-scope="toast"][data-part="viewport"]') === viewport)

      resize.setTargets(cards)

      const active = cards.filter((card) => card.dataset['state'] === 'open').reverse()
      const frontHeight = active[0]?.offsetHeight ?? 0
      let height = 0
      active.forEach((card, index) => {
        const cardHeight = card.offsetHeight
        card.dataset['opusToastFront'] = String(index === 0)
        card.style.setProperty('--opus-toast-depth', String(Math.min(index, 2)))
        card.style.setProperty('--opus-toast-stack-index', String(active.length - index))
        card.style.setProperty('--opus-toast-offset', `calc(${height}px + ${index} * var(--opus-toast-gap))`)
        card.style.setProperty('--opus-toast-height-scale', String(cardHeight ? frontHeight / cardHeight : 1))
        height += cardHeight
      })
      viewport.style.setProperty('--opus-toast-front-height', `${frontHeight}px`)
      viewport.style.setProperty('--opus-toast-depth', String(Math.max(0, Math.min(active.length - 1, 2))))
      viewport.style.setProperty('--opus-toast-expanded-height', `calc(${height}px + ${Math.max(0, active.length - 1)} * var(--opus-toast-gap))`)
    }

    mutations.observe(viewport, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
    layout()
    cleanups.set(viewport, () => {
      resize.disconnect()
      mutations.disconnect()
    })
  },
  unmounted(viewport) {
    cleanups.get(viewport)?.()
    cleanups.delete(viewport)
  },
}
</script>

<template>
  <ToastViewport
    v-toast-stack :as-child="asChild" class="opus-toast-stack" :label="label ?? messages.region"
    v-bind="{
      ...(as === undefined ? {} : { as }),
      ...toastViewportRecipe({ position, stack: expand ? 'expanded' : undefined }).root,
    }"
  >
    <slot />
  </ToastViewport>
</template>
