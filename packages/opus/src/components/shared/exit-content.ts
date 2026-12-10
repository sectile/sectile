import { shallowRef, watch } from "vue";

/** Follow the panel's own presence so content remains available through its exit. */
export function useExitContent(enabled: () => boolean, panel: () => HTMLElement | undefined) {
  const visible = shallowRef(false);
  watch(() => enabled() ? panel() : undefined, (element, _, onCleanup) => {
    const update = () => { visible.value = Boolean(element && !element.hidden); };
    update();
    const Observer = element?.ownerDocument.defaultView?.MutationObserver;
    if (!element || !Observer) return;
    const observer = new Observer(update);
    observer.observe(element, { attributeFilter: ["hidden"] });
    onCleanup(() => observer.disconnect());
  }, { flush: "post" });

  return (active: boolean) => !enabled() || active || visible.value;
}
