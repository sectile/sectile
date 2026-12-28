import type { ChartError, ChartResult } from '@sectile/chart/result'
import type { ChartRootSlotProps } from '@sectile/vue/chart'
import { onScopeDispose, shallowRef, useAttrs, watch, type ShallowRef } from 'vue'

/**
 * Keeps the controller of a chart that is described by one definition. A definition the chart refuses goes to the
 * `error` listener of the component, or to Vue where there is none, and the last one it accepted stays.
 */
export function useChartDefinition<Definition, Controller extends { controller: NonNullable<ChartRootSlotProps['controller']> }>(
  definition: () => Definition,
  create: (definition: Definition) => ChartResult<Controller>,
  replace: (chart: Controller, definition: Definition) => ChartResult<unknown>,
): ShallowRef<Controller | undefined> {
  const attrs = useAttrs()
  const chart = shallowRef<Controller>()
  function report(refused: ChartError) {
    const error = new TypeError(`${refused.code}: ${refused.message}`, { cause: refused })
    const { onError } = attrs
    if (typeof onError === 'function') onError(error)
    else if (Array.isArray(onError)) for (const listener of onError) listener(error)
    else throw error
  }
  watch(definition, value => {
    const result = chart.value ? replace(chart.value, value) : create(value)
    if (!result.ok) report(result.error)
    else if (!chart.value) chart.value = result.value as Controller
  }, { immediate: true, deep: true })
  onScopeDispose(() => chart.value?.controller.dispose())
  return chart
}
