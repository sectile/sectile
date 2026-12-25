import { tryCreateMenubar } from '@sectile/dom/menubar'
import { createInlineMenuRoot, inlineMenuProps } from './internal/inline-menu.js'

export {
  MenuItem as MenubarItem,
  MenuSeparator as MenubarSeparator,
  MenuSubContent as MenubarContent,
  type MenuItemProps as MenubarItemProps,
  type MenuItemSlotProps as MenubarItemSlotProps,
  type MenuPartProps as MenubarPartProps,
  type MenuRootProps as MenubarRootProps,
  type MenuRootSlotProps as MenubarRootSlotProps,
  type MenuSubContentProps as MenubarContentProps,
} from './internal/menu-context.js'
export type { TypeaheadRules } from '@sectile/core/typeahead'

export const MenubarRoot = /* @__PURE__ */ createInlineMenuRoot('menubar', inlineMenuProps, tryCreateMenubar)
export type MenubarOpenChangeHandler = NonNullable<InstanceType<typeof MenubarRoot>['$props']['onUpdate:open']>
export type MenubarInvokeHandler = NonNullable<InstanceType<typeof MenubarRoot>['$props']['onInvoke']>
