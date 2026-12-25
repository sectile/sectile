import { computed, defineComponent, h, mergeProps, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { tryCreateNavigationMenu } from '@sectile/dom/navigation-menu'
import { createInlineMenuRoot, navigationMenuProps } from './internal/inline-menu.js'
import { MenuItem, MenuSubContent, type MenuItemProps, type MenuItemSlotProps } from './internal/menu-context.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export const NavigationMenuRoot = /* @__PURE__ */ createInlineMenuRoot('navigation-menu', navigationMenuProps, tryCreateNavigationMenu)
export type NavigationMenuOpenChangeHandler = NonNullable<InstanceType<typeof NavigationMenuRoot>['$props']['onUpdate:open']>
export type NavigationMenuInvokeHandler = NonNullable<InstanceType<typeof NavigationMenuRoot>['$props']['onInvoke']>
// The items of a navigation menu lead somewhere, so they offer no checked state.
export type NavigationMenuItemProps = Omit<MenuItemProps, 'checked' | 'radio'>
export type NavigationMenuItemSlotProps = Omit<MenuItemSlotProps, 'checked'>
type ItemInstance = InstanceType<typeof MenuItem>
type ItemPublicProps = Omit<ItemInstance['$props'], 'checked' | 'radio'>
type NavigationItem = new (props: ItemPublicProps) => Omit<ItemInstance, '$props' | '$slots' | 'checked' | 'radio'> & {
  readonly $props: ItemPublicProps
  readonly $slots: { readonly default?: (props: NavigationMenuItemSlotProps) => VNodeChild }
}
export const NavigationMenuLink: NavigationItem = MenuItem as unknown as NavigationItem
export const NavigationMenuTrigger: NavigationItem = MenuItem as unknown as NavigationItem
export { MenuSubContent as NavigationMenuContent }
export type {
  NavigationMenuRootProps,
  MenuRootSlotProps as NavigationMenuRootSlotProps,
  MenuSubContentProps as NavigationMenuContentProps,
} from './internal/menu-context.js'
export type { TypeaheadRules } from '@sectile/core/typeahead'

export interface NavigationMenuIndicatorProps extends ConditionalPresenceProps {
  readonly open?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
  asChild: { type: Boolean, default: false },
}

export const NavigationMenuList = defineComponent({
  name: 'SectileNavigationMenuList', inheritAttrs: false,
  props: { ...partProps, as: { ...partProps.as, default: 'ul' } },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) { return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'navigation-menu', 'data-part': 'list' }), { default: slots['default'] }) },
})

export const NavigationMenuItem = defineComponent({
  name: 'SectileNavigationMenuItem', inheritAttrs: false,
  props: { ...partProps, as: { ...partProps.as, default: 'li' } },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) { return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'navigation-menu', 'data-part': 'item-container' }), { default: slots['default'] }) },
})

export const NavigationMenuViewport = defineComponent({
  name: 'SectileNavigationMenuViewport', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) { return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'navigation-menu', 'data-part': 'viewport' }), { default: slots['default'] }) },
})

export const NavigationMenuIndicator = defineComponent({
  name: 'SectileNavigationMenuIndicator', inheritAttrs: false,
  props: { open: { type: Boolean, default: false }, ...conditionalPresenceProps, ...partProps },
  slots: Object as SlotsType<{ default: (props: { open: boolean }) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const state = computed(() => props.open)
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(state, forcePresent)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef: presence.register,
      hidden: presence.hidden.value,
      'aria-hidden': 'true',
      'data-scope': 'navigation-menu',
      'data-part': 'indicator',
      'data-state': state.value ? 'visible' : 'hidden',
    }), { default: () => slots['default']?.({ open: state.value }) })
  },
})
