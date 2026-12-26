/** A menu bar is a menu that is a part of the page, so it is always open. */
export {
  applyPersistentMenuEvent as applyMenubarEvent,
  createPersistentMenuState as createMenubarState,
  tryCreatePersistentMenuState as tryCreateMenubarState,
  type MenuCommand as MenubarCommand,
  type MenuEvent as MenubarEvent,
  type MenuPolicies as MenubarPolicies,
  type MenuState as MenubarState,
  type MenuUpdate as MenubarUpdate,
} from './internal/composites/menu.composite.js'
export {
  createMenuModel as createMenubarModel,
  tryCreateMenuModel as tryCreateMenubarModel,
  type CursorState,
  type MenuModel as MenubarModel,
} from './menu.js'
