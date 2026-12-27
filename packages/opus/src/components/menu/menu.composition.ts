import { ContextMenuClose, ContextMenuContent, ContextMenuHandle, ContextMenuList, ContextMenuOverlay, ContextMenuRoot, ContextMenuTrigger, MenuButtonClose, MenuButtonContent, MenuButtonHandle, MenuButtonList, MenuButtonOverlay, MenuButtonRoot, MenuRoot, MenuSeparator, MenuSubContent, MenubarRoot, type MenuItemProps, type MenuRootProps, type MenuRootSlotProps } from '@sectile/vue/menu'
import type { ContextMenuRootExpose } from '@sectile/vue/context-menu'
import type { MenuButtonRootExpose } from '@sectile/vue/menu-button'
import { HostPortal } from '@sectile/vue/host-provider'
import { computed, defineComponent, h, mergeProps, provide, shallowRef, type Component, type ComponentPublicInstance, type PropType, type VNodeChild } from 'vue'
import { controlFlag, hasCustomControlContent, innerAttrs, outerAttrs } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import type { LinkDestination } from '../shared/link-component'
import { useMessages } from '../shared/opus.messages'
import UIKbd from '../kbd/UIKbd.vue'
import { policyBindings, type DirectPolicyProps } from '../shared/policy-props'
import { menuSizeKey, useMenuSize } from './menu.context'
import { menuMessages } from './menu.messages'
import UIMenuButtonTrigger from './UIMenuButtonTrigger.vue'
import UIMenuItem from './UIMenuItem.vue'
import UIMenuPanels from './UIMenuPanels.vue'
import { anchorElement, provideCollectionActions, type CollectionActions } from '../collection/collection-actions'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { provideOverlaySheet } from '../overlay/overlay-sheet'
import { overlaySheetParts } from '../overlay/overlay-sheet-parts'

const sizeBindings = (size: ControlSize | undefined) => ({ ...controlRecipe({ size }).root })
function useSizeBindings() {
  const size = useMenuSize()
  return () => sizeBindings(size())
}
export const UIMenuButtonContent = withAnimatedOverlayPart(MenuButtonContent, {
  wrap: MenuButtonList, sheet: overlaySheetParts(MenuButtonOverlay, MenuButtonHandle, MenuButtonClose), useBindings: useSizeBindings,
})
export const UIContextMenuContent = withAnimatedOverlayPart(ContextMenuContent, {
  wrap: ContextMenuList, sheet: overlaySheetParts(ContextMenuOverlay, ContextMenuHandle, ContextMenuClose), useBindings: useSizeBindings,
})
export const UIMenuSubContent = withAnimatedOverlayPart(MenuSubContent)

