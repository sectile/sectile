import type { ChartRootSlotProps } from "@sectile/vue/chart";
import type { InjectionKey, ShallowRef } from "vue";

export const chartPointerNavigationKey: InjectionKey<ShallowRef<ChartRootSlotProps["pointerNavigation"]>> = Symbol("chartPointerNavigation");
export const chartHoverSuspendedKey: InjectionKey<ShallowRef<boolean>> = Symbol("chartHoverSuspended");
