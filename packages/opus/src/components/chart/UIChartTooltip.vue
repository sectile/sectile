<script setup lang="ts">
import { hitTestChartProjection } from "@sectile/chart/query";
import type { ChartRootProps, ChartRootSlotProps } from "@sectile/vue/chart";
import { computed, inject, onMounted, onUnmounted, ref, shallowRef, useId, useTemplateRef, watch } from "vue";
import { clientPointToLocal, clientRectToLocal, elementPositioningFrame, viewportClientFrame } from "../../utils/element-geometry";
import { createResizeTargets } from "../../utils/element-resize";
import { chartStylesKey, chartSwatch } from "./chart-styles";
import { chartHoverSuspendedKey, chartPointerNavigationKey } from "./chart-navigation";
import { useSharedOverlay } from "../catalog/anchored-overlay";
import UIOverlayMotionSurface from "../catalog/UIOverlayMotionSurface.vue";
import { chartTooltipDetailsKey, createSharedChartTooltip, placeChartTooltipHorizontally, resolveChartTooltip, useChartTooltipHoverKey,
  type ChartTooltipDatum, type ChartTooltipGroup, type ChartTooltipSide, type ChartTooltipTarget } from "./chart-tooltip";
import type { ChartTickFormatter } from "./chart-renderer";

const props = defineProps<{
  scope: ChartRootSlotProps;
  getLabel?: NonNullable<ChartRootProps["dom"]>["getAccessibleDatumLabel"];
  shared?: boolean;
  groupValue?: ChartTooltipGroup;
  formatTick?: ChartTickFormatter;
}>();
defineSlots<{ default?(datum: ChartTooltipDatum): unknown }>();
const getDetails = inject(chartTooltipDetailsKey, undefined);
const styles = inject(chartStylesKey, undefined);
const pointerNavigation = inject(chartPointerNavigationKey, undefined);
const hoverSuspended = inject(chartHoverSuspendedKey, undefined);
const navigating = computed(() => !!pointerNavigation?.value);

type TooltipMode = "pointer" | "focus" | "touch";
const id = useId();
const surface = useTemplateRef<InstanceType<typeof UIOverlayMotionSurface>>("surface");
const content = useTemplateRef<HTMLDivElement>("content");
const mode = ref<TooltipMode>();
const hideForNavigation = computed(() => navigating.value
  || (hoverSuspended?.value === true && (mode.value === undefined || mode.value === "pointer")));
const focus = shallowRef<HTMLElement>();
const pointer = shallowRef<{ x: number; y: number }>();
const { active, open, activate, close } = useSharedOverlay<ChartTooltipTarget>();
const geometry = ref<{ translate: string; width: string; height: string; transformOrigin: string }>();
const bandGeometry = ref<{ translate: string; width: string; height: string }>();
let placementSide: ChartTooltipSide = "right";
let host: HTMLElement | null = null;
let canvas: HTMLCanvasElement | null = null;
const resize = createResizeTargets(positionTooltip);
let listeners: AbortController | undefined;
let lastPointerType = "";
let consumedPointer = false;

function readCursor() {
  const { controller, state } = props.scope;
  return controller ? controller.getSnapshot().state.cursor : state?.cursor;
}

const focusedCursor = shallowRef<ReturnType<typeof readCursor>>();
watch(() => props.scope.state?.cursor, () => { focusedCursor.value = readCursor(); }, { flush: "sync" });

const currentId = computed(() => {
  const state = props.scope.state;
  if (mode.value === "pointer") return state?.activeDatum;
  if (mode.value === "touch" || mode.value === "focus") return focusedCursor.value;
});
const hoveredHit = computed(() => {
  const projection = props.scope.projection;
  if (mode.value !== "pointer" && mode.value !== "touch") return;
  if (!pointer.value || !projection || (!projection.diagnostics.aggregateRepresentatives
    && !projection.batches.some(batch => batch.type === "polygon" || batch.part !== undefined))) return;
  const hit = hitTestChartProjection(projection, { ...pointer.value, maximumHits: 1 })[0];
  return hit?.kind === "aggregate" || hit?.id === currentId.value ? hit : undefined;
});
const projection = computed(() => props.scope.projection);
const definition = computed(() => props.scope.definition);
const sharedGroups = computed(() => props.shared
  ? createSharedChartTooltip({ projection: projection.value, definition: definition.value }, props.groupValue)
  : undefined);
