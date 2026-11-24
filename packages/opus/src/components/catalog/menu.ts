import { ContextMenuContent, MenuButtonContent, MenuSubContent } from "@sectile/vue/menu";
import { withAnimatedOverlayPart } from "./overlay-motion-part";

export { UIContextMenu, UIMenu, UIMenuButton, UIMenubar } from "./menu-composition";
export const UIMenuButtonContent = withAnimatedOverlayPart(MenuButtonContent);
export const UIContextMenuContent = withAnimatedOverlayPart(ContextMenuContent);
export const UIMenuSubContent = withAnimatedOverlayPart(MenuSubContent);
export {
  ContextMenuTrigger as UIContextMenuTrigger,
  MenuSeparator as UIMenuSeparator,
} from "@sectile/vue/menu";
export { MenuItemLink as UIMenuItemLink } from "./menu-item-link";
export { default as UIMenuButtonTrigger } from "./UIMenuButtonTrigger.vue";
export { default as UIMenuItem } from "./UIMenuItem.vue";
