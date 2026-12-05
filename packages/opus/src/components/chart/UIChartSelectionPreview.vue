<script setup lang="ts">
import type { ChartPlotRect } from "@sectile/chart/layout";
import type { ChartNavigationProps, ChartRootSlotProps } from "@sectile/vue/chart";
import { onMounted, onUnmounted, shallowRef, useTemplateRef } from "vue";
import { clientPointToLocal, clientRectToLocal, elementPositioningFrame, viewportClientFrame } from "../../utils/element-geometry";

const props = defineProps<{ scope: ChartRootSlotProps; navigation: ChartNavigationProps }>();
const preview = useTemplateRef<HTMLDivElement>("preview");
const bounds = shallowRef<{ translate: string; width: string; height: string }>();
let host: HTMLElement | null = null;
let listeners: AbortController | undefined;
let clearFrame: number | undefined;
let drag: {
  canvas: HTMLCanvasElement;
  id: number;
  clientStart: { x: number; y: number };
  viewport: { width: number; height: number };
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
  if (!projection?.layout || !state?.view) return;
  const { layout, viewport } = projection;
  const enabled = new Set(state.view.axes.map(({ axisID }) => axisID));
  const requested = props.navigation.axes;
  const axes = layout.axes.filter(({ axis }) => enabled.has(axis.id) && (!requested || requested.includes(axis.id)));
  const horizontal = axes.some(({ axis }) => axis.orientation === "x");
  const vertical = axes.some(({ axis }) => axis.orientation === "y");
  if (!horizontal && !vertical) return;
  const rect = canvas.getBoundingClientRect();
  clear();
  drag = {
    canvas, id: event.pointerId, clientStart: { x: event.clientX - rect.left, y: event.clientY - rect.top },
    viewport, plot: layout.plot, horizontal, vertical,
  };
}

function move(event: PointerEvent) {
  if (!host || !drag || event.pointerId !== drag.id) return;
  const { canvas, clientStart, viewport, plot, horizontal, vertical } = drag;
  const rect = canvas.getBoundingClientRect();
  const startX = rect.left + clientStart.x;
  const startY = rect.top + clientStart.y;
  // Sectile starts a region selection after four client pixels on either axis.
  if (Math.abs(event.clientX - startX) < 4 && Math.abs(event.clientY - startY) < 4) {
    bounds.value = undefined;
    return;
  }

  const canvasFrame = viewportClientFrame(rect, viewport);
  const hostFrame = elementPositioningFrame(host);
  if (!canvasFrame || !hostFrame) {
    bounds.value = undefined;
    return;
  }
  const start = clientPointToLocal(canvasFrame, startX, startY);
  const end = clientPointToLocal(canvasFrame, event.clientX, event.clientY);
  const left = horizontal ? Math.max(plot.x, Math.min(start.x, end.x)) : plot.x;
  const top = vertical ? Math.max(plot.y, Math.min(start.y, end.y)) : plot.y;
  const right = plot.x + plot.width;
  const bottom = plot.y + plot.height;
  const width = horizontal ? Math.min(Math.max(start.x, end.x), right) - left : plot.width;
  const height = vertical ? Math.min(Math.max(start.y, end.y), bottom) - top : plot.height;
  if (width < 0 || height < 0) {
    bounds.value = undefined;
    return;
  }

  const plotBox = clientRectToLocal(hostFrame, rect);
  const scaleX = plotBox.width / viewport.width;
  const scaleY = plotBox.height / viewport.height;
  bounds.value = {
    translate: `${plotBox.x + left * scaleX}px ${plotBox.y + top * scaleY}px`,
    width: `${width * scaleX}px`,
    height: `${height * scaleY}px`,
  };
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
