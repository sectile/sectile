import type { ObjectDirective } from "vue";
import { readCssDuration } from "../../styles/css-duration";
import { clientRectToLocal, elementPositioningFrame } from "../../utils/element-geometry";
import { observeReducedMotion, prefersReducedMotion } from "../../utils/reduced-motion";

type Box = ReturnType<typeof clientRectToLocal>;
type Item = { cell: HTMLElement; label: HTMLElement | SVGElement; gap: boolean; box: Box; ink: Box; font: string; color: string; opacity: string };

function snapshot(strip: HTMLElement, current: number) {
  const frame = elementPositioningFrame(strip);
  const view = strip.ownerDocument.defaultView;
  if (!frame || !view) return;

  const items = new Map<string, Item>();
  for (const cell of strip.querySelectorAll<HTMLElement>(":scope > :is([data-ui-pagination-page], [data-ui-pagination-gap])")) {
    const gap = cell.dataset.uiPaginationGap;
    const key = cell.dataset.uiPaginationPage ?? gap;
    const label = cell.querySelector<HTMLElement | SVGElement>(".ui-pagination__number, svg");
    const rect = cell.getBoundingClientRect();
    if (key !== undefined && label && rect.width && rect.height) {
      const { font, color, opacity } = view.getComputedStyle(label);
      items.set(key, {
        cell, label, gap: gap !== undefined, box: clientRectToLocal(frame, rect),
        ink: clientRectToLocal(frame, label.getBoundingClientRect()), font, color, opacity,
      });
    }
  }

  const selected = items.get(String(current));
  const thumb = strip.querySelector<HTMLElement>(":scope > .ui-pagination__thumb");
  if (!selected || !thumb) return;
  const highlight = strip.hasAttribute("data-moving-selection")
    ? clientRectToLocal(frame, thumb.getBoundingClientRect()) : selected.box;
  return { items, selected, highlight, thumb };
}

const captures = new WeakMap<HTMLElement, NonNullable<ReturnType<typeof snapshot>>>();
const cleanups = new WeakMap<HTMLElement, () => void>();
const near = (a: number, b: number) => Math.abs(a - b) < 1;
const translate = (x: number) => `translateX(${x}px)`;

function animateHighlight(strip: HTMLElement, from: Box, to: Item, thumb: HTMLElement, options: KeyframeAnimationOptions) {
  const { x, y, width, height } = to.box;
  if (near(from.x, x) && near(from.width, width)) return;
  const style = to.cell.ownerDocument.defaultView!.getComputedStyle(to.cell);
  Object.assign(thumb.style, {
    left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`,
    borderRadius: style.borderRadius, backgroundColor: style.backgroundColor,
  });
  strip.setAttribute("data-moving-selection", "");
  return thumb.animate([
    { transform: `${translate(from.x - x)} scaleX(${from.width / width})` },
    { transform: "none" },
  ], options);
}

export const vPaginationMotion: ObjectDirective<HTMLElement, number> = {
  beforeUpdate(strip, { value, oldValue }) {
    if (oldValue === null || value === oldValue) return;
    captures.delete(strip);
    if (Math.abs(value - oldValue) === 1 && !prefersReducedMotion(strip.ownerDocument)) {
      const before = snapshot(strip, oldValue);
      if (before) captures.set(strip, before);
    }
    cleanups.get(strip)?.();
  },
  updated(strip, { value, oldValue }) {
    if (oldValue === null || value === oldValue) return;
    const before = captures.get(strip);
    captures.delete(strip);
    const view = strip.ownerDocument.defaultView;
    if (!before || !view || typeof strip.animate !== "function" || prefersReducedMotion(strip.ownerDocument)
      || view.matchMedia?.("(forced-colors: active)").matches) return;

    const after = snapshot(strip, value);
    const style = view.getComputedStyle(strip);
    const duration = readCssDuration(style, "--ui-motion-fast");
    if (!after || !(duration > 0)) return;

    const options = { duration, easing: style.getPropertyValue("--ui-ease-out").trim() || "ease-out" };
    const animations: Animation[] = [];
    const departing: HTMLElement[] = [];
    const sameRange = before.items.size === after.items.size && [...before.items].every(([key, previous]) => {
      const current = after.items.get(key);
      return current && near(current.box.x, previous.box.x);
    });

    if (sameRange) {
      const animation = animateHighlight(strip, before.highlight, after.selected, after.thumb, options);
      if (animation) animations.push(animation);
    } else if (near(before.selected.box.x, after.selected.box.x)) {
      // Adjacent page numbers can move together even when an ellipsis replaces several numbers.
      const previousPosition = before.items.get(String(value))?.box.x;
      const nextPosition = after.items.get(String(oldValue))?.box.x;
      if (previousPosition === undefined || nextPosition === undefined) return;
      const shift = previousPosition - after.selected.box.x;
      if (near(shift, 0) || !near(nextPosition + shift, before.selected.box.x)) return;

      for (const [key, current] of after.items) {
        const previous = before.items.get(key);
        if (previous && near(previous.box.x, current.box.x)) continue;
        const offset = previous ? previous.ink.x - current.ink.x : current.gap ? 0 : shift;
        animations.push(current.label.animate([
          { transform: translate(offset), opacity: previous?.opacity ?? 0 },
          { transform: "none", opacity: 1 },
        ], options));
      }

      for (const [key, old] of before.items) {
        if (after.items.has(key)) continue;
        const ghost = strip.ownerDocument.createElement("span");
        ghost.className = "ui-pagination__departing";
        ghost.setAttribute("aria-hidden", "true");
        ghost.append(old.label.cloneNode(true));
        Object.assign(ghost.style, {
          left: `${old.ink.x}px`, top: `${old.ink.y}px`, width: `${old.ink.width}px`, height: `${old.ink.height}px`,
          font: old.font, color: old.color,
        });
        strip.append(ghost);
        departing.push(ghost);
        animations.push(ghost.animate([
          { transform: "none", opacity: old.opacity },
          { transform: translate(old.gap ? 0 : -shift), opacity: 0 },
        ], options));
      }
    }

    if (!animations.length) return;
    const stopObserving = observeReducedMotion(strip.ownerDocument, reduced => { if (reduced) cleanup(); });
    function cleanup() {
      if (cleanups.get(strip) !== cleanup) return;
      cleanups.delete(strip);
      stopObserving?.();
      for (const animation of animations) animation.cancel();
      for (const ghost of departing) ghost.remove();
      strip.removeAttribute("data-moving-selection");
    }
    cleanups.set(strip, cleanup);
    void Promise.allSettled(animations.map(animation => animation.finished)).then(cleanup);
  },
  beforeUnmount(strip) {
    captures.delete(strip);
    cleanups.get(strip)?.();
  },
};
