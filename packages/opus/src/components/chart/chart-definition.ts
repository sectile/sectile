import type { ChartResult } from "@sectile/chart/result";
import type { ChartRootSlotProps } from "@sectile/vue/chart";
import { computed, onScopeDispose, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from "vue";
import { createUIChartComponents } from "./chart";

export function useChartDefinition<Definition, Controller extends { controller: NonNullable<ChartRootSlotProps["controller"]> }>(
  definition: () => Definition,
  create: (definition: Definition) => ChartResult<Controller>,
  replace: (chart: Controller, definition: Definition) => { ok: boolean },
): {
  chart: ShallowRef<Controller | undefined>;
  components: ComputedRef<ReturnType<typeof createUIChartComponents> | undefined>;
  available: Ref<boolean>;
} {
  const chart = shallowRef<Controller>();
  const available = ref(false);
  watch(definition, value => {
    if (chart.value) {
      available.value = replace(chart.value, value).ok;
      return;
    }
    const result = create(value);
    if (result.ok) chart.value = result.value;
    available.value = result.ok;
  }, { immediate: true, deep: true });
  const components = computed(() => chart.value && createUIChartComponents(chart.value.controller));
  onScopeDispose(() => chart.value?.controller.dispose());
  return { chart, components, available };
}
