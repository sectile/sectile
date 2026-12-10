<script lang="ts">
import { AlertDialogDescription, AlertDialogTitle } from "@sectile/vue/alert-dialog";
import { DialogDescription, DialogTitle } from "@sectile/vue/dialog";
import { DrawerDescription, DrawerHandle, DrawerTitle } from "@sectile/vue/drawer";
import { PopoverArrow, PopoverDescription, PopoverTitle } from "@sectile/vue/popover";
import { Comment, Fragment, Text, createVNode, defineComponent, h, isVNode, shallowRef, type VNode } from "vue";
import { scopedPartImplementation } from "../../component-registration";
import UIScrollArea from "../scroll/UIScrollArea.vue";

export const OverlayPanelToolbar = defineComponent({
  setup(_, { slots }) { return () => slots.default?.(); },
});

const headings = new Set<unknown>([
  AlertDialogTitle, AlertDialogDescription, DialogTitle, DialogDescription, DrawerTitle, DrawerDescription,
  PopoverTitle, PopoverDescription, OverlayPanelToolbar,
]);

export default defineComponent({
  setup(_, { slots }) {
    const scroll = shallowRef<InstanceType<typeof UIScrollArea> | null>(null);
    return () => {
      const heading: VNode[] = [];
      const body: VNode[] = [];
      const decorations: VNode[] = [];
      function collect(node: VNode, content: VNode[]) {
        if (node.type === Comment || node.type === Text && !String(node.children ?? "").trim()) return;
        if (node.type === Fragment && Array.isArray(node.children)) {
          const remaining: VNode[] = [];
          const fixed = heading.length + decorations.length;
          for (const child of node.children) if (isVNode(child)) collect(child, remaining);
          if (remaining.length) {
            content.push(heading.length + decorations.length === fixed ? node : createVNode(Fragment, { key: node.key ?? undefined }, remaining));
          }
          return;
        }
        const part = typeof node.type === "object" && node.type !== null ? scopedPartImplementation(node.type) : node.type;
        if (part === PopoverArrow || part === DrawerHandle) decorations.push(node);
        else if (headings.has(part)) heading.push(node);
        else content.push(node);
      }
      for (const node of slots.default?.() ?? []) collect(node, body);

      const state = scroll.value?.state;
      const scrollable = state && Object.values(state.atEdge).some(edge => !edge);
      return h("div", { class: "ui-overlay-panel-sections" }, [
        ...decorations,
        h("div", { class: ["ui-overlay-panel-sections__header", slots.close && "ui-overlay-panel-sections__header--with-close"] },
          slots.close ? [h("div", { class: "ui-overlay-panel-sections__heading" }, heading), slots.close()] : heading),
        h(UIScrollArea, { ref: scroll, class: "ui-overlay-panel-sections__scroll", fade: true, tabindex: scrollable ? 0 : -1 }, {
          default: () => h("div", { class: "ui-overlay-panel-sections__body" }, body),
        }),
        h("div", { class: "ui-overlay-panel-sections__footer" }, slots.footer?.()),
      ]);
    };
  },
});
</script>

<style>
.ui-overlay-panel-sections,
.ui-overlay-panel-sections__scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
}

.ui-overlay-panel-sections > .ui-overlay-panel-sections__scroll > .ui-scroll-area__frame {
  max-block-size: none;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.ui-overlay-panel-sections__scroll > .ui-scroll-area__frame > .ui-scroll-area__scrollport > .ui-scroll-area__viewport {
  overflow-x: auto;
  overscroll-behavior: contain;
}

.ui-overlay-panel-sections__header,
.ui-overlay-panel-sections__heading,
.ui-overlay-panel-sections__body {
  display: flow-root;
  overflow-wrap: anywhere;
}

.ui-overlay-panel-sections__header--with-close {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--ui-space-sm);
}

.ui-overlay-panel-sections__heading > :first-child {
  min-block-size: var(--ui-control-height-small);
  align-content: center;
}

.ui-overlay-panel-sections__header,
.ui-overlay-panel-sections__footer {
  flex: none;
}

:is(.ui-overlay-panel-sections__header, .ui-overlay-panel-sections__footer):empty { display: none; }

:is(.ui-overlay-panel-sections__header, .ui-overlay-panel-sections__heading, .ui-overlay-panel-sections__body) > :first-child { margin-block-start: 0; }
:is(.ui-overlay-panel-sections__header, .ui-overlay-panel-sections__heading, .ui-overlay-panel-sections__body) > :last-child { margin-block-end: 0; }
</style>
