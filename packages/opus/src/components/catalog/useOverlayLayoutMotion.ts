import { watch } from "vue";

interface MotionOptions {
  readonly open?: () => boolean;
  readonly continuous?: () => boolean;
  readonly trackAnchor?: boolean;
  readonly animateSize?: boolean;
  readonly compress?: boolean;
  readonly enabled?: () => boolean;
}

type View = Window & typeof globalThis;
type Job = () => (() => void) | undefined;

const frameQueues = new WeakMap<Document, {
  add(job: Job, track: boolean): void;
  remove(job: Job): void;
  schedule(job: Job): void;
}>();

function queueFor(document: Document, window: View) {
  const existing = frameQueues.get(document);
  if (existing) return existing;
  const tracked = new Set<Job>();
  const pending = new Set<Job>();
  let frame = 0;

  function request() {
    if (!frame && !document.hidden && (tracked.size || pending.size)) frame = window.requestAnimationFrame(flush);
  }
  function flush() {
    frame = 0;
    const jobs = [...new Set([...tracked, ...pending])];
    pending.clear();
    const writes = jobs.map(job => job());
    for (const write of writes) write?.();
    request();
  }
  function visibility() {
    if (document.hidden && frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    } else {
      request();
    }
  }
  document.addEventListener("visibilitychange", visibility);
  const queue = {
    add(job: Job, track: boolean) {
      if (track) tracked.add(job);
      else tracked.delete(job);
      queue.schedule(job);
    },
    remove(job: Job) {
      tracked.delete(job);
      pending.delete(job);
      if (!tracked.size && !pending.size && frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    schedule(job: Job) {
      pending.add(job);
      request();
    },
  };
  frameQueues.set(document, queue);
  return queue;
}

function closeEnough(a: DOMRect, b: DOMRect) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) < 0.5;
}

function suspend(animation: Animation | undefined) {
  if (!animation?.effect) return;
  const effect = animation.effect;
  const time = animation.currentTime;
  animation.effect = null;
  return () => {
    animation.effect = effect;
    animation.currentTime = time;
  };
}

function localScale(element: HTMLElement, documentView: View, box: DOMRect) {
  if (!element.offsetWidth || !element.offsetHeight) return;
  for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
    const { transform, rotate } = documentView.getComputedStyle(ancestor);
    if (rotate && rotate !== "none" && rotate !== "0deg") return;
    if (transform === "none") continue;
    const matrix = new documentView.DOMMatrixReadOnly(transform);
    if (!matrix.is2D || matrix.b || matrix.c || matrix.a <= 0 || matrix.d <= 0) return;
  }
  return { x: box.width / element.offsetWidth, y: box.height / element.offsetHeight };
}

