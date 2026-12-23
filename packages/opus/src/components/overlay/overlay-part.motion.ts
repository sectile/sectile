import { defineComponent, h, mergeProps, shallowRef, watch, withDirectives, type Component, type ObjectDirective } from 'vue'
import { usesAsChild } from '../shared/control.attributes'
import { useOverlayLayoutMotion } from './overlay-layout.motion'
import { roleAttributes } from '../../styles/style-roles'
import type { OverlayPanelParts } from './OverlayPanelSections.vue'
import { useOverlayOwnerStyle } from './overlay-layer.style'

/**
 * How a panel lays out its content: the layout component, which the owning family imports, and the parts of that
 * family it sorts. The motion never imports the layout, so an overlay without a panel does not carry it.
 */
export interface OverlayPanelLayout extends OverlayPanelParts {
  readonly sections: Component
}

/** True from the moment a shown panel closes until it is hidden or opens again. */
function useClosing(panel: () => HTMLElement | undefined) {
  const closing = shallowRef(false)
  watch(panel, (element, _, onCleanup) => {
    const update = () => { closing.value = element?.dataset['state'] === 'closed' && !element.hidden }
    update()
    const Observer = element?.ownerDocument.defaultView?.MutationObserver
    if (!element || !Observer) return
    const observer = new Observer(update)
    observer.observe(element, { attributeFilter: ['data-state', 'hidden'] })
    onCleanup(() => observer.disconnect())
  }, { flush: 'post' })
  return closing
}

export function withAnimatedOverlayPart<Part extends Component>(
  part: Part,
  { frame = true, animateSize = frame, trackAnchor = true, compress = false, panel, wrap }: {
    frame?: boolean; animateSize?: boolean; trackAnchor?: boolean; compress?: boolean; panel?: OverlayPanelLayout
    /** A part that stays mounted around the content, such as a popup menu's list. With `asChild` it adopts the child instead. */
    wrap?: Component
  } = {},
): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const ownerStyle = useOverlayOwnerStyle()
      const positioner = shallowRef<HTMLElement>()
      const display = shallowRef<HTMLElement>()
      const bind: ObjectDirective<HTMLElement> = {
        mounted(element) { positioner.value = element },
        beforeUnmount(element) { if (positioner.value === element) positioner.value = undefined },
      }
      useOverlayLayoutMotion(() => positioner.value, () => frame ? display.value : positioner.value, {
        trackAnchor, animateSize, compress,
      })
      const closing = useClosing(() => positioner.value)
      let shown: Record<string, unknown> | undefined
      return () => {
        // A closing panel keeps the attributes it was shown with: the click that dismisses it can also change them.
        const styled = closing.value && shown ? shown
          : (shown = frame ? mergeProps({ style: ownerStyle.value }, attrs) : { ...attrs })
        if (usesAsChild(attrs)) {
          if (!wrap) return h(part, styled, slots)
          const { asChild: _asChild, 'as-child': _asChildAttribute, ...surface } = styled
          return h(part, surface, { default: (state: unknown) => h(wrap, { asChild: true }, { default: () => slots['default']?.(state) }) })
        }
        const { panelClose, panelDecoration, ...contentSlots } = slots
        const bindings = frame ? { ...styled, 'data-opus-overlay-positioner': '' } : styled
        const body = (state: unknown) => panel ? [h(panel.sections, { headings: panel.headings, decorations: panel.decorations }, {
          default: () => slots['default']?.(state),
          ...(panelClose ? { close: panelClose } : {}),
          ...(panelDecoration ? { decoration: panelDecoration } : {}),
          ...(slots['actions'] ? { footer: () => h('div', { class: 'opus-overlay-panel-sections__actions' }, slots['actions']?.(state)) } : {}),
        })] : slots['default']?.(state)
        return withDirectives(h(part, bindings, frame ? {
          ...contentSlots,
          default: (state: unknown) => h('div', {
            ...roleAttributes('overlay-surface', 'root'), ref: display,
            class: ['opus-overlay-part-frame', panel && 'opus-overlay-part-frame--panel'],
          }, wrap ? [h(wrap, null, { default: () => body(state) })] : body(state)),
        } : slots), [[bind]])
      }
    },
  }) as unknown as Part
}
