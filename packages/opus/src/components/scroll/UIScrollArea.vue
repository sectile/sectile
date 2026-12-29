<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import UIScrollFade from './UIScrollFade.vue'
import { scrollEdges, useScrollArea, type ScrollAreaController, type ScrollEdge, type ScrollState } from './scroll-area.controller'
import { useScrollGutter } from './scroll-gutter'

type ScrollAreaSlot = Pick<ScrollAreaController, 'scrollTo' | 'scrollBy' | 'scrollToEdge' | 'scrollToElement' | 'refresh'> & {
  viewportID: string
  state: ScrollState
  isScrolling: boolean
}
const scrollAreaRecipe = defineRecipe({
  slots: { root: { class: 'opus-scroll-area' }, viewport: { class: 'opus-scroll-area__viewport' } },
  variants: {
    axis: attributeVariants('root', ['data-axis'], ['vertical', 'horizontal', 'both']),
    scrollbar: {
      ...attributeVariants('viewport', ['data-scrollbar'], ['native', 'hidden']),
      thin: { viewport: { class: 'opus-scrollbar', 'data-scrollbar': 'thin' } },
    },
  },
  defaults: { axis: 'vertical', scrollbar: 'thin' },
})

const props = withDefaults(defineProps<{
  label?: string
  viewportId?: string
  axis?: 'vertical' | 'horizontal' | 'both'
  scrollbar?: 'thin' | 'native' | 'hidden'
  fade?: boolean | readonly ScrollEdge[]
  sticky?: readonly (HTMLElement | null)[]
  /** False for an area that fills a pane: it has no border of its own, and the pane sets its height. */
  framed?: boolean
  tabindex?: number
}>(), { axis: 'vertical', scrollbar: 'thin', fade: false, framed: true, tabindex: 0 })
const styles = computed(() => scrollAreaRecipe({ axis: props.axis, scrollbar: props.scrollbar }))

defineSlots<{
  default?(state: ScrollAreaSlot): unknown
  header?(state: ScrollAreaSlot): unknown
  footer?(state: ScrollAreaSlot): unknown
  controls?(state: ScrollAreaSlot): unknown
  fade?(state: ScrollAreaSlot & { edge: ScrollEdge; visible: boolean }): unknown
}>()

const id = useId()
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const content = useTemplateRef<InstanceType<typeof UIScrollFade>>('content')
const controller = useScrollArea(viewport, { content: () => content.value?.element })
const gutter = useScrollGutter(() => viewport.value)
const { state, isScrolling, scrollTo, scrollBy, scrollToEdge, scrollToElement, refresh } = controller
const slotState = computed(() => ({
  viewportID: props.viewportId ?? id, state: state.value, isScrolling: isScrolling.value,
  scrollTo, scrollBy, scrollToEdge, scrollToElement, refresh,
}))
const fadeEdges = computed(() => {
  const { axis, fade } = props
  if (!fade) return []
  return scrollEdges.filter((edge) => {
    const edgeAxis = edge === 'top' || edge === 'bottom' ? 'vertical' : 'horizontal'
    return (axis === 'both' || axis === edgeAxis) && (fade === true || fade.includes(edge))
  })
})
const fadePosition = computed(() => {
  const insets = content.value?.insets
  return Object.fromEntries(scrollEdges.map(edge => [`--opus-scroll-inset-${edge}`, `${insets?.[edge] ?? 0}px`]))
})

defineExpose({ ...controller, controller })
</script>

<template>
  <div v-bind="styles.root" :style="gutter" :data-framed="framed ? undefined : 'false'" :data-scrolling="isScrolling || undefined">
    <div class="opus-scroll-area__frame">
      <div v-if="$slots['header']" class="opus-scroll-area__header">
        <slot name="header" v-bind="slotState" />
      </div>
      <div class="opus-scroll-area__scrollport" :style="$slots['fade'] ? fadePosition : undefined">
        <div
          :id="slotState.viewportID" ref="viewport" v-bind="styles.viewport"
          :role="label ? 'region' : undefined" :aria-label="label" :tabindex="tabindex"
        >
          <UIScrollFade ref="content" class="opus-scroll-area__content" :viewport="viewport"
            :state="state" :edges="$slots['fade'] ? [] : fadeEdges" v-bind="fadeEdges.length && sticky ? { sticky } : {}">
            <slot v-bind="slotState" />
          </UIScrollFade>
        </div>
        <template v-if="$slots['fade']">
          <div v-for="edge in fadeEdges" :key="edge" class="opus-scroll-area__edge" :data-edge="edge"
            :data-visible="!state.atEdge[edge] || undefined" aria-hidden="true">
            <slot name="fade" v-bind="slotState" :edge="edge" :visible="!state.atEdge[edge]" />
          </div>
        </template>
      </div>
      <div v-if="$slots['footer']" class="opus-scroll-area__footer">
        <slot name="footer" v-bind="slotState" />
      </div>
    </div>
    <slot name="controls" v-bind="slotState" />
  </div>