export function useOverlayLayoutMotion(
  positioner: () => HTMLElement | null | undefined,
  surface: () => HTMLElement | null | undefined,
  options: MotionOptions = {},
) {
  let retarget: (() => void) | undefined;
  let snapCurrent: (() => void) | undefined;
  let takeOffset: (() => { x: number; y: number }) | undefined;
  watch([positioner, surface], ([outer, inner], _, onCleanup) => {
    if (!outer || !inner) return;
    const document = outer.ownerDocument;
    const window = document.defaultView;
    if (!window) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const queue = queueFor(document, window);
    let layout: DOMRect | undefined;
    let animation: Animation | undefined;
    let hold: Animation | undefined;
    let immediate = false;
    let seenOpen = false;

    function clear() {
      animation?.cancel();
      hold?.cancel();
      inner?.removeAttribute("data-ui-layout-moving");
      animation = hold = undefined;
    }

    function opened() {
      const state = outer!.dataset.state;
      return options.open?.() ?? (state ? state === "open" : !outer!.hidden);
    }

    function measure() {
      if (!outer!.isConnected || !inner!.isConnected || outer!.hidden) {
        return () => { clear(); seenOpen = false; layout = undefined; };
      }
      if (!opened()) {
        return () => { animation?.pause(); seenOpen = false; layout = undefined; };
      }
      if (outer!.inert) return () => { clear(); seenOpen = false; layout = undefined; };
      const base = window!.getComputedStyle(outer!);
      if (base.visibility === "hidden") return;
      const direct = immediate || motion.matches || options.enabled?.() === false || options.continuous?.()
        || outer!.dataset.swipe === "move" || outer!.hasAttribute("data-ui-overlay-dragging");
      immediate = false;
      const from = animation ? inner!.getBoundingClientRect() : layout;
      const resumeSurface = suspend(animation);
      const resumeBox = suspend(hold);
      const to = inner!.getBoundingClientRect();
      if (!(to.width && to.height)) {
        resumeBox?.();
        resumeSurface?.();
        return;
      }
      if (seenOpen && !direct && layout && closeEnough(layout, to)) {
        resumeBox?.();
        resumeSurface?.();
        return;
      }
      const css = window!.getComputedStyle(inner!);
      const width = css.width;
      const height = css.height;
      const outerWidth = base.width;
      const outerHeight = base.height;
      const token = css.getPropertyValue("--ui-motion-standard").trim();
      const duration = Number.parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
      const easing = css.getPropertyValue("--ui-ease-out").trim() || "ease-out";
      const scale = from && seenOpen && !direct && duration > 0 && typeof inner!.animate === "function"
        ? localScale(inner!, window!, to) : undefined;
      const wasOpen = seenOpen;
      layout = to;
      seenOpen = true;

      return () => {
        clear();
        if (!wasOpen || !from || !scale || closeEnough(from, to)) return;
        const x = (from.x - to.x) / scale.x;
        const y = (from.y - to.y) / scale.y;
        const sizes = options.animateSize !== false && inner !== outer && Number.isFinite(Number.parseFloat(width))
          && Number.isFinite(Number.parseFloat(height));
        if (sizes) {
          const geometry = { width: outerWidth, height: outerHeight };
          hold = outer!.animate([geometry, geometry], { duration, fill: "both" });
        }
        const moving = inner!.animate([
          {
            translate: `${x}px ${y}px`,
            ...(options.compress ? { scale: `${from.width / to.width} ${from.height / to.height}` } : {}),
            ...(sizes ? {
              width: `${Math.max(0, Number.parseFloat(width) + (from.width - to.width) / scale.x)}px`,
              height: `${Math.max(0, Number.parseFloat(height) + (from.height - to.height) / scale.y)}px`,
            } : {}),
          },
          { translate: "0px 0px", ...(options.compress ? { scale: "1 1" } : {}), ...(sizes ? { width, height } : {}) },
        ], { duration, easing, fill: "both", composite: sizes || inner !== outer ? "replace" : "add" });
        animation = moving;
        inner!.setAttribute("data-ui-layout-moving", "");
        moving.onfinish = () => { if (animation === moving) clear(); };
      };
    }

    const schedule = () => queue.add(measure, Boolean(options.trackAnchor && opened() && !outer.hidden && outer.isConnected));
    const snap = () => { immediate = true; schedule(); };
    const observer = new window.MutationObserver(schedule);
    observer.observe(outer, { attributeFilter: ["style", "hidden", "inert", "data-state", "data-side", "data-swipe", "data-presentation"] });
    observer.observe(inner, { childList: true, characterData: true, subtree: true });
    const resize = typeof window.ResizeObserver === "function" ? new window.ResizeObserver(schedule) : undefined;
    resize?.observe(outer);
    const stop = watch(() => [opened(), options.continuous?.(), options.enabled?.()], schedule, { flush: "post" });
    motion.addEventListener("change", snap);
    window.addEventListener("resize", snap);
    window.addEventListener("scroll", snap, { capture: true, passive: true });
    window.visualViewport?.addEventListener("resize", snap);
    window.visualViewport?.addEventListener("scroll", snap);
    retarget = schedule;
    snapCurrent = snap;
    takeOffset = () => {
      const translate = animation ? window.getComputedStyle(inner).translate : "";
      const [x, y] = translate.split(" ").map(Number.parseFloat);
      clear();
      snap();
      return { x: x || 0, y: y || 0 };
    };
    schedule();
    onCleanup(() => {
      stop();
      clear();
      queue.remove(measure);
      observer.disconnect();
      resize?.disconnect();
      motion.removeEventListener("change", snap);
      window.removeEventListener("resize", snap);
      window.removeEventListener("scroll", snap, true);
      window.visualViewport?.removeEventListener("resize", snap);
      window.visualViewport?.removeEventListener("scroll", snap);
      retarget = snapCurrent = undefined;
      takeOffset = undefined;
    });
  }, { immediate: true, flush: "post" });
  return {
    retarget: () => retarget?.(),
    snap: () => snapCurrent?.(),
    takeOffset: () => takeOffset?.() ?? { x: 0, y: 0 },
  };
}
