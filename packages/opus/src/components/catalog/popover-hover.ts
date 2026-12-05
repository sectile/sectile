import { shallowRef, watch } from "vue";
import { useDelayedAction } from "../../utils/delayed-action";

export function usePopoverHover(options: {
  enabled: () => boolean;
  open: () => boolean;
  openDelay: () => number;
  closeDelay: () => number;
  requestOpen(): void;
  requestClose(): void;
}) {
  const byHover = shallowRef(false);
  const focusInPanel = shallowRef(false);
  const { schedule, cancel } = useDelayedAction();
  let openingFromHover = false;
  let overTrigger = false;
  let overPanel = false;

  function closeWhenOutside() {
    cancel();
    if (options.enabled() && options.open() && byHover.value && !overTrigger && !overPanel && !focusInPanel.value) {
      schedule(() => options.requestClose(), options.closeDelay());
    }
  }

  watch(options.open, open => {
    if (open) {
      if (!openingFromHover) byHover.value = false;
      openingFromHover = false;
      if (!overTrigger && byHover.value) closeWhenOutside();
      return;
    }
    openingFromHover = false;
    overPanel = false;
    cancel();
  }, { flush: "sync" });

  watch(options.enabled, enabled => {
    if (enabled) return;
    cancel();
    openingFromHover = false;
    byHover.value = false;
    overTrigger = false;
    overPanel = false;
  }, { flush: "sync" });

  return {
    byHover,
    focusInPanel,
    enterTrigger(event: PointerEvent, capture: () => void) {
      const target = event.currentTarget;
      if (!options.enabled() || event.defaultPrevented || event.pointerType === "touch" || !(target instanceof HTMLElement)
        || target.matches(":disabled, [aria-disabled='true']")) return;
      overTrigger = true;
      cancel();
      if (options.open()) return;
      schedule(() => {
        if (!target.isConnected || !options.enabled()) return;
        openingFromHover = true;
        byHover.value = true;
        focusInPanel.value = false;
        capture();
        options.requestOpen();
      }, options.openDelay());
    },
    leaveTrigger(event: PointerEvent) {
      if (!options.enabled() || event.pointerType === "touch") return;
      overTrigger = false;
      closeWhenOutside();
    },
    activateTrigger() {
      cancel();
      if (!options.open()) {
        openingFromHover = false;
        byHover.value = false;
      }
    },
    panelHandlers: {
      onPointerenter(event: PointerEvent) {
        if (!options.enabled() || event.pointerType === "touch") return;
        overPanel = true;
        cancel();
      },
      onPointerleave(event: PointerEvent) {
        if (!options.enabled() || event.pointerType === "touch") return;
        overPanel = false;
        closeWhenOutside();
      },
      onFocusin() {
        focusInPanel.value = true;
        if (byHover.value) cancel();
      },
      onFocusout(event: FocusEvent) {
        if (event.currentTarget instanceof HTMLElement && event.relatedTarget instanceof Node
          && event.currentTarget.contains(event.relatedTarget)) return;
        focusInPanel.value = false;
        closeWhenOutside();
      },
    },
  };
}
