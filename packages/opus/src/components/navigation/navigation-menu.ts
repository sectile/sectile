import { ChevronDown, ChevronRight } from '@lucide/vue'
import {
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuRoot,
  type NavigationMenuRootProps,
  type NavigationMenuRootSlotProps,
} from '@sectile/vue/navigation-menu'
import { computed, defineComponent, h, provide, type PropType, type VNode } from 'vue'
import { forwardComponentEvents, valueEvent, type ReplaceEventListeners, type ValueEventContext } from '../../component.events'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { UIMenuSubContent } from '../menu/menu.composition'
import { menuUnmountOnExit } from '../menu/menu.composition'
import { MenuItemLink } from '../menu/menu-item-link'
import type { NavigationMenuEntry } from './navigation-menu.contracts'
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
  $props: ReplaceEventListeners<Root['$props'], 'items' | 'onInvoke', {
    'invoke': [context: ValueEventContext<string>]
  }> & NavigationMenuPresentation & { current?: string; unmountOnExit?: boolean }
  $slots: Root['$slots'] & { label?: (state: { entry: NavigationMenuEntry; open: boolean }) => VNode[] }
}

export const UINavigationMenu: NavigationMenuComponent = defineComponent({
  name: 'UINavigationMenu',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<NavigationMenuItems>, required: true },
    current: String,
    presentation: String as PropType<NavigationMenuPresentation['presentation']>,
    unmountOnExit: Boolean,
    disabledItems: Array as PropType<readonly string[]>,
    textValue: Function as PropType<NavigationMenuRootProps['textValue']>,
  },
  setup(props, { attrs, slots }) {
    provide(menuUnmountOnExit, () => props.unmountOnExit)
    const forward = forwardComponentEvents({ onInvoke: ['onInvoke', valueEvent<string>] })
    const menu = computed(() => {
      const entries: NavigationMenuEntry[] = []
      const nodes: MenuNodes[number][] = []
      const labels = new Map<string, string>()
      const children = new Map<string, readonly NavigationMenuEntry[]>()
      const parents = new Map<string, string | null>()
      const disabledItems = new Set(props.disabledItems)

      function collect(entry: NavigationMenuEntry, parentID: string | null) {
        nodes.push({ id: entry.id, parentID })
        labels.set(entry.id, entry.label)
        parents.set(entry.id, parentID)
        if (entry.disabled) disabledItems.add(entry.id)
        if (entry.children?.length) children.set(entry.id, entry.children)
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
      return { entries, nodes, labels, children, parents, disabledItems: [...disabledItems] }
    })
    const currentBranches = computed(() => {
      const path = new Set<string>()
      let parent = props.current === undefined ? undefined : menu.value.parents.get(props.current)
      while (parent != null && !path.has(parent)) {
        path.add(parent)
        parent = menu.value.parents.get(parent)
      }
      return path
    })
    const textValue = (id: string) => menu.value.labels.get(id) ?? id
    const isBranch = (id: string, parent: string | null) =>
      menu.value.parents.get(id) === parent && menu.value.children.has(id)

    function renderEntry(entry: NavigationMenuEntry, topLevel = false): VNode {
      const children = entry.children
      const branch = Boolean(children?.length)
      const link = !branch && (entry.to != null || entry.href != null)
      const disabled = menu.value.disabledItems.includes(entry.id)
      return h(MenuItemLink, {
        key: `item:${entry.id}`,
        value: entry.id,
        icon: entry.icon,
        disabled,
        ...(link && entry.href !== undefined ? { href: entry.href } : {}),
        ...(link && entry.to !== undefined ? { to: entry.to } : {}),
        ...(entry.external === undefined ? {} : { external: entry.external }),
        ...(entry.prefetch === undefined ? {} : { prefetch: entry.prefetch }),
        prefetchOn: entry.prefetchOn,
        ...(entry.noPrefetch === undefined ? {} : { noPrefetch: entry.noPrefetch }),
        as: link ? undefined : 'button',
        type: link ? undefined : 'button',
        'aria-current': link && props.current === entry.id ? 'page' : undefined,
        'data-ui-selected': !disabled && currentBranches.value.has(entry.id) ? 'true' : undefined,
      }, () => [
        !topLevel && entry.description ? h('span', [entry.label, h('small', entry.description)]) : entry.label,
        branch ? h(topLevel ? ChevronDown : ChevronRight, {
          'data-ui-navigation-chevron': topLevel ? 'down' : 'right',
          'aria-hidden': 'true',
        }) : undefined,
      ])
    }

    return () => {
      if (props.presentation === 'popover') {
        return h(NavigationMenuPopover, {
          ...forward(attrs),
          items: menu.value.entries,
          current: props.current,
          unmountOnExit: props.unmountOnExit,
          disabledItems: menu.value.disabledItems,
          label: typeof attrs['label'] === 'string' ? attrs['label'] : '탐색 메뉴',
        }, slots)
      }
      const bindings = {
        ...forward(attrs),
        items: menu.value.nodes,
        disabledItems: menu.value.disabledItems,
        ...(props.textValue === undefined ? {} : { textValue: props.textValue }),
      }
      if (slots['default']) return h(Menu, bindings, slots)
      return h(Menu, { as: 'nav', ...bindings, textValue: props.textValue ?? textValue }, {
        default: (state: NavigationMenuRootSlotProps) => [
          h(NavigationMenuList, null, () => menu.value.entries.map(entry =>
            h(NavigationMenuItem, { key: entry.id }, () => renderEntry(entry, true)))),
          h(UIMenuPanels, { content: UIMenuSubContent, openPath: state.openPath, isBranch }, {
            default: ({ branch }: { branch: string }) => menu.value.children.get(branch)?.map(entry => renderEntry(entry)),
          }),
        ],
      })
    }
  },
}) as unknown as NavigationMenuComponent

export { NavigationMenuTrigger as UINavigationMenuTrigger } from '@sectile/vue/navigation-menu'
export type { NavigationMenuEntry } from './navigation-menu.contracts'
