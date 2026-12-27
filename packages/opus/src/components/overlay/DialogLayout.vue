<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useOverlayLayoutMotion } from './overlay-layout.motion'
import OverlayMoveControls from './OverlayMoveControls.vue'
import OverlayPanelSections from './OverlayPanelSections.vue'
import type { OverlayMovePoint } from './overlay-drag-position'

const { animateSize = false, movable = false, moveLabel, savedPosition, headings, decorations = [] } = defineProps<{
  animateSize?: boolean
  movable?: boolean
  moveLabel?: string | undefined
  savedPosition?: OverlayMovePoint | undefined
  /** The title and description parts of the dialog family that owns the layout, which lead the panel. */
  headings: readonly unknown[]
  /** The parts, such as a drawer handle, that sit outside the scroll area. */
  decorations?: readonly unknown[]
}>()
defineSlots<{
  default?(): unknown
  close?(): unknown
  decoration?(): unknown
  'footer-leading'?(): unknown
  actions?(): unknown
}>()

const surface = useTemplateRef<HTMLDivElement>('surface')
const motion = useOverlayLayoutMotion(() => surface.value?.parentElement, () => surface.value, { enabled: () => animateSize })
</script>

<template>
  <div ref="surface" class="opus-dialog__surface" :class="{ 'opus-dialog__surface--movable': movable }">
    <OverlayMoveControls v-if="movable" class="opus-dialog__move" :layout="surface?.parentElement" :label="moveLabel"
      :saved-position="savedPosition" :take-offset="motion.takeOffset" />
    <slot name="close" />
    <OverlayPanelSections :headings="headings" :decorations="decorations">
      <slot />
      <template v-if="$slots['decoration']" #decoration><slot name="decoration" /></template>
      <template v-if="$slots['footer-leading'] || $slots['actions']" #footer>
        <div class="opus-dialog__footer">
          <div v-if="$slots['footer-leading']" class="opus-dialog__footer-leading"><slot name="footer-leading" /></div>
          <div v-if="$slots['actions']" class="opus-dialog__actions"><slot name="actions" /></div>
        </div>
      </template>
    </OverlayPanelSections>
  </div>
</template>

<style>
.opus-dialog-panel:not([hidden]) {
  --opus-dialog-padding: var(--opus-panel-padding);

  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
}

.opus-dialog__surface {
  position: relative;
  display: flex;
  flex-direction: column;
  min-block-size: 0;
  inline-size: 100%;
  max-block-size: inherit;
  border-radius: inherit;
}

.opus-dialog-panel[data-placement]:not([hidden]) {
  overflow: visible;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.opus-dialog-panel[data-placement] > .opus-dialog__surface {
  border-radius: inherit;
  background: var(--opus-color-raised);
  outline: 1px solid var(--opus-color-divider);
  box-shadow: var(--opus-shadow-elevated);
}

.opus-drawer-panel[data-placement="edge"]:is([data-side="left"], [data-side="right"]) > .opus-dialog__surface {
  flex: 1 1 auto;
}

.opus-dialog__surface > .opus-overlay-panel-sections {
  overflow: clip;
  border-radius: inherit;
}

.opus-dialog__surface :is(.opus-overlay-panel-sections__header, .opus-overlay-panel-sections__body) {
  padding: var(--opus-dialog-padding);
}

.opus-dialog__surface .opus-overlay-panel-sections__header {
  padding-block-end: 0;
}

/* The scrollbar takes its room from the padding, so both sides of the body look the same and nothing moves once it scrolls. */
.opus-dialog__surface .opus-overlay-panel-sections__body {
  padding-inline-end: max(0px, calc(var(--opus-dialog-padding) - var(--opus-scroll-gutter)));
}

.opus-dialog__surface .opus-overlay-panel-sections__header:not(:empty) + .opus-overlay-panel-sections__scroll .opus-overlay-panel-sections__body {
  padding-block-start: var(--opus-space-md);
}

.opus-dialog__surface .opus-overlay-panel-sections__body:empty {
  padding-block-start: 0;
}

.opus-dialog-panel--with-close {
  --opus-dialog-close-edge: calc(var(--opus-corner-inset) + var(--opus-control-height-sm));
}

.opus-dialog__surface--movable {
  --opus-dialog-move-inset: var(--opus-corner-inset);
  --opus-dialog-title-end: calc(var(--opus-dialog-move-inset) + var(--opus-control-height-sm));
}

.opus-dialog-panel--with-close > .opus-dialog__surface--movable {
  --opus-dialog-move-inset: calc(var(--opus-dialog-close-edge) + var(--opus-space-2xs));
}

.opus-dialog__surface > .opus-dialog__move {
  position: absolute;
  z-index: 2;
  inset-block-start: var(--opus-corner-inset);
  inset-inline-end: var(--opus-dialog-move-inset);
  padding: 0;
}

.opus-dialog__move > .opus-overlay-move-options {
  position: absolute;
  inset-block-start: calc(100% + var(--opus-space-2xs));
  inset-inline-end: 0;
  inline-size: max-content;
  max-inline-size: calc(100dvw - 6rem);
  padding: var(--opus-space-xs);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
  background: var(--opus-color-raised);
  box-shadow: var(--opus-shadow-elevated);
}

.opus-dialog-panel:is(.opus-dialog-panel--with-close, :has(> .opus-dialog__surface--movable))[data-placement] .opus-overlay-panel-sections__header > [data-part="title"]:first-child {
  box-sizing: border-box;
  min-block-size: max(0px, calc(var(--opus-space-sm) + var(--opus-control-height-sm) - var(--opus-dialog-padding)));
  padding-inline-end: max(0px, calc(var(--opus-dialog-title-end, var(--opus-dialog-close-edge)) + var(--opus-space-sm) - var(--opus-dialog-padding)));
  overflow-wrap: anywhere;
}

.opus-dialog-panel:is(.opus-dialog-panel--with-close, :has(> .opus-dialog__surface--movable))[data-placement] .opus-overlay-panel-sections:not(:has(.opus-overlay-panel-sections__header > [data-part="title"]:first-child)) .opus-overlay-panel-sections__body {
  padding-block-start: calc(2 * var(--opus-space-sm) + var(--opus-control-height-sm));
}

.opus-dialog-panel .opus-dialog__close {
  position: absolute;
  z-index: 1;
  inset-block-start: var(--opus-corner-inset);
  inset-inline-end: var(--opus-corner-inset);
}

.opus-dialog__footer {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  padding: var(--opus-space-md) var(--opus-dialog-padding) var(--opus-dialog-padding);
}

.opus-dialog__surface .opus-overlay-panel-sections:has(> .opus-overlay-panel-sections__footer:not(:empty)) .opus-overlay-panel-sections__body {
  padding-block-end: var(--opus-space-xs);
}

.opus-dialog__footer-leading {
  min-inline-size: 0;
  max-inline-size: 100%;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
  overflow-wrap: anywhere;
}

.opus-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
  margin-inline-start: auto;

  /* A button that fills its place has the whole width of the panel. */
  &:has(> [data-block="true"]) { flex: 1 1 100%; }
}
</style>
