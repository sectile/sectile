import type { TooltipGroup } from "@sectile/vue/tooltip";
import { defineComponent, inject, provide, type InjectionKey, type PropType, type Ref } from "vue";

interface DashboardSidebarState {
  collapsible: Readonly<Ref<boolean>>;
  collapsed: Readonly<Ref<boolean>>;
  tooltipGroup: TooltipGroup;
  setCollapsed(collapsed: boolean): void;
}

const dashboardSidebarKey: InjectionKey<DashboardSidebarState> = Symbol("dashboardSidebar");

export const DashboardSidebarScope = defineComponent({
  props: { state: { type: Object as PropType<DashboardSidebarState>, required: true } },
  setup(props, { slots }) {
    provide(dashboardSidebarKey, props.state);
    return () => slots.default?.();
  },
});

export function useDashboardSidebar() {
  return inject(dashboardSidebarKey, undefined);
}
