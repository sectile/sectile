import type { ContextMenuRoot } from './overlay/popup-menu.js'

export {
  ContextMenuClose, ContextMenuContent, ContextMenuHandle, ContextMenuList, ContextMenuOverlay, ContextMenuPortal, ContextMenuRoot, ContextMenuTrigger,
} from './overlay/popup-menu.js'
export type {
  ContextMenuOpenChangeRequestHandler, ContextMenuRootExpose, ContextMenuRootProps, ContextMenuRootSlotProps, LayerCloseReason, PopupOpenChangeRequestDetails,
} from './overlay/popup-menu.js'
export {
  MenuItem as ContextMenuItem,
  MenuSubContent as ContextMenuSubContent,
  MenuSeparator as ContextMenuSeparator,
  type MenuItemProps as ContextMenuItemProps,
  type MenuItemSlotProps as ContextMenuItemSlotProps,
  type MenuPartProps as ContextMenuPartProps,
  type MenuSubContentProps as ContextMenuSubContentProps,
} from './internal/menu-context.js'
export type { TypeaheadRules } from '@sectile/core/typeahead'
export type { ContextMenuOpenOptions } from '@sectile/dom/context-menu'
export type ContextMenuOpenChangeHandler = NonNullable<InstanceType<typeof ContextMenuRoot>['$props']['onUpdate:open']>
export type ContextMenuInvokeHandler = NonNullable<InstanceType<typeof ContextMenuRoot>['$props']['onInvoke']>
