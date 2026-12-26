/** A navigation menu is a menu that is a part of the page, so it is always open. */
export {
  applyPersistentMenuEvent as applyNavigationMenuEvent,
  createPersistentMenuState as createNavigationMenuState,
  tryCreatePersistentMenuState as tryCreateNavigationMenuState,
  type MenuCommand as NavigationMenuCommand,
  type MenuEvent as NavigationMenuEvent,
  type MenuPolicies as NavigationMenuPolicies,
  type MenuState as NavigationMenuState,
  type MenuUpdate as NavigationMenuUpdate,
} from './internal/composites/menu.composite.js'
export {
  createMenuModel as createNavigationMenuModel,
  tryCreateMenuModel as tryCreateNavigationMenuModel,
  type CursorState,
  type MenuModel as NavigationMenuModel,
} from './menu.js'
export type { TreeNodeInput as NavigationMenuItemDefinition } from './structures/tree.js'