const sharedTarget = computed(() => {
  if (!sharedGroups.value) return;
  const id = currentId.value;
  if (mode.value === "focus") return id == null ? undefined : sharedGroups.value.byId.get(id);
  if ((mode.value === "pointer" || mode.value === "touch") && pointer.value) {
    return sharedGroups.value.at(pointer.value);
  }
});
const targetKey = computed(() => {
  if (sharedTarget.value) return sharedTarget.value.key;
  const hit = hoveredHit.value;
  if (hit?.kind === "aggregate") return `aggregate:${hit.batchIndex}:${hit.primitiveIndex}`;
  const id = currentId.value;
  if (id != null) return `${typeof id}:${id}`;
});
const dismissed = ref<NonNullable<typeof targetKey.value>>();
watch(targetKey, () => { dismissed.value = undefined; }, { flush: "sync" });
const presentedKey = useChartTooltipHoverKey(targetKey, () => mode.value === "pointer" && open.value);
const target = computed(() => {
  if (hideForNavigation.value) return;
  const key = targetKey.value;
  if (key == null || key === dismissed.value) return;
  if (key !== presentedKey.value) return active.value?.value;
  if (sharedTarget.value) return sharedTarget.value;
  const candidate = hoveredHit.value ?? currentId.value;
  return candidate == null ? undefined : resolveChartTooltip(props.scope, candidate, props.getLabel, getDetails, props.formatTick);
});
const shown = computed(() => target.value ?? active.value?.value);

function setMode(next?: TooltipMode) {
  // Sectile can focus its option before the new cursor reaches the Vue slot.
  if (next === "focus" || next === "touch") focusedCursor.value = readCursor();
  if (mode.value === next) return;
  mode.value = next;
  dismissed.value = undefined;
}

watch(navigating, active => {
  if (!active) return;
  consumedPointer = true;
  pointer.value = undefined;
  setMode();
}, { flush: "sync" });

watch(() => hoverSuspended?.value, suspended => {
  if (!suspended || navigating.value) return;
  pointer.value = undefined;
  setMode();
}, { flush: "sync" });

function isChartFocus(node: EventTarget | null): node is HTMLElement {
  return node instanceof HTMLElement && (node === host
    || (node.matches('[role="option"]') && node.closest('[data-scope="chart"][data-part="root"]') === host));
}

function projectionPoint(event: MouseEvent) {
  const projection = props.scope.projection;
  if (!canvas || !projection) return;
  const frame = viewportClientFrame(canvas.getBoundingClientRect(), projection.viewport);
  if (frame) return clientPointToLocal(frame, event.clientX, event.clientY);
}

function bindCanvas() {
  const next = host?.querySelector<HTMLCanvasElement>('canvas[data-scope="chart"][data-part="renderer"]') ?? null;
  if (next === canvas) return;
  canvas = next;
  resize.setTargets([host, content.value, canvas]);
}

