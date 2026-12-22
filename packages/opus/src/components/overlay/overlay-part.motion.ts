import { defineComponent, h, inject, mergeProps, shallowRef, withDirectives, type Component, type InjectionKey, type ObjectDirective } from 'vue'
import { usesAsChild } from '../shared/control.attributes'
import { useClosing, useExitContent } from '../shared/exit-content'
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

export function withAnimatedOverlayPart<Part extends Component>(
  part: Part,
  { frame = true, animateSize = frame, trackAnchor = true, compress = false, panel, unmountKey, isOpen, wrap }: {
    frame?: boolean; animateSize?: boolean; trackAnchor?: boolean; compress?: boolean; panel?: OverlayPanelLayout; unmountKey?: InjectionKey<() => boolean>
    isOpen?: (state: unknown, attrs: Record<string, unknown>) => boolean
    /** A part that stays mounted around the content, such as a popup menu's list. With `asChild` it adopts the child instead. */
    wrap?: Component
  } = {},
): Part {
  return defineComponent({
    inheritAttrs: false,
    props: { unmountOnExit: { type: Boolean, default: undefined }, contentOpen: { type: Boolean, default: undefined } },
    setup(props, { attrs, slots }) {
      const ownerStyle = useOverlayOwnerStyle()
      const positioner = shallowRef<HTMLElement>()
      const display = shallowRef<HTMLElement>()
      const inherited = unmountKey && inject(unmountKey, undefined)
      const unmount = () => props.unmountOnExit ?? inherited?.() ?? false
      const renderBody = useExitContent(unmount, () => positioner.value)
      const bodyIsPresent = (state: unknown) => renderBody(props.contentOpen ?? isOpen?.(state, attrs)
        ?? (state as { open?: boolean } | undefined)?.open ?? true)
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
          const child = (state: unknown) => !unmount() || bodyIsPresent(state) ? slots['default']?.(state) : h('div')
          const { asChild: _asChild, 'as-child': _asChildAttribute, ...surface } = styled
          const rendered = wrap
            ? h(part, surface, { default: (state: unknown) => h(wrap, { asChild: true }, { default: () => child(state) }) })
            : h(part, styled, unmount() ? { ...slots, default: child } : slots)
          return unmount() ? withDirectives(rendered, [[bind]]) : rendered
        }
        const { panelClose, ...contentSlots } = slots
        const bindings = frame ? { ...styled, 'data-opus-overlay-positioner': '' } : styled
        const body = (state: unknown) => !bodyIsPresent(state) ? undefined : panel ? [h(panel.sections, { headings: panel.headings, decorations: panel.decorations }, {
          default: () => slots['default']?.(state),
          ...(panelClose ? { close: panelClose } : {}),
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
