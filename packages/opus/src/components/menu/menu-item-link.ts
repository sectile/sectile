import { MenuItem, type MenuItemProps, type MenuItemSlotProps } from '@sectile/vue/menu'
import { defineComponent, h, mergeProps, type Component, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { linkProps, useLinkRenderer } from '../shared/link-component'
import UIItemIcon from '../shared/UIItemIcon.vue'

export const MenuItemLink = defineComponent({
  name: 'UIMenuItemLink',
  inheritAttrs: false,
  props: {
    ...linkProps,
    value: { type: String, required: true },
    disabled: Boolean,
    checked: { type: [Boolean, String] as PropType<MenuItemProps['checked']>, default: undefined },
    radio: Boolean,
    as: [String, Object, Function] as PropType<string | Component | undefined>,
    asChild: Boolean,
    icon: [Object, Function] as PropType<Component | undefined>,
  },
  slots: Object as SlotsType<{ default: (state: MenuItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const renderLink = useLinkRenderer()
    return () => {
      const { value, disabled, checked, radio, as, asChild, href, to } = props
      const part = { disabled, checked, radio, as, asChild, href }
      const renderItem = (attributes: Record<string, unknown>) => h(MenuItem, { ...attributes, value }, props.icon && !asChild ? {
        default: (state: MenuItemSlotProps) => [
          h(UIItemIcon, { icon: props.icon!, class: 'opus-menu-item__leading' }), slots.default?.(state),
        ],
      } : slots)
      if (asChild || (as && as !== 'a') || (to == null && href == null)) {
        return renderItem(mergeProps(attrs, part))
      }

      return renderLink(props, attrs, link => renderItem(mergeProps({
        // The menu owner activates links on Enter and Space through their click.
        // This guard runs before the link component's own navigation handler.
        onClickCapture(event: MouseEvent) {
          if ((event.currentTarget as HTMLAnchorElement).getAttribute('aria-disabled') === 'true') {
            event.preventDefault()
            event.stopImmediatePropagation()
          }
        },
      }, attrs, {
        ...part,
        as: 'a',
        ...link,
        href: disabled ? undefined : link['href'],
      })), disabled)
    }
  },
})
