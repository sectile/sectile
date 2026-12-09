<script setup lang="ts">
import { computed, onScopeDispose, onUpdated, ref, shallowRef, watch } from "vue";
import { readCssDuration } from "../../styles/css-duration";
import { createResizeTargets } from "../../utils/element-resize";
import { observeReducedMotion, prefersReducedMotion } from "../../utils/reduced-motion";
import { buttonOutlinePath, outlineStartOffset } from "./interval-action-outline";

export interface Countdown {
  readonly id: number;
  readonly duration: number;
  readonly endsAt: number;
}

const props = defineProps<{
  countdown?: Countdown;
  startAngle: number;
  track: boolean;
}>();

const svg = shallowRef<SVGSVGElement>();
const outline = shallowRef<SVGPathElement>();
const progress = shallowRef<SVGPathElement>();
const rewindPath = shallowRef<SVGPathElement>();
const geometry = shallowRef<{ width: number; height: number; path: string }>();
const offset = ref(0);
const rewinding = ref(false);
const resize = createResizeTargets(measure);
let rewoundAt = 0;
let stopRewind: (() => void) | undefined;

const timing = computed(() => {
  const countdown = props.countdown;
  if (!countdown || rewinding.value) return undefined;
  // The next line starts at zero after the rewind and still ends at the timer's deadline.
  const start = countdown.endsAt - countdown.duration;
  const fillStart = Math.min(countdown.endsAt, Math.max(start, rewoundAt));
  return {
    "--ui-interval-duration": `${countdown.endsAt - fillStart}ms`,
    "--ui-interval-delay": `${fillStart - performance.now()}ms`,
    "--ui-interval-steps": Math.ceil(countdown.duration / 1000),
  };
});

function rewind() {
  const stroke = progress.value;
  const path = rewindPath.value;
  const countdown = props.countdown;
  if (rewinding.value || !countdown || !geometry.value || !stroke || typeof path?.animate !== "function") return;
  const document = path.ownerDocument;
  if (!document.defaultView || prefersReducedMotion(document)) return;
  const style = document.defaultView.getComputedStyle(stroke);
  const duration = Math.min(countdown.duration, readCssDuration(style, "--ui-motion-fast"));
  if (!(duration > 0) || !(Number.parseFloat(style.strokeDasharray) > 0)) return;

  const animation = path.animate([{ strokeDasharray: style.strokeDasharray }, { strokeDasharray: "0 100" }], {
    duration,
    easing: style.getPropertyValue("--ui-ease-out").trim() || "ease-out",
    fill: "both",
  });
  rewinding.value = true;
  const stopObserving = observeReducedMotion(document, reduced => { if (reduced) finish(); });
  function finish() {
    if (stopRewind !== finish) return;
    stopRewind = undefined;
    stopObserving?.();
    animation.cancel();
    rewoundAt = performance.now();
    rewinding.value = false;
  }
  stopRewind = finish;
  void animation.finished.then(finish, finish);
}

defineExpose({ rewind, rewinding });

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
onScopeDispose(() => {
  stopRewind?.();
  resize.disconnect();
});
</script>

<template>
  <svg ref="svg" class="ui-interval-ring" aria-hidden="true" focusable="false" :style="timing"
    :viewBox="geometry && `0 0 ${geometry.width} ${geometry.height}`">
    <path v-if="geometry" ref="outline" :d="geometry.path" :opacity="track ? 0.26 : 0" />
    <path v-if="countdown && !rewinding" :key="countdown.id" ref="progress" class="ui-interval-ring__progress"
      :d="geometry?.path" pathLength="100" :stroke-dashoffset="offset" />
    <path ref="rewindPath" class="ui-interval-ring__rewind" :d="geometry?.path" pathLength="100" :stroke-dashoffset="offset" />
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

.ui-interval-ring__progress,
.ui-interval-ring__rewind {
  stroke-dasharray: 0 100;
}

.ui-interval-ring__progress {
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
