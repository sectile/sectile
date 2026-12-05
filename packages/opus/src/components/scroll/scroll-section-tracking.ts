import { onMounted, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from "vue";
import type { StateTransitionContext } from "../../component-transitions";
import { elementViewportFrame } from "../../utils/element-geometry";
import { prefersReducedMotion } from "../../utils/reduced-motion";

export interface ScrollSpySection {
  id: string;
  element: HTMLElement;
}

export interface ScrollSpyOptions {
  root?: MaybeRefOrGetter<HTMLElement | null | undefined>;
  content?: MaybeRefOrGetter<Element | null | undefined>;
  trackHash?: MaybeRefOrGetter<boolean>;
  onActiveIdChange?: (context: ScrollSpyActiveIdTransitionContext) => void;
}

export interface ScrollSpyActiveIdTransitionContext extends StateTransitionContext<string | null, "tracking" | "target"> {}

export interface ScrollToSectionOptions {
  behavior?: ScrollBehavior;
  focus?: boolean;
}

export function useScrollSpy(sections: MaybeRefOrGetter<readonly ScrollSpySection[]>, options: ScrollSpyOptions = {}) {
  const activeId = ref<string | null>(null);
  const sectionProgress = ref(0);
  const mounted = ref(false);
  let frame = 0;
  let requestedId: string | undefined;
  let layout: ReturnType<typeof measure> | undefined;

  function setActiveId(current: string | null, reason: ScrollSpyActiveIdTransitionContext["reason"]) {
    const previous = activeId.value;
    if (current === previous) return;
    activeId.value = current;
    options.onActiveIdChange?.({ previous, current, reason });
  }

  function metrics() {
    const root = toValue(options.root);
    const scroller = root ?? document.scrollingElement ?? document.documentElement;
    const frame = root ? elementViewportFrame(root) : undefined;
    const top = frame?.top ?? (root ? root.getBoundingClientRect().top + root.clientTop : 0);
    const padding = Number.parseFloat(getComputedStyle(root ?? document.documentElement).scrollPaddingTop) || 0;
    return { scroller, top, scale: frame?.scale.y ?? 1, padding, max: Math.max(0, scroller.scrollHeight - scroller.clientHeight) };
  }

  function sectionOffset(element: HTMLElement, padding: number) {
    return padding + (Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0);
  }

  function offsetFromViewport(element: HTMLElement, { top, scale }: ReturnType<typeof metrics>) {
    return (element.getBoundingClientRect().top - top) / scale;
  }

  function destination(element: HTMLElement, position: ReturnType<typeof metrics>) {
    const { scroller, padding, max } = position;
    return Math.max(0, Math.min(max, scroller.scrollTop + offsetFromViewport(element, position) - sectionOffset(element, padding)));
  }

  function measure() {
    const position = metrics();
    const { scroller, padding } = position;
    const scrollTop = scroller.scrollTop;
    const entries = toValue(sections)
      .filter(({ element }) => element.isConnected && element.getClientRects().length)
      .map(({ id, element }) => ({ id, element, offset: scrollTop + offsetFromViewport(element, position) }));
    return {
      ...position, entries,
      readingOffset: entries[0] ? sectionOffset(entries[0].element, padding) : padding,
    };
  }

  function update() {
    frame = 0;
    const position = layout ??= measure();
    const { scroller, entries, max, readingOffset } = position;
    const scrollTop = Math.max(0, Math.min(scroller.scrollTop, max));
    const last = entries.at(-1);
    if (!last) {
      sectionProgress.value = 0;
      setActiveId(null, "tracking");
      return;
    }

    const remaining = max - scrollTop;
    // At the end, include headings below the reading line that cannot scroll any higher.
    const overflow = Math.max(0, last.offset - max - readingOffset);
    const approach = Math.min(max, overflow);
    const bottomProgress = approach > 0 ? Math.max(0, 1 - remaining / approach) : 0;
    const line = scrollTop + readingOffset + overflow * bottomProgress + 4;
    let index = entries.length - 1;
    while (index > 0 && entries[index]!.offset > line) index--;
    const current = entries[index]!;

    if (requestedId) {
      const target = entries.find(section => section.id === requestedId);
      if (!target || Math.abs(scrollTop - destination(target.element, position)) >= 2) {
        requestedId = undefined;
      } else if (target !== current) {
        sectionProgress.value = 0.5;
        setActiveId(target.id, "target");
        return;
      }
    }

    const end = entries[index + 1]?.offset ?? max + readingOffset + overflow + 4;
    const span = end - current.offset;
    sectionProgress.value = span > 0 ? Math.max(0, Math.min((line - current.offset) / span, 1)) : 0;
    setActiveId(current.id, requestedId === current.id ? "target" : "tracking");
  }

  function scheduleUpdate() {
    if (mounted.value && !frame) frame = requestAnimationFrame(update);
  }

  function refresh() {
    layout = undefined;
    scheduleUpdate();
  }

  function markTarget(id: string) {
    requestedId = id;
    refresh();
  }

  function scrollToSection(id: string, { behavior = "instant", focus = false }: ScrollToSectionOptions = {}) {
    if (!mounted.value) return false;
    const section = toValue(sections).find(entry => entry.id === id);
    if (!section?.element.isConnected || !section.element.getClientRects().length) return false;
    const position = metrics();
    const reduced = prefersReducedMotion(position.scroller.ownerDocument);
    position.scroller.scrollTo({ top: destination(section.element, position), behavior: reduced ? "instant" : behavior });
    if (focus) section.element.focus({ preventScroll: true });
    markTarget(id);
    return true;
  }

  function syncHash() {
    const hash = window.location.hash.slice(1);
    requestedId = toValue(sections).find(section => encodeURIComponent(section.id) === hash || section.id === hash)?.id;
    refresh();
  }

  onMounted(() => { mounted.value = true; });
  watch(
    () => [mounted.value, toValue(options.root), toValue(options.content), toValue(options.trackHash)] as const,
    ([ready, root, content, trackHash], _, onCleanup) => {
      if (!ready) return;
      const viewport = root ?? window;
      viewport.addEventListener("scroll", scheduleUpdate, { passive: true });
      window.addEventListener("resize", refresh);
      if (trackHash) window.addEventListener("hashchange", syncHash);
      const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(refresh);
      resize?.observe(root ?? document.documentElement);
      if (content && content !== root) resize?.observe(content);
      const mutations = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(refresh);
      const scope = content ?? root ?? document.body;
      scope.addEventListener("load", refresh, true);
      mutations?.observe(scope, {
        subtree: true, childList: true, characterData: true,
        attributes: true, attributeFilter: ["class", "style", "hidden", "open"],
      });
      for (let ancestor = scope.parentElement; ancestor; ancestor = ancestor.parentElement) {
        mutations?.observe(ancestor, { attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });
      }
      document.fonts?.addEventListener("loadingdone", refresh);
      if (trackHash) syncHash();
      else {
        requestedId = undefined;
        refresh();
      }
      onCleanup(() => {
        viewport.removeEventListener("scroll", scheduleUpdate);
        window.removeEventListener("resize", refresh);
        window.removeEventListener("hashchange", syncHash);
        scope.removeEventListener("load", refresh, true);
        document.fonts?.removeEventListener("loadingdone", refresh);
        resize?.disconnect();
        mutations?.disconnect();
      });
    },
    { flush: "post" },
  );
  watch(() => toValue(sections).map(({ id, element }) => [id, element]), () => {
    if (mounted.value && toValue(options.trackHash)) syncHash();
    else refresh();
  }, { flush: "post" });
  onScopeDispose(() => { if (frame) cancelAnimationFrame(frame); });

  return { activeId: readonly(activeId), sectionProgress: readonly(sectionProgress), refresh, scrollToSection, markTarget };
}
