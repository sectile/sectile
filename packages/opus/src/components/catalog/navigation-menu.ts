import { NavigationMenuRoot } from "@sectile/vue/navigation-menu";
import { withPolicyProps } from "../policy-props";

export const UINavigationMenu = withPolicyProps(NavigationMenuRoot, { isItemDisabled: "disabled" });
export { NavigationMenuTrigger as UINavigationMenuTrigger } from "@sectile/vue/navigation-menu";
export { default as UINavigationMenuPopover, type UINavigationMenuEntry } from "./UINavigationMenuPopover.vue";
