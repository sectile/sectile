import { NavigationMenuRoot } from "@sectile/vue/navigation-menu";
import { withPolicyProps, type WithPolicyProps } from "../policy-props";

const navigationMenuPolicyProps = { isItemDisabled: "disabled" } as const;
export const UINavigationMenu: WithPolicyProps<typeof NavigationMenuRoot, typeof navigationMenuPolicyProps> =
  withPolicyProps(NavigationMenuRoot, navigationMenuPolicyProps);
export { NavigationMenuTrigger as UINavigationMenuTrigger } from "@sectile/vue/navigation-menu";
export { default as UINavigationMenuPopover, type UINavigationMenuEntry } from "./UINavigationMenuPopover.vue";
