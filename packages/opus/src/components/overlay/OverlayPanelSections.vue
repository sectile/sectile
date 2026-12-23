<script lang="ts">
import { Comment, Fragment, Text, createVNode, defineComponent, h, isVNode, shallowRef, type PropType, type VNode } from 'vue'
import UIScrollArea from '../scroll/UIScrollArea.vue'

/**
 * The parts of one overlay family that the panel sorts out of its slot: `headings` (its titles and descriptions)
 * lead the panel and `decorations` (an arrow, a handle) sit outside its scroll area. A family names its own parts, so
 * a panel imports only the family it lays out and a consumer of one overlay never pays for another's parts. The
 * `decoration` slot adds a decoration unless the content places the same part itself.
 */
export interface OverlayPanelParts {
  readonly headings: readonly unknown[]
  readonly decorations: readonly unknown[]
}

export const OverlayPanelToolbar = /* @__PURE__ */ defineComponent({
  setup(_, { slots }) { return () => slots['default']?.() },
})

export default /* @__PURE__ */ defineComponent({
  props: {
    headings: { type: Array as PropType<readonly unknown[]>, default: () => [] },
    decorations: { type: Array as PropType<readonly unknown[]>, default: () => [] },
  },
  setup(props, { slots }) {
    const scroll = shallowRef<InstanceType<typeof UIScrollArea> | null>(null)
    return () => {
      const heading: VNode[] = []
      const body: VNode[] = []
      const decorations: VNode[] = []
      function collect(node: VNode, content: VNode[]) {
        if (node.type === Comment || node.type === Text && !String(node.children ?? '').trim()) return
        if (node.type === Fragment && Array.isArray(node.children)) {
          const remaining: VNode[] = []
          const fixed = heading.length + decorations.length
          for (const child of node.children) if (isVNode(child)) collect(child, remaining)
          if (remaining.length) {
            content.push(heading.length + decorations.length === fixed ? node : createVNode(Fragment, node.key == null ? {} : { key: node.key }, remaining))
          }
          return
        }
        const part = node.type
        if (props.decorations.includes(part)) decorations.push(node)
        else if (part === OverlayPanelToolbar || props.headings.includes(part)) heading.push(node)
        else content.push(node)
      }
      for (const node of slots['default']?.() ?? []) collect(node, body)

      const state = scroll.value?.state
      const scrollable = state && Object.values(state.atEdge).some(edge => !edge)
      return h('div', { class: 'opus-overlay-panel-sections' }, [
        ...(slots['decoration']?.() ?? []).filter(added => !decorations.some(placed => placed.type === added.type)), ...decorations,
        h('div', { class: ['opus-overlay-panel-sections__header', slots['close'] && 'opus-overlay-panel-sections__header--with-close'] },
          slots['close'] ? [h('div', { class: 'opus-overlay-panel-sections__heading' }, heading), slots['close']()] : heading),
        h(UIScrollArea, { ref: scroll, class: 'opus-overlay-panel-sections__scroll', fade: true, tabindex: scrollable ? 0 : -1 }, {
          default: () => h('div', { class: 'opus-overlay-panel-sections__body' }, body),
        }),
        h('div', { class: 'opus-overlay-panel-sections__footer' }, slots['footer']?.()),
      ])
    }
  },
})
</script>

<style>
.opus-overlay-panel-sections,
.opus-overlay-panel-sections__scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
}

.opus-overlay-panel-sections > .opus-overlay-panel-sections__scroll > .opus-scroll-area__frame {
  max-block-size: none;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.opus-overlay-panel-sections__scroll > .opus-scroll-area__frame > .opus-scroll-area__scrollport > .opus-scroll-area__viewport {
  overflow-x: auto;
  overscroll-behavior: contain;
}

.opus-overlay-panel-sections__header,
.opus-overlay-panel-sections__heading,
.opus-overlay-panel-sections__body {
  display: flow-root;
  overflow-wrap: anywhere;
}

.opus-overlay-panel-sections__header--with-close {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--opus-space-sm);
}

.opus-overlay-panel-sections__heading > :first-child {
  min-block-size: var(--opus-control-height-sm);
  align-content: center;
}

.opus-overlay-panel-sections__header,
.opus-overlay-panel-sections__footer {
  flex: none;
}

:is(.opus-overlay-panel-sections__header, .opus-overlay-panel-sections__footer):empty { display: none; }

:is(.opus-overlay-panel-sections__header, .opus-overlay-panel-sections__heading, .opus-overlay-panel-sections__body) > :first-child { margin-block-start: 0; }
:is(.opus-overlay-panel-sections__header, .opus-overlay-panel-sections__heading, .opus-overlay-panel-sections__body) > :last-child { margin-block-end: 0; }
</style>
