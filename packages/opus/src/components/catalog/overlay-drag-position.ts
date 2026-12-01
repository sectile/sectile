import { useTemplateRef, watch } from "vue";

export type OverlayMovePoint = { x: number; y: number };
const origin = (): OverlayMovePoint => ({ x: 0, y: 0 });

export function useMovableOverlay(
  layout: () => HTMLElement | undefined | null,
  controls: () => HTMLElement | null,
  takeOffset: () => OverlayMovePoint,
  savedPosition: () => OverlayMovePoint | undefined,
) {
  const handle = useTemplateRef<HTMLElement>("handle");
  let point = origin();
  let drag: { id: number; target: HTMLElement; press: OverlayMovePoint; saved: OverlayMovePoint; start: OverlayMovePoint; started: boolean } | undefined;
  let suppressClick = false;

  function frame() {
    const box = layout();
    const win = box?.ownerDocument.defaultView;
    if (!box || !win || !box.offsetWidth || !box.offsetHeight) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const boundary = win.visualViewport;
    const left = boundary?.offsetLeft ?? 0;
    const top = boundary?.offsetTop ?? 0;
    const style = win.getComputedStyle(box);
    const inset = (edge: string) => Number.parseFloat(style.getPropertyValue(`--ui-overlay-safe-${edge}`)) || 0;
    const grip = (controls() ?? handle.value)?.getBoundingClientRect() ?? rect;
    return {
      box, rect, grip,
      scale: { x: rect.width / box.offsetWidth, y: rect.height / box.offsetHeight },
      bounds: {
        left: left + inset("left"),
        top: top + inset("top"),
        right: left + (boundary?.width ?? win.innerWidth) - inset("right"),
        bottom: top + (boundary?.height ?? win.innerHeight) - inset("bottom"),
      },
    };
  }

  function move(wish: OverlayMovePoint) {
    const geometry = frame();
    if (!geometry) return;
    const { box, rect, grip, scale, bounds } = geometry;
    const clamp = (wanted: number, start: number, end: number, lower: number, upper: number) =>
      Math.max(lower - start, Math.min(Math.max(lower - start, upper - end), wanted));
    const horizontal = rect.width <= bounds.right - bounds.left ? rect : grip;
    const vertical = rect.height <= bounds.bottom - bounds.top ? rect : grip;
    point = {
      x: point.x + clamp((wish.x - point.x) * scale.x, horizontal.left, horizontal.right, bounds.left, bounds.right) / scale.x,
      y: point.y + clamp((wish.y - point.y) * scale.y, vertical.top, vertical.bottom, bounds.top, bounds.bottom) / scale.y,
    };
    box.style.setProperty("--ui-overlay-move-x", `${point.x}px`);
    box.style.setProperty("--ui-overlay-move-y", `${point.y}px`);
  }

  function remember() {
    const saved = savedPosition();
    if (saved) Object.assign(saved, point);
  }

  function cleanup(restore: boolean) {
    const current = drag;
    drag = undefined;
    const box = layout();
    if (!current) return;
    if (restore && current.started) move(current.saved);
    if (current.target.hasPointerCapture(current.id)) current.target.releasePointerCapture(current.id);
    box?.removeAttribute("data-ui-overlay-dragging");
  }

  function down(event: PointerEvent) {
    if (event.defaultPrevented || !event.isPrimary || event.button !== 0 || drag) return;
    const target = event.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      return;
    }
    suppressClick = false;
    drag = {
      id: event.pointerId, target, press: { x: event.clientX, y: event.clientY },
      saved: { ...point }, start: { ...point }, started: false,
    };
  }

  function pointerMove(event: PointerEvent) {
    const current = drag;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.press.x;
    const dy = event.clientY - current.press.y;
    if (!current.started) {
      if (Math.hypot(dx, dy) < 4) return;
      current.started = true;
      suppressClick = true;
      layout()?.setAttribute("data-ui-overlay-dragging", "");
      const offset = takeOffset();
      current.start = { x: point.x + offset.x, y: point.y + offset.y };
    }
    const scale = frame()?.scale;
    if (scale) move({ x: current.start.x + dx / scale.x, y: current.start.y + dy / scale.y });
    event.preventDefault();
  }

  function finish(event: PointerEvent, restore = false) {
    if (event.pointerId !== drag?.id) return;
    if (drag.started && !restore) remember();
    cleanup(restore);
  }

  function acceptClick(event: MouseEvent) {
    if (!suppressClick || !event.detail) return true;
    suppressClick = false;
    event.preventDefault();
    return false;
  }

  function nudge(x: number, y: number) {
    const scale = frame()?.scale;
    if (!scale) return;
    move({ x: point.x + x / scale.x, y: point.y + y / scale.y });
    remember();
  }

  watch(layout, (box, _, onCleanup) => {
    const win = box?.ownerDocument.defaultView;
    if (!box || !win) return;
    box.setAttribute("data-ui-overlay-movable", "");
    let closed = box.dataset.state === "closed";
    function reset() {
      cleanup(false);
      point = origin();
      box!.style.removeProperty("--ui-overlay-move-x");
      box!.style.removeProperty("--ui-overlay-move-y");
    }
    const fit = () => {
      if (!box.isConnected || box.hidden) reset();
      else if (box.dataset.state === "closed") {
        closed = true;
        cleanup(false);
      } else {
        if (closed) {
          closed = false;
          reset();
        }
        if (box.inert) cleanup(false);
        else move(drag?.started ? point : savedPosition() ?? point);
      }
    };
    const fitAfterTransition = (event: TransitionEvent) => {
      if (event.target === box && event.propertyName === "transform") fit();
    };
    const size = typeof win.ResizeObserver === "function" ? new win.ResizeObserver(fit) : undefined;
    size?.observe(box);
    const observer = new win.MutationObserver(fit);
    observer.observe(box, { attributeFilter: ["data-state", "hidden", "inert"] });
    // Entrance scaling can temporarily leave more room than the settled panel has.
    box.addEventListener("transitionend", fitAfterTransition);
    win.addEventListener("resize", fit);
    win.visualViewport?.addEventListener("resize", fit);
    win.visualViewport?.addEventListener("scroll", fit);
    fit();
    onCleanup(() => {
      reset();
      box.removeAttribute("data-ui-overlay-movable");
      box.removeAttribute("data-ui-overlay-dragging");
      size?.disconnect();
      observer.disconnect();
      box.removeEventListener("transitionend", fitAfterTransition);
      win.removeEventListener("resize", fit);
      win.visualViewport?.removeEventListener("resize", fit);
      win.visualViewport?.removeEventListener("scroll", fit);
    });
  }, { immediate: true, flush: "post" });

  function center() {
    move(origin());
    remember();
  }

  return { handle, down, pointerMove, finish, acceptClick, nudge, center };
}
