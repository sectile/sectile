import { defineComponent, h, onBeforeUnmount, shallowRef, watchPostEffect, type Component, type PropType } from "vue";
import UIItemIcon from "../UIItemIcon.vue";

type Segment = { value: string; label: string; icon?: Component };

export function renderSegmentLabel({ label, icon }: Segment) {
  return h("span", { class: "ui-segmented-label" }, [
    icon && h(UIItemIcon, { icon }),
    h("span", label),
  ]);
}

export const UISelectionThumb = defineComponent({
  props: {
    items: { type: Array as PropType<readonly Segment[]>, required: true },
    value: String,
  },
  setup(props) {
    const layer = shallowRef<HTMLElement>();
    const layout = shallowRef<{
      clip: string;
      labels: { item: Segment; left: number; top: number; width: number; height: number }[];
    }>();
    let observer: ResizeObserver | undefined;
    let observed = new Set<HTMLElement>();

    function measure() {
      const element = layer.value;
      const root = element?.parentElement;
      if (!element || !root) return;
      const { items, value } = props;

      const segments = [...root.querySelectorAll<HTMLElement>(":scope > [data-ui-segment]")];
      const labels = segments.map(segment => segment.querySelector<HTMLElement>(":scope > .ui-segmented-label"));
      if (typeof ResizeObserver !== "undefined") {
        observer ??= new ResizeObserver(measure);
        const next = new Set([root, ...segments, ...labels.filter(label => label !== null)]);
        for (const target of observed) if (!next.has(target)) observer.unobserve(target);
        for (const target of next) if (!observed.has(target)) observer.observe(target);
        observed = next;
      }

      const bounds = element.getBoundingClientRect();
      const selected = segments.find(segment => segment.dataset.uiSegment === value);
      if (!selected || !bounds.width || !bounds.height) {
        layout.value = undefined;
        return;
      }

      // Convert viewport measurements to local coordinates, also inside scaled overlays.
      const style = getComputedStyle(element);
      const width = parseFloat(style.width);
      const height = parseFloat(style.height);
      const scaleX = width / bounds.width;
      const scaleY = height / bounds.height;
      function position(target: HTMLElement) {
        const rect = target.getBoundingClientRect();
        return {
          left: (rect.left - bounds.left) * scaleX,
          top: (rect.top - bounds.top) * scaleY,
          width: rect.width * scaleX,
          height: rect.height * scaleY,
        };
      }

      const active = position(selected);
      const byValue = new Map(items.map(item => [item.value, item]));
      const insets = [active.top, width - active.left - active.width, height - active.top - active.height, active.left];
      layout.value = {
        clip: `inset(${insets.map(inset => `${Math.max(0, inset)}px`).join(" ")} round var(--ui-inset-radius))`,
        labels: segments.flatMap((segment, index) => {
          const item = byValue.get(segment.dataset.uiSegment ?? "");
          const label = labels[index];
          return item && label ? [{ item, ...position(label) }] : [];
        }),
      };
    }

    watchPostEffect(measure);
    onBeforeUnmount(() => observer?.disconnect());

    return () => h("span", {
      ref: layer,
      class: "ui-selection-thumb",
      "aria-hidden": "true",
      inert: true,
      "data-active": layout.value ? "" : undefined,
      style: { clipPath: layout.value?.clip },
    }, layout.value?.labels.map(({ item, left, top, width, height }) => h("span", {
      key: item.value,
      class: "ui-selection-thumb__label",
      style: { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` },
    }, [renderSegmentLabel(item)])));
  },
});
