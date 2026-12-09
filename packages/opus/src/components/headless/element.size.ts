import { shallowRef, watch, type Ref } from "vue";

export function useElementSize(element: Readonly<Ref<Element | null>>, active: () => boolean = () => true) {
  const size = shallowRef({ width: 0, height: 0 });
  watch([element, active], ([target, enabled], _, onCleanup) => {
    if (!target || !enabled) {
      size.value = { width: 0, height: 0 };
      return;
    }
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
