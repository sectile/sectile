import { BranchIcon, OpenIcon } from '../shared/icons'
import {
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuRoot,
  type NavigationMenuItemSlotProps,
  type NavigationMenuRootProps,
  type NavigationMenuRootSlotProps,
} from '@sectile/vue/navigation-menu'
import { computed, defineComponent, h, type PropType, type VNode } from 'vue'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { UIMenuSubContent } from '../menu/menu.composition'
import { MenuItemLink } from '../menu/menu-item-link'
import type { NavigationMenuEntry } from './navigation-menu.contracts'
import { navigationMessages } from './navigation.messages'
import UIMenuPanels from '../menu/UIMenuPanels.vue'
import NavigationMenuPopover from './UINavigationMenuPopover.vue'

const navigationMenuPolicies = { isItemDisabled: 'disabled' } as const
type MenuRoot = WithPolicyProps<typeof NavigationMenuRoot, typeof navigationMenuPolicies>
const Menu: MenuRoot = withPolicyProps(NavigationMenuRoot, navigationMenuPolicies)
type Root = InstanceType<MenuRoot>
type MenuNodes = NavigationMenuRootProps['items']
type NavigationMenuItems = readonly NavigationMenuEntry[] | MenuNodes
type NavigationMenuPresentation = {
  presentation?: 'menu'
  items: NavigationMenuItems
  open?: never
  'onUpdate:open'?: never
} | {
  presentation: 'popover'
  items: readonly NavigationMenuEntry[]
  open?: boolean
  'onUpdate:open'?: (open: boolean) => void
}
type NavigationMenuComponent = new () => Omit<Root, '$props' | '$emit' | '$slots'> & {
  $props: Omit<Root['$props'], 'items'> & NavigationMenuPresentation & { current?: string; size?: ControlSize }
  $slots: Root['$slots'] & {
    /** Replaces the icon and name of each top-level item. `open` is false for an item without children. */
    label?: (state: { entry: NavigationMenuEntry; open: boolean }) => VNode[]
  }
}

export const UINavigationMenu: NavigationMenuComponent = defineComponent({
  name: 'UINavigationMenu',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<NavigationMenuItems>, required: true },
    current: String,
    size: controlSizeProp,
    presentation: String as PropType<NavigationMenuPresentation['presentation']>,
    unmountOnExit: Boolean,
    disabledItems: Array as PropType<readonly string[]>,
    textValue: Function as PropType<NavigationMenuRootProps['textValue']>,
    typeahead: Object as PropType<NavigationMenuRootProps['typeahead']>,
  },
  setup(props, { attrs, slots }) {
    const messages = useMessages('navigation', navigationMessages)
    const menu = computed(() => {
      const entries: NavigationMenuEntry[] = []
      const nodes: MenuNodes[number][] = []
      // Nested entries become the flat nodes Sectile indexes; structure is read back from its menu tree.
      const byID = new Map<string, NavigationMenuEntry>()
      const disabledItems = new Set(props.disabledItems)

      function collect(entry: NavigationMenuEntry, parentID: string | null) {
        nodes.push({ id: entry.id, parentID })
        byID.set(entry.id, entry)
        if (entry.disabled) disabledItems.add(entry.id)
        for (const child of entry.children ?? []) collect(child, entry.id)
      }

      for (const entry of props.items) {
        if ('parentID' in entry) {
          nodes.push(entry)
        } else {
          entries.push(entry)
          collect(entry, null)
        }
      }
      return { entries, nodes, byID, disabledItems: [...disabledItems] }
    })
    const textValue = (id: string) => menu.value.byID.get(id)?.label ?? id

    function renderEntry(entry: NavigationMenuEntry, topLevel = false, open = false): VNode {
      const label = topLevel ? slots['label'] : undefined
      const children = entry.children
      const branch = Boolean(children?.length)
      const link = !branch && (entry.to != null || entry.href != null)
      const disabled = menu.value.disabledItems.includes(entry.id)
      return h(MenuItemLink, {
        key: `item:${entry.id}`,
        value: entry.id,
        icon: label ? undefined : entry.icon,
        disabled,
        ...(link && entry.href !== undefined ? { href: entry.href } : {}),
        ...(link && entry.to !== undefined ? { to: entry.to } : {}),
        ...(entry.external === undefined ? {} : { external: entry.external }),
        ...(entry.prefetch === undefined ? {} : { prefetch: entry.prefetch }),
        prefetchOn: entry.prefetchOn,
        ...(entry.noPrefetch === undefined ? {} : { noPrefetch: entry.noPrefetch }),
        as: link ? undefined : 'button',
        type: link ? undefined : 'button',
      }, { default: ({ submenu }: NavigationMenuItemSlotProps) => [
        label ? label({ entry, open }) : !topLevel && entry.description ? h('span', [entry.label, h('small', entry.description)]) : entry.label,
        submenu === undefined ? undefined : h(submenu === 'below' ? OpenIcon : BranchIcon, {
          'data-opus-navigation-chevron': submenu === 'below' ? 'down' : 'right',
          'aria-hidden': 'true',
        }),
      ] })
    }

    return () => {
      if (props.presentation === 'popover') {
        return h(NavigationMenuPopover, {
          ...attrs,
          items: menu.value.entries,
          current: props.current,
          size: props.size,
          unmountOnExit: props.unmountOnExit,
          disabledItems: menu.value.disabledItems,
          label: typeof attrs['label'] === 'string' ? attrs['label'] : messages.value.menu,
        }, slots)
      }
      // Both presentations emit invoke with the entry id, as the Vue navigation menu does.
      const bindings = {
        ...attrs,
        ...controlRecipe({ size: props.size }).root,
        unmountOnExit: props.unmountOnExit,
        items: menu.value.nodes,
        disabledItems: menu.value.disabledItems,
        ...(props.current === undefined ? {} : { current: props.current }),
        ...(props.textValue === undefined ? {} : { textValue: props.textValue }),
        ...(props.typeahead === undefined ? {} : { typeahead: props.typeahead }),
      }
      if (slots['default']) return h(Menu, bindings, slots)
      return h(Menu, { as: 'nav', ...bindings, textValue: props.textValue ?? textValue }, {
        default: (state: NavigationMenuRootSlotProps) => {
          const tree = state.model.tree
          const isBranch = (id: string, parent: string | null) => tree.isLeaf(id) === false && tree.parentOf(id) === parent
          const entriesOf = (branch: string) => (tree.childrenOf(branch)?.ids ?? []).flatMap(id => {
            const entry = menu.value.byID.get(id)
            return entry ? [entry] : []
          })
          return [
            h(NavigationMenuList, null, () => menu.value.entries.map(entry =>
              h(NavigationMenuItem, { key: entry.id }, () => renderEntry(entry, true, state.openPath[0] === entry.id)))),
            h(UIMenuPanels, { content: UIMenuSubContent, openPath: state.openPath, isBranch }, {
              default: ({ branch }: { branch: string }) => entriesOf(branch).map(entry => renderEntry(entry)),
            }),
          ]
        },
      })
    }
  },
}) as unknown as NavigationMenuComponent

export { NavigationMenuTrigger as UINavigationMenuTrigger } from '@sectile/vue/navigation-menu'
export type { NavigationMenuEntry } from './navigation-menu.contracts'