function positionTooltip() {
  const point = target.value;
  const element = surface.value?.element;
  const body = content.value;
  if (!point || !host || !element || !body) return;
  bindCanvas();
  const frame = elementPositioningFrame(host);
  if (!canvas || !frame) return;

  const { x: left, y: top, width: canvasWidth, height: canvasHeight } = clientRectToLocal(frame, canvas.getBoundingClientRect());
  const padding = Number.parseFloat(getComputedStyle(body).paddingLeft) || 0;
  const right = canvasWidth - padding;
  const bottom = canvasHeight - padding;
  if (right <= padding || bottom <= padding) return;

  body.style.setProperty("--ui-chart-tooltip-width-limit", `${right - padding}px`);
  body.style.setProperty("--ui-chart-tooltip-height-limit", `${bottom - padding}px`);
  const width = body.offsetWidth;
  const height = body.offsetHeight;
  if (!width || !height) return;
  const anchorX = point.anchor.x * canvasWidth / point.viewport.width;
  const anchorY = point.anchor.y * canvasHeight / point.viewport.height;
  const entering = !open.value;
  const continuing = !entering || Number.parseFloat(getComputedStyle(element).opacity) > 0;
  const { side, x } = placeChartTooltipHorizontally(anchorX, width,
    { start: padding, end: right, gap: padding }, continuing ? placementSide : "right");
  const y = Math.max(padding, Math.min(anchorY - height / 2, bottom - height));
  if (!activate(point, canvas)) {
    closeTooltip();
    return;
  }
  placementSide = side;
  const band = point.band;
  bandGeometry.value = band && {
    translate: `${left + band.x * canvasWidth / point.viewport.width}px ${top + band.y * canvasHeight / point.viewport.height}px`,
    width: `${band.width * canvasWidth / point.viewport.width}px`,
    height: `${band.height * canvasHeight / point.viewport.height}px`,
  };
  // Keep the scale pivot steady through an interrupted entrance or exit.
  const previousOrigin = continuing ? geometry.value?.transformOrigin : undefined;
  const nextGeometry = {
    translate: `${left + x}px ${top + y}px`,
    width: `${width}px`,
    height: `${height}px`,
    transformOrigin: previousOrigin ?? `${side === "right" ? "left" : "right"} center`,
  };
  if (!entering && geometry.value?.translate === nextGeometry.translate
    && geometry.value.width === nextGeometry.width && geometry.value.height === nextGeometry.height) return;
  geometry.value = nextGeometry;
}

function closeTooltip() {
  if (!open.value) return;
  const element = surface.value?.element;
  if (element && geometry.value) {
    const { translate, width, height } = getComputedStyle(element);
    geometry.value = { ...geometry.value, translate, width, height };
  }
  close();
}

watch(target, next => {
  if (!next) closeTooltip();
});
watch(target, positionTooltip, { flush: "post" });

watch([open, focus, mode], ([visible, node, input], _, onCleanup) => {
  if (!visible || !node || input !== "focus") return;
  const descriptions = new Set(node.getAttribute("aria-describedby")?.split(/\s+/).filter(Boolean));
  descriptions.add(id);
  node.setAttribute("aria-describedby", [...descriptions].join(" "));
  onCleanup(() => {
    const remaining = node.getAttribute("aria-describedby")?.split(/\s+/).filter(token => token && token !== id);
    if (remaining?.length) node.setAttribute("aria-describedby", remaining.join(" "));
    else node.removeAttribute("aria-describedby");
  });
}, { flush: "post" });