</template>

<style scoped>
:is(.opus-scroll-area, .opus-scroll-area__frame, .opus-scroll-area__scrollport) {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
}

.opus-scroll-area__frame {
  flex: 1 1 auto;
  box-sizing: border-box;
  max-block-size: var(--opus-scroll-area-max-height, 20rem);
  border: var(--opus-scroll-area-border, 1px solid var(--opus-color-divider));
  border-radius: var(--opus-scroll-area-radius, var(--opus-radius-lg));
  overflow: clip;
  background: var(--opus-scroll-area-background, transparent);
}

.opus-scroll-area[data-framed="false"] {
  --opus-scroll-area-border: 0;
  --opus-scroll-area-radius: 0;

  > .opus-scroll-area__frame { max-block-size: var(--opus-scroll-area-max-height, none); }
}

.opus-scroll-area__header,
.opus-scroll-area__footer {
  flex: none;
}

.opus-scroll-area__scrollport {
  position: relative;
  flex: 1 1 auto;
}

.opus-scroll-area__viewport {
  flex: 1 1 auto;
  min-block-size: 0;
  overflow: auto;
  overscroll-behavior: var(--opus-scroll-area-overscroll, auto);
}

.opus-scroll-area__viewport:focus-visible { outline: none; }

.opus-scroll-area__scrollport:has(> .opus-scroll-area__viewport:focus-visible)::after {
  position: absolute;
  z-index: 2;
  inset: var(--opus-space-2xs);
  border: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  border-radius: max(0px, calc(var(--opus-scroll-area-radius, var(--opus-radius-lg)) - 1px - var(--opus-space-2xs)));
  pointer-events: none;
  content: "";

  @media (forced-colors: active) { border-color: Highlight; }
}

.opus-scroll-area[data-axis="vertical"] .opus-scroll-area__viewport {
  overflow-x: hidden;
}

.opus-scroll-area[data-axis="horizontal"] .opus-scroll-area__viewport {
  overflow-y: hidden;
}

.opus-scroll-area__viewport[data-scrollbar="hidden"] {
  scrollbar-width: none;
}

.opus-scroll-area__content {
  display: flow-root;
  min-inline-size: 100%;
}

.opus-scroll-area:not([data-axis="vertical"]) .opus-scroll-area__content {
  inline-size: max-content;
}

.opus-scroll-area__edge {
  --opus-scroll-edge-fade-default: var(--opus-scroll-fade-size, var(--opus-space-lg));

  position: absolute;
  z-index: 1;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity var(--opus-motion-fast) var(--opus-ease-out), visibility var(--opus-motion-fast);
}

.opus-scroll-area__edge[data-visible] { opacity: 1; visibility: visible; }
.opus-scroll-area__edge:is([data-edge="top"], [data-edge="bottom"]) {
  left: var(--opus-scroll-inset-left, 0px);
  right: var(--opus-scroll-inset-right, 0px);
  block-size: var(--opus-scroll-edge-fade-size);
}
.opus-scroll-area__edge:is([data-edge="left"], [data-edge="right"]) {
  top: var(--opus-scroll-inset-top, 0px);
  bottom: var(--opus-scroll-inset-bottom, 0px);
  inline-size: var(--opus-scroll-edge-fade-size);
}
.opus-scroll-area__edge[data-edge="top"] {
  --opus-scroll-edge-fade-size: var(--opus-scroll-fade-top, var(--opus-scroll-edge-fade-default));
  top: var(--opus-scroll-inset-top, 0px);
}
.opus-scroll-area__edge[data-edge="bottom"] {
  --opus-scroll-edge-fade-size: var(--opus-scroll-fade-bottom, var(--opus-scroll-edge-fade-default));
  bottom: var(--opus-scroll-inset-bottom, 0px);
}
.opus-scroll-area__edge[data-edge="left"] {
  --opus-scroll-edge-fade-size: var(--opus-scroll-fade-left, var(--opus-scroll-edge-fade-default));
  left: var(--opus-scroll-inset-left, 0px);
}
.opus-scroll-area__edge[data-edge="right"] {
  --opus-scroll-edge-fade-size: var(--opus-scroll-fade-right, var(--opus-scroll-edge-fade-default));
  right: var(--opus-scroll-inset-right, 0px);
}

/* Paper cannot scroll, so the whole content prints. A windowed list holds only the rows near its scroll position. */
@media print {
  .opus-scroll-area:not(:has([data-scope="virtualizer"])) :is(.opus-scroll-area__frame, .opus-scroll-area__viewport) {
    max-block-size: none;
    overflow: visible;
  }

  .opus-scroll-area__edge { display: none; }
}
</style>
