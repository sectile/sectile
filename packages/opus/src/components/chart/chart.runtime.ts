import { ChartCartesian, ChartLine, ChartNavigation, ChartRenderer, ChartRoot, ChartXAxis, ChartYAxis, createChartComponents, type ChartAxisProps, type ChartNavigationProps, type ChartRootProps, type ChartRootPublicProps, type ChartRootSlotProps } from '@sectile/vue/chart'
import { computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide, shallowRef, unref, watch, type Component, type InjectionKey, type PropType, type ShallowRef, type VNodeChild } from 'vue'
import { defineRecipe } from '../shared/recipe-variants'
import { useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { UIChartBar } from './chart-bar'
import { chartOverlayDefaults, createUIChartRenderer, type ChartGrid, type ChartTickFormatter } from './chart-renderer'
import { defaultTemporalFormatting } from '../temporal/temporal-display'
import { chartHoverSuspendedKey, chartPointerNavigationKey } from './chart.navigation'
import UIChartLegend from './UIChartLegend.vue'
import UIChartPlot from './UIChartPlot.vue'
import UIChartSelectionPreview from './UIChartSelectionPreview.vue'
import UIChartTooltip from './UIChartTooltip.vue'
import type { ChartTooltipDatum, ChartTooltipGroup } from './chart-tooltip'
import { observeColorScheme } from '../../styles/color-scheme.runtime'
import { useThemeScope } from '../../styles/theme.runtime'
import { chartMarkNamesKey, chartSeriesIDsKey, chartStylePresentation, chartStylesKey, type ChartStyles } from './chart.style'
import type { ChartID } from './chart-data'
import { chartEmphasisKey, type ChartEmphasisBand, type ChartEmphasisGroup, type ChartEmphasisState } from './chart-emphasis'

const chartRecipe = defineRecipe({
  slots: { root: {} },
  variants: {
    renderer: { themed: { root: { 'data-opus-chart-themed': '' } } },
    tooltip: { shared: { root: { 'data-opus-chart-shared-tooltip': '' } } },
  },
})

type ChartDOM = ChartRootProps['dom']
type ChartInstance = InstanceType<typeof ChartRoot>
// Resolved navigation props carry absent options as undefined.
type ChartNavigationState = { readonly [Key in keyof ChartNavigationProps]?: ChartNavigationProps[Key] | undefined }
const chartNavigationKey: InjectionKey<ShallowRef<ChartNavigationState | undefined>> = Symbol('chartNavigation')
type ChartSeries = {
  readonly data: readonly unknown[]
  readonly label?: string
  readonly type?: 'line' | 'bar'
  readonly x: Omit<ChartAxisProps, 'id'> & { readonly field: string }
  readonly y: Omit<ChartAxisProps, 'id'> & { readonly field: string }
}
export interface ChartAppearanceProps {
  readonly styles?: ChartStyles | undefined
  readonly series?: ChartSeries | undefined
  readonly animate?: {
    readonly enter?: boolean | { readonly delay?: number }
    readonly update?: boolean
    readonly leave?: boolean
    readonly threshold?: number
  } | undefined
  readonly grid?: ChartGrid | undefined
  readonly formatTick?: ChartTickFormatter | undefined
  /** Shows a tooltip for the mark under the pointer, or with `shared` for every mark at its axis value. Off by default. */
  readonly tooltip?: boolean | 'shared' | undefined
  readonly tooltipGroup?: ChartTooltipGroup | undefined
}

function renderSeries(series: ChartSeries) {
  const layer = { id: 'series', data: series.data, xAxis: 'x', yAxis: 'y', ...(series.label === undefined ? {} : { label: series.label }) }
  return [
    series.label && h(UIChartLegend, { items: [{ label: series.label, series: layer.id, mark: series.type ?? 'line' }] }),
    h(ChartCartesian, null, () => [
      h(ChartXAxis, { scale: series.type === 'bar' ? 'categorical' : 'linear', ...series.x, id: 'x' }),
      h(ChartYAxis, { scale: 'linear', ...series.y, id: 'y' }),
      series.type === 'bar' ? h(UIChartBar, layer) : h(ChartLine, layer),
    ]),
    h(UIChartPlot, null, () => h(ChartRenderer)),
  ]
}

// The chart root's command and error events reach the author unchanged.
type ChartProps<ID extends string | number> = ChartRootPublicProps<ID> & ChartAppearanceProps

interface UIChartComponent {
  new <ID extends string | number = string | number>(props: ChartProps<ID>): {
    $props: ChartProps<ID>
    $slots: {
      default?: (scope: ChartRootSlotProps<ID>) => VNodeChild
      tooltip?: (datum: ChartTooltipDatum<ID>) => VNodeChild
    }
    readonly controller: ShallowRef<ChartRootSlotProps<ID>['controller']>
    getCanvas(): HTMLCanvasElement | null
    getDeclarationDiagnostics: ChartInstance['getDeclarationDiagnostics']
    refresh: ChartInstance['refresh']
  }
}

function themedRoot(
  rootComponent: typeof ChartRoot,
  boundController?: Parameters<typeof createChartComponents>[0],
) {
  return defineComponent({
    name: 'UIChart',
    inheritAttrs: false,
    props: {
      dom: Object as PropType<ChartDOM>,
      styles: Object as PropType<ChartStyles>,
      series: Object as PropType<ChartSeries>,
      animate: Object as PropType<ChartAppearanceProps['animate']>,
      grid: { type: String as PropType<ChartGrid>, default: 'auto' },
      formatTick: Function as PropType<ChartTickFormatter>,
      tooltip: { type: [Boolean, String] as PropType<ChartAppearanceProps['tooltip']>, default: false },
      tooltipGroup: Function as PropType<ChartTooltipGroup>,
    },
    setup(props, { attrs, slots, expose }) {
      const root = shallowRef<(ChartInstance & { $el: HTMLElement }) | null>(null)
      const navigation = shallowRef<ChartNavigationState>()
      provide(chartNavigationKey, navigation)
      const pointerNavigation = shallowRef<ChartRootSlotProps['pointerNavigation']>(null)
      provide(chartPointerNavigationKey, pointerNavigation)
      const hoverSuspended = shallowRef(false)
      provide(chartHoverSuspendedKey, hoverSuspended)
      const tooltipDescription = shallowRef<string>()
      const describeCursor = (elementID: string | undefined) => { tooltipDescription.value = elementID }
      const styles = computed(() => chartStylePresentation(props.styles))
      provide(chartStylesKey, styles)
      const emphasis: ChartEmphasisState = {
        inspected: shallowRef<ChartID | null | undefined>(),
        group: shallowRef<ChartEmphasisGroup | undefined>(),
        band: shallowRef<ChartEmphasisBand | undefined>(),
        series: shallowRef<ChartID | undefined>(),
        focus: shallowRef<ChartID | undefined>(),
      }
      provide(chartEmphasisKey, emphasis)
      const seriesIDs = inject(chartSeriesIDsKey, undefined)
      const createNames = inject(chartMarkNamesKey, undefined)
      function getCanvas() {
        const element = root.value?.$el
        if (!element) return null
        for (const canvas of element.querySelectorAll<HTMLCanvasElement>('canvas[data-scope="chart"][data-part="renderer"]')) {
          if (canvas.closest('[data-scope="chart"][data-part="root"]') === element) return canvas
        }
        return null
      }
      const theme = useThemeScope()
      const colorScheme = observeColorScheme()
      const useTheme = props.dom?.renderer === undefined && props.dom?.renderStyle === undefined
      const overlay = { ...chartOverlayDefaults, ...props.dom?.overlay }
      const animateUpdates = () => props.animate?.update === true
      const animateLeave = () => props.animate?.leave === true
      function animationThreshold() {
        const threshold = props.animate?.threshold ?? 0
        return (props.animate?.enter || animateLeave()) && Number.isFinite(threshold)
          ? Math.max(0, Math.min(threshold, 1)) : 0
      }
      function enterDelay() {
        const enter = props.animate?.enter
        if (!enter) return
        const delay = enter === true ? 0 : enter.delay ?? 0
        return Number.isFinite(delay) ? Math.max(0, Math.min(delay, 2_147_483_647)) : 0
      }
      const temporal = useTemporalFormatter()
      const renderer = useTheme
        ? createUIChartRenderer(
          getCanvas,
          () => boundController ?? unref(root.value?.controller),
          animateUpdates,
          () => props.grid,
          () => props.formatTick,
          { enterDelay, leave: animateLeave, threshold: animationThreshold },
          overlay,
          () => styles.value,
          () => seriesIDs?.value,
          () => pointerNavigation.value !== null,
          () => hoverSuspended.value,
          {
            inspected: () => emphasis.inspected.value,
            group: () => emphasis.group.value,
            band: () => emphasis.band.value,
            series: () => emphasis.series.value,
            onFocusChange: series => { emphasis.focus.value = series },
          },
          () => temporal.value ?? defaultTemporalFormatting,
          createNames?.(),
        )
        : undefined
      watch([emphasis.inspected, emphasis.group, emphasis.band, emphasis.series], () => renderer?.refreshEmphasis(), { flush: 'sync' })

      function resumeHover(event: PointerEvent) {
        if (!hoverSuspended.value || pointerNavigation.value || event.buttons || event.pointerType === 'touch'
          || event.target !== getCanvas()) return
        hoverSuspended.value = false
        // Sectile has queued the hit-test for this move on the canvas.
        root.value?.refresh()
      }

      function suspendWheelHover(event: WheelEvent) {
        // The canvas listener consumes the wheel only when navigation changed the view.
        if (!event.defaultPrevented || event.target !== getCanvas() || hoverSuspended.value) return
        hoverSuspended.value = true
        renderer?.refreshAppearance()
      }

      expose({
        get controller() { return root.value?.controller ?? null },
        getCanvas() {
          renderer?.paintPending()
          return getCanvas()
        },
        getDeclarationDiagnostics: () => root.value?.getDeclarationDiagnostics?.(),
        refresh: () => root.value?.refresh?.(),
      })
      onMounted(() => {
        if (renderer?.getDiagnostics().liveResources === 0) root.value?.refresh?.()
      })
      // Getters only: with a shallow ref among its sources Vue calls the watcher for equal values too, and each call
      // paints the chart before its new data arrives.
      watch(
        [animateUpdates, enterDelay, animateLeave, animationThreshold,
          () => props.grid, () => props.formatTick, () => props.tooltip, () => theme?.style.value, () => theme?.scheme.value, () => colorScheme.value,
          () => temporal.value?.locale, () => temporal.value?.timeZone],
        () => renderer?.refreshAppearance(),
        { flush: 'post' },
      )
      watch(styles, () => renderer?.refreshAppearance(), { deep: true, flush: 'post' })
      onBeforeUnmount(() => renderer?.disconnect())

      return () => {
        // The themed renderer moves its marks by `animate`, with the durations of the theme.
        const { motion, ...dom } = props.dom ?? {}
        const shared = props.tooltip === 'shared'
        const selectionNavigation = navigation.value?.drag === 'select' ? navigation.value : undefined
        // Keep one slot shape: a changed shape remounts the canvas, and the connected chart keeps sizing the old one.
        const chartSlots = {
          ...slots,
          default: (scope: ChartRootSlotProps) => [
            slots['default'] ? slots['default'](scope) : props.series && renderSeries(props.series),
            selectionNavigation && h(UIChartSelectionPreview, { scope }),
            props.tooltip && h(UIChartTooltip, {
              scope,
              ...(props.dom?.getAccessibleDatumLabel === undefined ? {} : { getLabel: props.dom.getAccessibleDatumLabel }),
              ...(props.formatTick === undefined ? {} : { formatTick: props.formatTick }),
              shared,
              describe: describeCursor,
              ...(props.tooltipGroup === undefined ? {} : { groupValue: props.tooltipGroup }),
            }, { default: slots['tooltip'] }),
          ],
        }
        return h(rootComponent as unknown as Component, mergeProps(attrs, {
          style: styles.value.style,
          ref: root,
          'data-opus-chart-hover-suspended': hoverSuspended.value || undefined,
          onPointermove: resumeHover,
          onWheel: suspendWheelHover,
          dom: {
            ...dom,
            ...(renderer || motion === undefined ? {} : { motion }),
            ...(tooltipDescription.value === undefined ? {} : { cursorDescription: tooltipDescription.value }),
            ...(renderer && {
              renderer,
              overlay,
              onCommand: (command: Parameters<typeof renderer.handleCommand>[0]) => {
                renderer.handleCommand(command)
                props.dom?.onCommand?.(command)
              },
            }),
            onPointerNavigationChange: (next: ChartRootSlotProps['pointerNavigation']) => {
              const wasActive = pointerNavigation.value !== null
              pointerNavigation.value = next
              if (next !== null) hoverSuspended.value = true
              if (wasActive !== (next !== null)) renderer?.refreshAppearance()
              props.dom?.onPointerNavigationChange?.(next)
            },
          },
          ...chartRecipe({ ...(renderer ? { renderer: 'themed' } : {}), ...(shared ? { tooltip: 'shared' } : {}) }).root,
        }), chartSlots)
      }
    },
  }) as unknown as UIChartComponent
}

export const UIChart = themedRoot(ChartRoot)

export const UIChartNavigation = defineComponent({
  name: 'UIChartNavigation',
  inheritAttrs: false,
  props: ChartNavigation['props'],
  setup(props, { attrs, slots }) {
    const navigation = inject(chartNavigationKey, undefined)
    if (navigation) {
      navigation.value = props
      onBeforeUnmount(() => {
        if (navigation.value === props) navigation.value = undefined
      })
    }
    return () => {
      const { axes, ...options } = props
      return h(ChartNavigation, { ...attrs, ...options, ...(axes === undefined ? {} : { axes }) }, slots)
    }
  },
}) as typeof ChartNavigation

const themedSuites = new WeakMap<object, object>()

type UIChartComponents<ID extends string | number> = Readonly<
  Pick<ReturnType<typeof createChartComponents<ID>>, 'Provider'> & {
    Root: UIChartComponent
  }
>

export function createUIChartComponents<ID extends string | number>(
  controller: Parameters<typeof createChartComponents<ID>>[0],
): UIChartComponents<ID> {
  const suite = createChartComponents(controller)
  const cached = themedSuites.get(suite) as UIChartComponents<ID> | undefined
  if (cached) return cached
  // The Vue chart suite rejects a Root rendered under another controller's Provider.
  const themed: UIChartComponents<ID> = Object.freeze({
    Provider: suite.Provider,
    Root: themedRoot(suite.Root as typeof ChartRoot, controller),
  })
  themedSuites.set(suite, themed)
  return themed
}
