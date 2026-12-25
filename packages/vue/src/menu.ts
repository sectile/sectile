import { tryCreateMenu } from '@sectile/dom/menu'
import { createInlineMenuRoot, inlineMenuProps } from './internal/inline-menu.js'

export { MenuItem, MenuSeparator, MenuSubContent } from './internal/menu-context.js'
export type {
  MenuItemProps, MenuItemSlotProps, MenuPartProps, MenuRootProps, MenuRootSlotProps, MenuSubContentProps, MenuTextValueResolver,
  NavigationMenuRootProps,
} from './internal/menu-context.js'
export type { TypeaheadRules } from '@sectile/core/typeahead'
export {
  ContextMenuClose, ContextMenuContent, ContextMenuHandle, ContextMenuList, ContextMenuOverlay, ContextMenuPortal, ContextMenuRoot, ContextMenuTrigger,
  MenuButtonClose, MenuButtonContent, MenuButtonHandle, MenuButtonList, MenuButtonOverlay, MenuButtonPortal, MenuButtonRoot, MenuButtonTrigger,
} from './overlay/popup-menu.js'
export type {
  ContextMenuRootExpose, ContextMenuRootProps, ContextMenuRootSlotProps, MenuButtonRootExpose, MenuButtonRootProps, MenuButtonRootSlotProps,
} from './overlay/popup-menu.js'
export type {
  MenuButtonInvokeHandler, MenuButtonOpenChangeHandler, MenuButtonOpenChangeRequestHandler,
} from './menu-button.js'
export type {
  ContextMenuInvokeHandler, ContextMenuOpenChangeHandler, ContextMenuOpenChangeRequestHandler,
} from './context-menu.js'
export { MenubarRoot, type MenubarInvokeHandler, type MenubarOpenChangeHandler } from './menubar.js'
export { NavigationMenuRoot, type NavigationMenuInvokeHandler, type NavigationMenuOpenChangeHandler } from './navigation-menu.js'

export const MenuRoot = /* @__PURE__ */ createInlineMenuRoot('menu', inlineMenuProps, tryCreateMenu)
export type MenuOpenChangeHandler = NonNullable<InstanceType<typeof MenuRoot>['$props']['onUpdate:open']>
export type MenuInvokeHandler = NonNullable<InstanceType<typeof MenuRoot>['$props']['onInvoke']>