onMounted(() => {
  host = surface.value?.element?.parentElement ?? null;
  if (!host || !content.value) return;
  const currentHost = host;
  resize.setTargets([host, content.value]);
  bindCanvas();
  listeners = new AbortController();
  const signal = listeners.signal;
  const pointAtCanvas = (event: PointerEvent) => {
    if (!canvas || event.target !== canvas) return;
    lastPointerType = event.pointerType;
    if (navigating.value || mode.value === "focus" || event.buttons) return;
    if (props.shared || props.scope.projection?.diagnostics.aggregateRepresentatives) pointer.value = projectionPoint(event);
    if (event.pointerType !== "touch") setMode("pointer");
  };
  host.addEventListener("pointermove", pointAtCanvas, { signal });
  host.addEventListener("pointerdown", event => {
    if (event.target !== canvas) return;
    lastPointerType = event.pointerType;
    if (!navigating.value && event.isPrimary && event.button === 0) consumedPointer = false;
  }, { signal });
  host.addEventListener("pointercancel", event => {
    if (event.target !== canvas) return;
    if (mode.value === "pointer") setMode();
  }, { signal });
  host.addEventListener("pointerout", event => {
    if (event.target === canvas && mode.value === "pointer") setMode();
  }, { signal });
  host.addEventListener("click", event => {
    if (event.target !== canvas || navigating.value || (consumedPointer && event.detail !== 0)) return;
    const node = currentHost.ownerDocument.activeElement;
    const projection = props.scope.projection;
    const point = projectionPoint(event);
    const hit = projection && point && hitTestChartProjection(projection, { ...point, maximumHits: 1 })[0];
    const cursor = props.scope.controller?.getSnapshot().state.cursor;
    if (isChartFocus(node) && hit?.kind === "datum" && hit.id === cursor) {
      focus.value = node;
      dismissed.value = undefined;
      setMode("focus");
    } else if (lastPointerType === "touch") {
      pointer.value = point;
      setMode("touch");
    } else if (node === currentHost && mode.value === "focus") {
      pointer.value = point;
      setMode("pointer");
    }
  }, { signal });
  host.ownerDocument.addEventListener("pointerdown", event => {
    if (mode.value === "touch" && event.target instanceof Node && !currentHost.contains(event.target)) setMode();
  }, { signal, capture: true });
  host.ownerDocument.addEventListener("keydown", event => {
    if (event.key === "Escape" && mode.value === "pointer" && open.value) dismissed.value = targetKey.value ?? undefined;
  }, { signal });
  host.addEventListener("focusin", event => {
    if (!isChartFocus(event.target)) return;
    focus.value = event.target;
    if (event.target !== host || !mode.value) setMode("focus");
  }, { signal });
  host.addEventListener("focusout", event => {
    if (!isChartFocus(event.target) || isChartFocus(event.relatedTarget)) return;
    focus.value = undefined;
    if (mode.value === "focus") setMode();
  }, { signal });
  host.addEventListener("keydown", event => {
    if (event.key === "Escape" && open.value && targetKey.value != null) {
      dismissed.value = targetKey.value;
      event.stopPropagation();
      event.preventDefault();
    } else if (isChartFocus(event.target) && /^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(event.key)) {
      focus.value = event.target;
      setMode("focus");
    }
  }, { signal, capture: true });
});

onUnmounted(() => {
  resize.disconnect();
  listeners?.abort();
});
</script>

<template>
  <UIOverlayMotionSurface
    v-if="shared"
    class="ui-chart-tooltip__band"
    aria-hidden="true"
    :open="open && !!bandGeometry"
    :data-open="open && !!bandGeometry"
    :data-navigating="hideForNavigation"
    :style="bandGeometry"
  >
    <template #default />
  </UIOverlayMotionSurface>
  <UIOverlayMotionSurface
    :id="id"
    ref="surface"
    class="ui-chart-tooltip"
    role="tooltip"
    :open="open"
    :aria-hidden="!open"
    :data-open="open"
    :data-navigating="hideForNavigation"
    :style="[geometry, styles?.tooltip]"
  >
    <div ref="content" class="ui-chart-tooltip__content">
      <slot v-if="shown" v-bind="shown.datum">
        <strong class="ui-chart-tooltip__title">{{ shown.datum.title }}</strong>
        <div v-for="item in shown.datum.items" :key="item.colorIndex" class="ui-chart-tooltip__value">
          <span class="ui-chart-tooltip__series">
            <span class="ui-chart-legend__swatch"
              :style="{ backgroundColor: chartSwatch(item.colorIndex, styles, item.colorMark, item.colorSeries, item.markKind) }" aria-hidden="true" />
            {{ item.series }}
          </span>
          <strong>{{ item.description }}</strong>
        </div>
        <div v-if="!shown.datum.items && shown.datum.description !== null" class="ui-chart-tooltip__value">
          <span v-if="shown.datum.series" class="ui-chart-tooltip__series">
            <span v-if="shown.datum.colorIndex !== undefined" class="ui-chart-legend__swatch"
              :style="{ backgroundColor: chartSwatch(shown.datum.colorIndex, styles, shown.datum.colorMark, shown.datum.colorSeries, shown.datum.markKind) }" aria-hidden="true" />
            {{ shown.datum.series }}
          </span>
          <strong>{{ shown.datum.description }}</strong>
        </div>
      </slot>
    </div>
  </UIOverlayMotionSurface>
</template>
