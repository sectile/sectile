<script setup lang="ts">
import type { ChartPlotRect } from "@sectile/chart/layout";
import type { ChartNavigationProps, ChartRootSlotProps } from "@sectile/vue/chart";
import { onMounted, onUnmounted, shallowRef, useTemplateRef } from "vue";

const props = defineProps<{ scope: ChartRootSlotProps; navigation: ChartNavigationProps }>();
const preview = useTemplateRef<HTMLDivElement>("preview");
const bounds = shallowRef<{ translate: string; width: string; height: string }>();
let host: HTMLElement | null = null;
let listeners: AbortController | undefined;
let clearFrame: number | undefined;
let drag: {
  canvas: HTMLCanvasElement;
  id: number;
  startX: number;
  startY: number;
  plot: ChartPlotRect;
  horizontal: boolean;
  vertical: boolean;
} | undefined;

function clear() {
  drag = undefined;
  bounds.value = undefined;
  if (clearFrame !== undefined) host?.ownerDocument.defaultView?.cancelAnimationFrame(clearFrame);
  clearFrame = undefined;
}

function start(event: PointerEvent) {
  const canvas = event.target;
  if (event.button !== 0 || !(canvas instanceof HTMLCanvasElement)
    || !canvas.matches('[data-scope="chart"][data-part="renderer"]')
    || canvas.closest('[data-scope="chart"][data-part="root"]') !== host
    || (canvas.hasPointerCapture && !canvas.hasPointerCapture(event.pointerId))) return;
  if (drag) {
    if (props.navigation.pinch && event.pointerId !== drag.id) clear();
    return;
  }

  const { projection, state } = props.scope;
  const layout = projection?.layout;
  if (!layout || !state?.view) return;
  const enabled = new Set(state.view.axes.map(({ axisID }) => axisID));
  const requested = props.navigation.axes;
  const axes = layout.axes.filter(({ axis }) => enabled.has(axis.id) && (!requested || requested.includes(axis.id)));
  const horizontal = axes.some(({ axis }) => axis.orientation === "x");
  const vertical = axes.some(({ axis }) => axis.orientation === "y");
  if (!horizontal && !vertical) return;
  const rect = canvas.getBoundingClientRect();
  clear();
  drag = { canvas, id: event.pointerId, startX: event.clientX - rect.left, startY: event.clientY - rect.top,
    plot: layout.plot, horizontal, vertical };
}

function move(event: PointerEvent) {
  if (!host || !drag || event.pointerId !== drag.id) return;
  const { canvas, startX, startY, plot, horizontal, vertical } = drag;
  const rect = canvas.getBoundingClientRect();
  const endX = event.clientX - rect.left;
  const endY = event.clientY - rect.top;
  if (Math.abs(endX - startX) < 4 && Math.abs(endY - startY) < 4) {
    bounds.value = undefined;
    return;
  }

  const left = horizontal ? Math.max(plot.x, Math.min(startX, endX)) : plot.x;
  const top = vertical ? Math.max(plot.y, Math.min(startY, endY)) : plot.y;
  const right = plot.x + plot.width;
  const bottom = plot.y + plot.height;
  const width = horizontal ? Math.min(Math.max(startX, endX), right) - left : plot.width;
  const height = vertical ? Math.min(Math.max(startY, endY), bottom) - top : plot.height;
  if (width < 0 || height < 0) {
    bounds.value = undefined;
    return;
  }

  const origin = host.getBoundingClientRect();
  const x = rect.left - origin.left - host.clientLeft + host.scrollLeft + left;
  const y = rect.top - origin.top - host.clientTop + host.scrollTop + top;
  bounds.value = { translate: `${x}px ${y}px`, width: `${width}px`, height: `${height}px` };
}

function finish(event: PointerEvent) {
  if (event.pointerId !== drag?.id) return;
  move(event);
  drag = undefined;
  if (!bounds.value) return;
  // Keep the preview until the chart has painted the committed selection.
  clearFrame = host?.ownerDocument.defaultView?.requestAnimationFrame(() => {
    clearFrame = undefined;
    clear();
  });
}

function cancel(event: PointerEvent) {
  if (event.pointerId === drag?.id) clear();
}

onMounted(() => {
  host = preview.value?.parentElement ?? null;
  if (!host) return;
  listeners = new AbortController();
  const options = { signal: listeners.signal };
  host.addEventListener("pointerdown", start, options);
  host.addEventListener("pointermove", move, options);
  host.addEventListener("pointerup", finish, options);
  host.addEventListener("pointercancel", cancel, options);
  host.addEventListener("lostpointercapture", cancel, options);
  host.ownerDocument.defaultView?.addEventListener("blur", clear, options);
});

onUnmounted(() => {
  listeners?.abort();
  clear();
});
</script>

<template>
  <div ref="preview" class="ui-chart-selection-preview" aria-hidden="true" :hidden="!bounds" :style="bounds" />
</template>
