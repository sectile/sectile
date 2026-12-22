import { ContextMenuContent, ContextMenuList, ContextMenuRoot, ContextMenuTrigger, MenuButtonContent, MenuButtonList, MenuButtonRoot, MenuRoot, MenuSeparator, MenuSubContent, MenubarRoot, type MenuRootProps, type MenuRootSlotProps } from '@sectile/vue/menu'
import type { ContextMenuRootExpose } from '@sectile/vue/context-menu'
import type { MenuButtonRootExpose } from '@sectile/vue/menu-button'
import { HostPortal } from '@sectile/vue/host-provider'
import { computed, defineComponent, h, mergeProps, shallowRef, type Component, type ComponentPublicInstance, type PropType, type VNodeChild } from 'vue'
import { hasCustomControlContent } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import type { LinkDestination } from '../shared/link-component'
import { useMessages } from '../shared/opus.messages'
import { policyBindings, type DirectPolicyProps } from '../shared/policy-props'
import { menuMessages } from './menu.messages'
import UIMenuButtonTrigger from './UIMenuButtonTrigger.vue'
import UIMenuItem from './UIMenuItem.vue'
import UIMenuPanels from './UIMenuPanels.vue'
import { actionElement, provideCollectionActions, type CollectionActions } from '../collection/collection-actions'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'

export const UIMenuButtonContent = withAnimatedOverlayPart(MenuButtonContent, { wrap: MenuButtonList })
export const UIContextMenuContent = withAnimatedOverlayPart(ContextMenuContent, { wrap: ContextMenuList })
export const UIMenuSubContent = withAnimatedOverlayPart(MenuSubContent, {
  isOpen(state, attrs) {
    const menu = state as MenuRootSlotProps
    return menu.open && menu.openPath.includes(String(attrs['for']))
  },
})

type Command = MenuRootProps['items'][number] & {
  readonly label?: string
  readonly shortcut?: string
  readonly icon?: Component
  readonly tone?: 'danger'
  readonly to?: LinkDestination
  readonly href?: string
  readonly separatorBefore?: boolean
}
type MenuRootComponent = typeof MenuRoot | typeof MenuButtonRoot | typeof ContextMenuRoot | typeof MenubarRoot
const menuPolicyProps = { isItemDisabled: 'disabled' } as const
type ComposedMenu<Root extends MenuRootComponent> = new () => Omit<InstanceType<Root>, '$props' | '$slots'> & {
  $props: Omit<InstanceType<Root>['$props'], 'items' | 'policies'>
    & DirectPolicyProps<MenuRootProps['policies'], typeof menuPolicyProps> & {
    items: readonly Command[]
    triggerLabel?: string
    actions?: CollectionActions
    // The context menu comes first: its root has every member of the menu button's.
  } & (Root extends typeof ContextMenuRoot ? { portal?: boolean }
    : Root extends typeof MenuButtonRoot ? { triggerIcon?: Component; size?: ControlSize; portal?: boolean }
    : Root extends typeof MenubarRoot ? { size?: ControlSize } : object)
  $slots: InstanceType<Root>['$slots'] & { trigger?: (state: MenuRootSlotProps) => VNodeChild }
}

