<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useOverlayLayoutMotion } from "./useOverlayLayoutMotion";
import OverlayMoveControls from "./OverlayMoveControls.vue";
import type { OverlayMovePoint } from "./useMovableOverlay";

const { animateSize = false, movable = false, moveLabel, savedPosition } = defineProps<{
  animateSize?: boolean;
  movable?: boolean;
  moveLabel?: string;
  savedPosition?: OverlayMovePoint;
}>();
defineSlots<{
  default?(): unknown;
  close?(): unknown;
  "footer-leading"?(): unknown;
  actions?(): unknown;
}>();

const surface = useTemplateRef<HTMLDivElement>("surface");
const motion = useOverlayLayoutMotion(() => surface.value?.parentElement, () => surface.value, { enabled: () => animateSize });
</script>

<template>
  <div ref="surface" class="ui-dialog__surface" :class="{ 'ui-dialog__surface--movable': movable }">
    <OverlayMoveControls v-if="movable" class="ui-dialog__move" :layout="surface?.parentElement" :label="moveLabel"
      :saved-position="savedPosition" :take-offset="motion.takeOffset" />
    <div class="ui-dialog__scroll ui-scrollbar">
      <div class="ui-dialog__body"><slot /></div>
    </div>
    <div v-if="$slots['footer-leading'] || $slots.actions" class="ui-dialog__footer">
      <div v-if="$slots['footer-leading']" class="ui-dialog__footer-leading"><slot name="footer-leading" /></div>
      <div v-if="$slots.actions" class="ui-dialog__actions"><slot name="actions" /></div>
    </div>
    <slot name="close" />
  </div>
</template>

<style>
.ui-dialog-panel:not([hidden]) {
  --ui-dialog-padding: var(--ui-panel-radius);

  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
}

.ui-dialog__scroll {
  min-block-size: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

.ui-dialog__surface {
  position: relative;
  display: flex;
  flex-direction: column;
  min-block-size: 0;
  inline-size: 100%;
  max-block-size: inherit;
}

.ui-dialog-panel:is([data-scope="dialog"], [data-scope="alert-dialog"], [data-scope="drawer"][data-presentation="overlay"]):not([hidden]) {
  overflow: visible;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.ui-dialog-panel:is([data-scope="dialog"], [data-scope="alert-dialog"], [data-scope="drawer"][data-presentation="overlay"]) > .ui-dialog__surface {
  border-radius: inherit;
  background: var(--ui-color-surface);
  outline: 1px solid var(--ui-color-border);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-dialog-panel > .ui-dialog__surface > .ui-dialog__scroll {
  flex: 1 1 auto;
}

.ui-dialog__body {
  display: flow-root;
  padding: var(--ui-dialog-padding);
}

.ui-dialog__body > :first-child {
  margin-block-start: 0;
}

.ui-dialog__body > :last-child {
  margin-block-end: 0;
}

.ui-dialog-panel--with-close {
  --ui-frame-padding: var(--ui-space-sm);
  --ui-frame-radius: var(--ui-panel-radius);
  --ui-dialog-close-edge: calc(var(--ui-frame-padding) + var(--ui-control-height-small));
}

.ui-dialog__surface--movable {
  --ui-dialog-move-inset: var(--ui-space-sm);
  --ui-dialog-title-end: calc(var(--ui-dialog-move-inset) + var(--ui-control-height-small));
}

.ui-dialog-panel--with-close > .ui-dialog__surface--movable {
  --ui-dialog-move-inset: calc(var(--ui-dialog-close-edge) + var(--ui-space-2xs));
}

.ui-dialog__surface > .ui-dialog__move {
  position: absolute;
  z-index: 2;
  inset-block-start: var(--ui-frame-padding, var(--ui-space-sm));
  inset-inline-end: var(--ui-dialog-move-inset);
  padding: 0;
}

.ui-dialog__move > .ui-overlay-move-options {
  position: absolute;
  inset-block-start: calc(100% + var(--ui-space-2xs));
  inset-inline-end: 0;
  inline-size: max-content;
  max-inline-size: calc(100dvw - 6rem);
  padding: var(--ui-space-xs);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-dialog-panel:is(.ui-dialog-panel--with-close, :has(> .ui-dialog__surface--movable)):not([data-presentation="inline"]) .ui-dialog__body > [data-part="title"]:first-child {
  box-sizing: border-box;
  min-block-size: max(0px, calc(var(--ui-space-sm) + var(--ui-control-height-small) - var(--ui-dialog-padding)));
  padding-inline-end: max(0px, calc(var(--ui-dialog-title-end, var(--ui-dialog-close-edge)) + var(--ui-space-sm) - var(--ui-dialog-padding)));
  overflow-wrap: anywhere;
}

.ui-dialog-panel:is(.ui-dialog-panel--with-close, :has(> .ui-dialog__surface--movable)):not([data-presentation="inline"]) .ui-dialog__body:not(:has(> [data-part="title"]:first-child)) {
  padding-block-start: calc(2 * var(--ui-space-sm) + var(--ui-control-height-small));
}

.ui-dialog-panel .ui-dialog__close {
  position: absolute;
  z-index: 1;
  inset-block-start: var(--ui-frame-padding);
  inset-inline-end: var(--ui-frame-padding);
}

.ui-dialog-panel[data-presentation="inline"] .ui-dialog__close {
  display: none;
}

.ui-dialog__footer {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  padding: var(--ui-space-md) var(--ui-dialog-padding) var(--ui-dialog-padding);
}

.ui-dialog__scroll:has(+ .ui-dialog__footer) > .ui-dialog__body {
  padding-block-end: 0;
}

.ui-dialog__footer-leading {
  min-inline-size: 0;
  max-inline-size: 100%;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}

.ui-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
  margin-inline-start: auto;
}
</style>
