import { useMediaGesture, type MediaGestureInput } from "@sectile/vue/media-gesture";
import { computed, shallowRef, watch, type Ref } from "vue";
import { useShortcuts } from "./headless/keyboard-shortcuts";
import type { RulerSurfaceProps, RulerView } from "./ruler-options";

type Point = { x: number; y: number };
type Size = { width: number; height: number };
const fitPadding = 16;
const panStep = 32;
const defaultLimits = { min: 25, max: 400 };

export function useRulerSize(element: Readonly<Ref<Element | null>>, active: () => boolean) {
  const size = shallowRef<Size>({ width: 0, height: 0 });
  watch([element, active], ([target, enabled], _, onCleanup) => {
    if (!target || !enabled) return;
    size.value = { width: target.clientWidth, height: target.clientHeight };
    if (typeof ResizeObserver !== "function") return;

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      size.value = { width, height };
    });
    observer.observe(target);
    onCleanup(() => observer.disconnect());
  }, { flush: "post" });
  return size;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function limitOffset(offset: number, viewport: number, sheet: number) {
  const visibleEdge = Math.min(panStep, viewport / 2, sheet / 2);
  const limit = (viewport + sheet) / 2 - visibleEdge;
  return clamp(Number.isFinite(offset) ? offset : 0, -limit, limit);
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function useRulerView(area: Readonly<Ref<HTMLElement | null>>, props: RulerSurfaceProps, view: Ref<RulerView | null>) {
  const active = computed(() => props.interactive === true);
  const size = useRulerSize(area, () => active.value);
  const ready = computed(() => [size.value.width, size.value.height, props.width, props.height]
    .every(value => Number.isFinite(value) && value > 0));
  const limits = computed(() => {
    const value = props.zoomLimits;
    return value && value.min > 0 && Number.isFinite(value.min) && Number.isFinite(value.max) && value.max >= value.min
      ? value : defaultLimits;
  });
  const fitScale = computed(() => {
    if (!ready.value) return 1;
    const { width, height } = size.value;
    return Math.min(Math.max(1, width - fitPadding * 2) / props.width, Math.max(1, height - fitPadding * 2) / props.height);
  });
  const baseScale = computed(() => {
    const preferred = props.pixelsPerUnit;
    return preferred !== undefined && preferred > 0 && Number.isFinite(preferred) ? preferred : fitScale.value;
  });
  const fitZoom = computed(() => limitZoom(Math.floor(fitScale.value / baseScale.value * 100)));
  const zoom = computed(() => limitZoom(view.value?.zoom ?? fitZoom.value));
  const scale = computed(() => baseScale.value * zoom.value / 100);
  const center = computed(() => ({ x: size.value.width / 2, y: size.value.height / 2 }));
  const sheet = computed(() => ({ width: props.width * scale.value, height: props.height * scale.value }));
  const offset = computed(() => visibleOffset(view.value ?? { x: 0, y: 0 }, scale.value));
  const origin = computed(() => ({
    x: center.value.x + offset.value.x - sheet.value.width / 2,
    y: center.value.y + offset.value.y - sheet.value.height / 2,
  }));
  const panning = shallowRef(false);

  function limitZoom(value: number) {
    return clamp(Number.isFinite(value) ? value : 100, limits.value.min, limits.value.max);
  }

  function visibleOffset(point: Point, pixelsPerUnit: number) {
    const { width, height } = size.value;
    return {
      x: limitOffset(point.x, width, props.width * pixelsPerUnit),
      y: limitOffset(point.y, height, props.height * pixelsPerUnit),
    };
  }

  function moveView(before: Point, after: Point, requestedZoom = zoom.value) {
    if (!active.value || !ready.value) return;
    const nextZoom = limitZoom(requestedZoom);
    const ratio = nextZoom / zoom.value;
    const { x, y } = center.value;
    const current = offset.value;
    const next = {
      x: after.x - x + (x + current.x - before.x) * ratio,
      y: after.y - y + (y + current.y - before.y) * ratio,
    };
    view.value = { ...visibleOffset(next, baseScale.value * nextZoom / 100), zoom: nextZoom };
  }

  function move(input: MediaGestureInput) {
    if (input.kind === "drag") {
      const measured = gesture.measure([input.before, input.after]);
      if (measured.ok) moveView(...measured.value.points);
      return;
    }

    const measured = gesture.measure([...input.before, ...input.after]);
    if (!measured.ok) return;
    const [beforeA, beforeB, afterA, afterB] = measured.value.points;
    const before = Math.hypot(beforeA.x - beforeB.x, beforeA.y - beforeB.y);
    const after = Math.hypot(afterA.x - afterB.x, afterA.y - afterB.y);
    const nextZoom = before > 0 ? zoom.value * after / before : zoom.value;
    moveView(midpoint(beforeA, beforeB), midpoint(afterA, afterB), nextZoom);
  }

  const gesture = useMediaGesture({
    element: area,
    active,
    admitPointer: input => props.admitPointer?.(input) ?? !input.protectedOrigin,
    onStart() {
      panning.value = true;
      return true;
    },
    onMove: move,
    onEnd() { panning.value = false; },
  });

  function hasFocus() {
    return active.value && (area.value?.matches(":focus") ?? false);
  }

  function panBy(x: number, y: number) {
    return { repeat: true, handler: () => moveView({ x: 0, y: 0 }, { x, y }) };
  }

  useShortcuts({
    ArrowLeft: panBy(panStep, 0),
    ArrowRight: panBy(-panStep, 0),
    ArrowUp: panBy(0, panStep),
    ArrowDown: panBy(0, -panStep),
    Home: fit,
  }, { target: area, enabled: hasFocus });

  function wheel(event: WheelEvent) {
    if (!hasFocus() || !ready.value || panning.value || event.defaultPrevented || !event.cancelable || event.altKey || event.metaKey) return;
    const measured = gesture.measure([{ x: event.clientX, y: event.clientY }]);
    if (!measured.ok) return;
    const { viewport, points: [point] } = measured.value;
    const units = event.deltaMode;
    const dx = event.deltaX * (units === 2 ? viewport.width : units === 1 ? 16 : 1);
    const dy = event.deltaY * (units === 2 ? viewport.height : units === 1 ? 16 : 1);
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || dx === 0 && dy === 0) return;

    event.preventDefault();
    if (event.ctrlKey) moveView(point, point, zoom.value * Math.exp(-dy / 200));
    else moveView(point, { x: point.x - dx, y: point.y - dy });
  }

  function zoomBy(percentagePoints: number) {
    moveView(center.value, center.value, zoom.value + percentagePoints);
  }

  function fit() {
    if (!active.value || !ready.value) return;
    gesture.cancel();
    view.value = { zoom: fitZoom.value, x: 0, y: 0 };
  }

  watch([active, ready, view], ([enabled, measured, current]) => {
    if (enabled && measured && current === null) fit();
  }, { flush: "post" });

  return { size, ready, scale, zoom, limits, sheet, origin, panning, fit, zoomBy, wheel };
}