function withCommands<Root extends MenuRootComponent>(root: Root, parts: {
  trigger?: Component
  content?: Component
  menubar?: boolean
}): ComposedMenu<Root> {
  return defineComponent({
    inheritAttrs: false,
    props: {
      items: { type: Array as PropType<readonly Command[]>, required: true },
      triggerLabel: String,
      triggerIcon: [Object, Function] as PropType<Component>,
      size: controlSizeProp,
      actions: Object as PropType<CollectionActions>,
      /** Off keeps a popup menu inside its trigger's container. */
      portal: { type: Boolean, default: true },
    },
    setup(props, { attrs: rawAttrs, expose, slots }) {
      const messages = useMessages('menu', menuMessages)
      const bindingsFor = policyBindings(rawAttrs, menuPolicyProps)
      const actions = provideCollectionActions(() => props.actions, Boolean(parts.trigger))
      const invoke = (value: string) => actions.invoke(value)
      const popup = parts.trigger ? shallowRef<MenuButtonRootExpose & Partial<ContextMenuRootExpose> | null>(null) : undefined
      if (popup) {
        const requestClose: MenuButtonRootExpose['requestClose'] = (reason) => { popup.value?.requestClose(reason) }
        expose(root === ContextMenuRoot ? {
          requestClose, openAt: (opening) => popup.value?.openAt?.(opening) ?? false,
        } satisfies ContextMenuRootExpose : { requestClose })
      }

      // Structure comes from the root's menu tree; this map only finds each item's presentation data.
      const itemsByID = computed(() => new Map<string, Command>(props.items.map(item => [item.id, item])))

      return () => {
        // The root's invoke event reaches the author unchanged; the item actions run alongside it.
        const attrs = mergeProps(bindingsFor(), {
          onInvoke: invoke, items: props.items, ...(popup === undefined ? {} : { ref: popup }),
        })
        if (hasCustomControlContent(attrs, slots)) return h(root as Component, attrs, slots)

        const byID = itemsByID.value
        const display = (id: string) => byID.get(id)?.label ?? id

        function renderRows(tree: MenuRootSlotProps['model']['tree'], parent: string | null) {
          const ids = parent === null ? tree.roots.ids : tree.childrenOf(parent)?.ids ?? []
          return ids.flatMap(id => {
            const item = byID.get(id)
            if (!item) return []
            const nodes = [h(UIMenuItem, {
              key: `item:${item.id}`, value: item.id, icon: item.icon, tone: item.tone, to: item.to, href: item.href,
              ...(parts.menubar && parent === null && props.size && controlRecipe({ size: props.size }).root),
              ...(parts.menubar && !item.to && !item.href ? { as: 'button' } : {}),
            }, () => [display(item.id), item.shortcut && h('kbd', item.shortcut)])]
            if (item.separatorBefore) nodes.unshift(h(MenuSeparator, { key: `separator:${item.id}` }))
            return nodes
          })
        }

        function renderMenu(state: MenuRootSlotProps) {
          const tree = state.model.tree
          const isBranch = (id: string, parent: string | null) => tree.isLeaf(id) === false && tree.parentOf(id) === parent
          return [
            ...renderRows(tree, null),
            h(UIMenuPanels, { content: UIMenuSubContent, openPath: state.openPath, isBranch }, {
              default: ({ branch }: { branch: string }) => renderRows(tree, branch),
            }),
          ]
        }

        const textValue = attrs['textValue'] ?? attrs['text-value'] ?? display
        const { 'text-value': _textValue, ...bindings } = attrs
        return h(root as Component, { ...bindings, textValue }, {
          default: (state: MenuRootSlotProps) => parts.trigger && parts.content ? [
            h(parts.trigger, {
              asChild: Boolean(slots['trigger']),
              ref: (instance: Element | ComponentPublicInstance | null) => actions.setTrigger(
                actionElement(instance), parts.trigger === UIMenuButtonTrigger && !slots['trigger'],
              ),
              ...(parts.trigger === UIMenuButtonTrigger && !slots['trigger'] ? { loading: actions.pending.value } : {}),
              ...(parts.trigger === UIMenuButtonTrigger ? { size: props.size } : {}),
              ...(props.triggerIcon ? { icon: props.triggerIcon } : {}),
            }, () => slots['trigger']?.(state) ?? props.triggerLabel ?? String(attrs['label'] ?? messages.value.menu)),
            // A popup menu leaves its trigger's container, like a popover: a trigger in a clipped cell or scroller keeps its full menu.
            h(HostPortal, props.portal ? null : { disabled: true }, () => h(parts.content!, null, () => renderMenu(state))),
          ] : renderMenu(state),
        })
      }
    },
  }) as unknown as ComposedMenu<Root>
}

export const UIMenu = withCommands(MenuRoot, {})
export const UIMenuButton: ComposedMenu<typeof MenuButtonRoot> = withCommands(MenuButtonRoot, {
  trigger: UIMenuButtonTrigger, content: UIMenuButtonContent,
})
export const UIContextMenu: ComposedMenu<typeof ContextMenuRoot> = withCommands(ContextMenuRoot, {
  trigger: ContextMenuTrigger, content: UIContextMenuContent,
})
export const UIMenubar = withCommands(MenubarRoot, { menubar: true })
