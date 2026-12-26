import { defineComponent, h, inject, shallowRef, watch, withDirectives, type Component, type ObjectDirective } from 'vue'
import { usesAsChild } from '../shared/control.attributes'
import { useOverlayLayoutMotion } from './overlay-layout.motion'
import { roleAttributes } from '../../styles/style-roles'
import type { OverlayPanelParts } from './OverlayPanelSections.vue'
import { overlaySheet } from './overlay-sheet'
import type { OverlaySheetParts } from './overlay-sheet-parts'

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
  { frame = true, animateSize = frame, trackAnchor = true, compress = false, panel, wrap, sheet, useBindings }: {
    frame?: boolean; animateSize?: boolean; trackAnchor?: boolean; compress?: boolean; panel?: OverlayPanelLayout
    /** What the root of the overlay states for the content, below the attributes of the application. */
    useBindings?: () => () => Record<string, unknown> | undefined
    /** A part that stays mounted around the content, such as a popup menu's list. With `asChild` it adopts the child instead. */
    wrap?: Component
    /** What the part adds while its root is a sheet. */
    sheet?: OverlaySheetParts
  } = {},
): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const root = sheet && inject(overlaySheet, undefined)
      const given = useBindings?.()
      const barred = () => sheet?.bar !== undefined && root?.presented === true
      const positioner = shallowRef<HTMLElement>()
      const display = shallowRef<HTMLElement>()
      const bind: ObjectDirective<HTMLElement> = {
        mounted(element) { positioner.value = element },
        beforeUnmount(element) { if (positioner.value === element) positioner.value = undefined },
      }
      useOverlayLayoutMotion(() => positioner.value, () => frame ? display.value : positioner.value, {
        // Under a bar the surface itself is painted, so moving only the content in it would leave a gap.
        // A sheet has no anchor to follow, and following its own swipe would trail the finger.
        trackAnchor: () => trackAnchor && root?.presented !== true,
        animateSize, compress, enabled: () => !barred(),
      })
      const closing = useClosing(() => positioner.value)
      let shown: Record<string, unknown> | undefined
      // The backdrop is a sibling of the surface: both move with the portal, and the surface keeps its element.
      return () => sheet && root?.capable ? [h(sheet.overlay), surface()] : surface()

      function surface() {
        // A closing panel keeps the attributes it was shown with: the click that dismisses it can also change them.
        const styled = closing.value && shown ? shown : (shown = { ...given?.(), ...attrs })
        if (usesAsChild(attrs)) {
          if (!wrap) return h(part, styled, slots)
          const { asChild: _asChild, 'as-child': _asChildAttribute, ...bindings } = styled
          return h(part, bindings, { default: (state: unknown) => h(wrap, { asChild: true }, { default: () => slots['default']?.(state) }) })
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
          default: (state: unknown) => [...(barred() ? [sheet!.bar!()] : []), h('div', {
            key: 'frame', ...roleAttributes('overlay-surface', 'root'), ref: display,
            class: ['opus-overlay-part-frame', panel && 'opus-overlay-part-frame--panel'],
          }, wrap ? [h(wrap, null, { default: () => body(state) })] : body(state))],
        } : slots), [[bind]])
      }
    },
  }) as unknown as Part
}
