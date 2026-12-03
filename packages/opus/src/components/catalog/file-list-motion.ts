import { nextTick, onScopeDispose, ref, watch } from "vue";

const motionQuery = "(prefers-reduced-motion: no-preference)";

export function useFileListMotion(
  frame: () => HTMLElement | null,
  itemCount: () => number,
) {
  const keepVisible = ref(false);
  let resize: Animation | undefined;
  watch(itemCount, async (count, _, onCleanup) => {
    const outer = frame();
    const view = outer?.ownerDocument.defaultView;
    if (!outer || !view || typeof outer.animate !== "function") return;

    const style = view.getComputedStyle(outer);
    const from = style.display === "none" ? "0px" : style.blockSize;
    const token = style.getPropertyValue("--ui-motion-standard").trim();
    const duration = Number.parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
    const easing = style.getPropertyValue("--ui-ease-out").trim() || "ease-out";
    const motion = view.matchMedia(motionQuery);
    resize?.cancel();
    resize = undefined;
    const animate = duration > 0 && motion.matches;
    keepVisible.value = count === 0 && animate;
    if (!animate) return;

    let interrupted = false;
    onCleanup(() => { interrupted = true; });
    await nextTick();
    if (interrupted) return;

    const to = outer.isConnected && motion.matches ? view.getComputedStyle(outer).blockSize : undefined;
    if (!to || from === to) {
      keepVisible.value = false;
      return;
    }
    const animation = outer.animate([
      { blockSize: from, overflow: "clip" },
      { blockSize: to, overflow: "clip" },
    ], { duration, easing });
    resize = animation;
    const stop = () => animation.cancel();
    const release = () => {
      motion.removeEventListener("change", stop);
      if (resize === animation) {
        resize = undefined;
        keepVisible.value = false;
      }
    };
    motion.addEventListener("change", stop);
    void animation.finished.then(release, release);
  });
  onScopeDispose(() => resize?.cancel());

  let departingBoxes: Map<Element, Pick<CSSStyleDeclaration, "top" | "left" | "width" | "height">> | undefined;
  function pinLeavingRow(element: Element) {
    element.setAttribute("inert", "");
    const list = element.parentElement;
    if (!list || !element.ownerDocument.defaultView?.matchMedia(motionQuery).matches) return;

    if (!departingBoxes) {
      // Read all positions before the first exit changes the grid layout.
      const origin = list.getBoundingClientRect();
      const scaleX = origin.width && list.offsetWidth ? origin.width / list.offsetWidth : 1;
      const scaleY = origin.height && list.offsetHeight ? origin.height / list.offsetHeight : 1;
      departingBoxes = new Map(Array.from(list.children, row => {
        const box = row.getBoundingClientRect();
        return [row, {
          top: `${(box.top - origin.top) / scaleY}px`,
          left: `${(box.left - origin.left) / scaleX}px`,
          width: `${box.width / scaleX}px`,
          height: `${box.height / scaleY}px`,
        }];
      }));
      queueMicrotask(() => { departingBoxes = undefined; });
    }
    Object.assign((element as HTMLElement).style, departingBoxes.get(element));
  }

  return { keepVisible, pinLeavingRow };
}