type Command = MenuRootProps['items'][number] & {
  readonly label?: string
  /** The keys that run the command, written as for `useShortcuts` (`Mod+K`) and shown by the names of the platform. */
  readonly shortcut?: string
  readonly icon?: Component
  readonly tone?: 'danger'
  readonly to?: LinkDestination
  readonly href?: string
  readonly separatorBefore?: boolean
  /**
   * Makes the command checkable and is its state; change it on `invoke`. `indeterminate` says that it is on for a part of
   * what the command acts on.
   */
  readonly checked?: MenuItemProps['checked']
  /** The checkable command is one of a set in which one is checked. Separate the set with `separatorBefore`. */
  readonly radio?: boolean
}
type PopupMenuOptions = {
  portal?: boolean
  /** Presents the menu as a sheet at the bottom of a narrow screen. The app provider sets that width. */
  sheet?: boolean
}
type MenuRootComponent = typeof MenuRoot | typeof MenuButtonRoot | typeof ContextMenuRoot | typeof MenubarRoot
const menuPolicyProps = { isItemDisabled: 'disabled' } as const
type ComposedMenu<Root extends MenuRootComponent> = new () => Omit<InstanceType<Root>, '$props' | '$slots'> & {
  $props: Omit<InstanceType<Root>['$props'], 'items' | 'policies' | 'sheet'>
    & DirectPolicyProps<MenuRootProps['policies'], typeof menuPolicyProps> & {
    items: readonly Command[]
    triggerLabel?: string
    /** The size of the menu and its trigger. */
    size?: ControlSize
    actions?: CollectionActions
    // The context menu comes first: its root has every member of the menu button's.
  } & (Root extends typeof ContextMenuRoot ? PopupMenuOptions
    : Root extends typeof MenuButtonRoot ? { triggerIcon?: Component } & PopupMenuOptions
    : object)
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
      sheet: { type: Boolean, default: undefined },
    },
    setup(props, { attrs: rawAttrs, expose, slots }) {
      const messages = useMessages('menu', menuMessages)
      const bindingsFor = policyBindings(rawAttrs, menuPolicyProps)
      const actions = provideCollectionActions(() => props.actions, Boolean(parts.trigger))
      const invoke = (value: string) => actions.invoke(value)
      const popup = parts.trigger ? shallowRef<MenuButtonRootExpose & Partial<ContextMenuRootExpose> | null>(null) : undefined
      const sheet = popup ? provideOverlaySheet({
        wanted: () => props.sheet,
        open: () => controlFlag(rawAttrs['open']),
        defaultOpen: controlFlag(rawAttrs['defaultOpen'] ?? rawAttrs['default-open']),
      }) : undefined
      if (popup) {
        provide(menuSizeKey, () => props.size)
        const requestClose: MenuButtonRootExpose['requestClose'] = (reason) => { popup.value?.requestClose(reason) }
        expose(root === ContextMenuRoot ? {
          requestClose, openAt: (opening) => popup.value?.openAt?.(opening) ?? false,
        } satisfies ContextMenuRootExpose : { requestClose })
      }

      // Structure comes from the root's menu tree; this map only finds each item's presentation data.
      const itemsByID = computed(() => new Map<string, Command>(props.items.map(item => [item.id, item])))
      const display = (id: string) => itemsByID.value.get(id)?.label ?? id

      return () => {
        // The size belongs to the element that draws the rows: the root of a menu in the page, or the content of a popup.
        // The root's invoke event reaches the author unchanged; the item actions run alongside it.
        const attrs = mergeProps(bindingsFor(), popup ? {} : sizeBindings(props.size), {
          onInvoke: invoke, items: props.items, ...(popup === undefined ? {} : { ref: popup }),
        }, sheet?.bindings() ?? {})
        if (hasCustomControlContent(attrs, slots)) {
          return h(root as Component, attrs, sheet ? { ...slots, default: sheet.slot(slots['default']) } : slots)
        }

        const byID = itemsByID.value

        function renderRows(tree: MenuRootSlotProps['model']['tree'], parent: string | null) {
          const ids = parent === null ? tree.roots.ids : tree.childrenOf(parent)?.ids ?? []
          return ids.flatMap(id => {
            const item = byID.get(id)
            if (!item) return []
            const nodes = [h(UIMenuItem, {
              key: `item:${item.id}`, value: item.id, icon: item.icon, tone: item.tone, to: item.to, href: item.href,
              checked: item.checked, radio: item.radio === true,
              ...(parts.menubar && !item.to && !item.href ? { as: 'button' } : {}),
            }, () => [display(item.id), item.shortcut && h(UIKbd, { shortcut: item.shortcut })])]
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
        const { 'text-value': _textValue, ...bindings } = popup ? innerAttrs(attrs) : attrs
        // The trigger is all that a popup menu draws in the page.
        const outer = popup && outerAttrs(attrs)
        const render = (state: MenuRootSlotProps) => parts.trigger && parts.content ? [
            h(parts.trigger, {
              ...outer,
              asChild: Boolean(slots['trigger']),
              ref: (instance: Element | ComponentPublicInstance | null) => actions.setTrigger(
                anchorElement(instance), parts.trigger === UIMenuButtonTrigger && !slots['trigger'],
              ),
              ...(parts.trigger === UIMenuButtonTrigger && !slots['trigger'] ? { loading: actions.pending.value } : {}),
              ...(props.triggerIcon ? { icon: props.triggerIcon } : {}),
            }, () => slots['trigger']?.(state) ?? props.triggerLabel ?? String(attrs['label'] ?? messages.value.menu)),
            // A popup menu leaves its trigger's container, like a popover: a trigger in a clipped cell or scroller keeps its full menu.
            h(HostPortal, props.portal ? null : { disabled: true }, () => h(parts.content!, null, () => renderMenu(state))),
          ] : renderMenu(state)
        return h(root as Component, { ...bindings, textValue }, { default: sheet?.slot(render) ?? render })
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
