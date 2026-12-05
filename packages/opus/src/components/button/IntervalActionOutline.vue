<script setup lang="ts">
import { onScopeDispose, onUpdated, ref, shallowRef, watch } from "vue";
import { createResizeTargets } from "../../utils/element-resize";
import { buttonOutlinePath, outlineStartOffset } from "./interval-action-outline";

const props = defineProps<{
  cycle: number;
  startAngle: number;
  track: boolean;
}>();

const svg = shallowRef<SVGSVGElement>();
const outline = shallowRef<SVGPathElement>();
const geometry = shallowRef<{ width: number; height: number; path: string }>();
const offset = ref(0);
const resize = createResizeTargets(measure);

function measure() {
  const element = svg.value;
  const button = element?.parentElement;
  const view = element?.ownerDocument.defaultView;
  if (!element?.isConnected || !button || !view) return;
  const bounds = view.getComputedStyle(element);
  const width = Number.parseFloat(bounds.width);
  const height = Number.parseFloat(bounds.height);
  if (!(width > 0 && height > 0)) return;

  const path = buttonOutlinePath(width, height, view.getComputedStyle(button));
  if (path !== geometry.value?.path) geometry.value = { width, height, path };
}

watch(svg, element => {
  resize.setTargets([element]);
  measure();
}, { flush: "post" });
watch([outline, geometry, () => props.startAngle], ([path, bounds, angle]) => {
  if (path && bounds) offset.value = outlineStartOffset(path, { x: bounds.width / 2, y: bounds.height / 2 }, angle);
}, { flush: "post" });
onUpdated(measure);
onScopeDispose(resize.disconnect);
</script>

<template>
  <svg ref="svg" class="ui-interval-ring" aria-hidden="true" focusable="false"
    :viewBox="geometry && `0 0 ${geometry.width} ${geometry.height}`">
    <path v-if="geometry" ref="outline" :d="geometry.path" :opacity="track ? 0.26 : 0" />
    <path :key="cycle" class="ui-interval-ring__progress" :d="geometry?.path" pathLength="100" :stroke-dashoffset="offset" />
  </svg>
</template>

<style scoped>
.ui-interval-ring {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  overflow: visible;
  pointer-events: none;
  fill: none;
  stroke: var(--ui-interval-ink, var(--ui-color-accent));
  stroke-width: 2;
}

.ui-interval-ring__progress {
  stroke-dasharray: 0 100;
  animation: ui-interval-fill var(--ui-interval-duration) linear var(--ui-interval-delay) both;
}

@keyframes ui-interval-fill { from { stroke-dasharray: 0 100; } to { stroke-dasharray: 100 0; } }

@media (prefers-reduced-motion: reduce) {
  .ui-interval-ring__progress {
    animation-timing-function: steps(var(--ui-interval-steps));
  }
}

@media (forced-colors: active) {
  .ui-interval-ring {
    stroke: Highlight;
    forced-color-adjust: none;
  }
}
</style>
