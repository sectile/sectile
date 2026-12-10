import { ref, shallowRef } from "vue";

// A reorder handle captures the pointer on press. Forward the resulting click
// to the original button when the pointer never traveled far enough to drag.
export function useReorderHandleActivation() {
  const dragging = ref(false);
  const pointerOrigin = shallowRef<{ x: number; y: number }>();
  let press: { button: HTMLButtonElement; id: number; x: number; y: number; cancelled: boolean; activate: boolean } | undefined;
  let dropAllowed = true;

  function reset() {
    press = undefined;
    dragging.value = false;
    pointerOrigin.value = undefined;
    dropAllowed = true;
  }

  function prepare(event: PointerEvent) {
    if (event.isPrimary && event.button === 0) reset();
  }

  function cancel(event: PointerEvent) {
    if (event.pointerId === press?.id) reset();
  }

  function start(event: PointerEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return event.stopPropagation();
    const button = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0 || !event.isPrimary || !(button instanceof HTMLButtonElement) || button.disabled) return;
    press = { button, id: event.pointerId, x: event.clientX, y: event.clientY, cancelled: false, activate: false };
    pointerOrigin.value = { x: event.clientX, y: event.clientY };
  }

  function move(event: PointerEvent) {
    if (!press || event.pointerId !== press.id || dragging.value) return;
    const dx = Math.abs(event.clientX - press.x);
    const dy = Math.abs(event.clientY - press.y);
    if (dy >= 5 && dy > dx) press.cancelled = true;
    if (!press.cancelled && dx >= 5) dragging.value = true;
    else event.stopPropagation();
  }

  function release(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return;
    const { clientX: x, clientY: y } = event;
    const viewport = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const hit = press.button.ownerDocument.elementFromPoint(x, y);
    press.activate = !press.cancelled && !dragging.value && !!hit && press.button.contains(hit);
    dropAllowed = dragging.value && x >= viewport.left && x <= viewport.right && y >= viewport.top - 16 && y <= viewport.bottom + 16;
    dragging.value = false;
  }

  function click(event: MouseEvent) {
    if (!press || !event.detail) return;
    const { button, activate } = press;
    reset();
    if (activate && event.target instanceof Node && button.contains(event.target)) return;
    event.stopPropagation();
    event.preventDefault();
    if (activate && button.isConnected) button.click();
  }

  function keydown(event: KeyboardEvent) {
    dropAllowed = true;
    if (event.key === "Escape" && press) {
      press.cancelled = true;
      dragging.value = false;
    }
  }

  return { dragging, pointerOrigin, prepare, cancel, start, move, release, click, keydown, canCommit: () => dropAllowed };
}
