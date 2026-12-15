<script setup lang="ts">
import { DEFAULT_CHART_PLOT_INSETS } from '@sectile/chart/layout'
import { ChartPanControl, ChartResetView, ChartViewControls, ChartZoomControl } from '@sectile/vue/chart'
import { computed } from 'vue'
import { DownIcon, NextIcon, PreviousIcon, ResetIcon, UpIcon, ZoomInIcon, ZoomOutIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { chartMessages, type ChartMessages } from './chart.messages'

const chartToolbarRecipe = defineRecipe({
  slots: { axes: { class: 'opus-chart-view-toolbar__axes' } },
  variants: { orientation: attributeVariants('axes', ['data-orientation'], ['x', 'y']) },
})

type ViewAction = 'backward' | 'forward' | 'zoomIn' | 'zoomOut' | 'reset'

const {
  axes,
  label,
  labels = {},
} = defineProps<{
  axes: readonly { id: string | number; label: string; orientation?: 'x' | 'y' }[]
  label?: string
  labels?: Partial<Record<ViewAction, string>>
}>()

const messages = useMessages('chart', chartMessages)
const actionMessages = {
  backward: 'panBackward', forward: 'panForward', zoomIn: 'zoomIn', zoomOut: 'zoomOut', reset: 'resetView',
} as const satisfies Record<ViewAction, keyof ChartMessages>
const panControls = {
  x: [
    { direction: 'backward', icon: PreviousIcon },
    { direction: 'forward', icon: NextIcon },
  ],
  y: [
    { direction: 'forward', icon: UpIcon },
    { direction: 'backward', icon: DownIcon },
  ],
} as const

const groups = computed(() => [
  { orientation: 'x' as const, axes: axes.filter(axis => axis.orientation !== 'y') },
  { orientation: 'y' as const, axes: axes.filter(axis => axis.orientation === 'y') },
].filter(group => group.axes.length))

const { top, right, bottom, left } = DEFAULT_CHART_PLOT_INSETS
const insets = { '--opus-chart-view-insets': `${top}px ${right}px ${bottom}px ${left}px` }

// A provided action label keeps naming the button after its axis label.
function actionLabel(axis: string, action: ViewAction) {
  const label = labels[action]
  return label === undefined ? messages.value[actionMessages[action]](axis) : `${axis} ${label}`
}
</script>

<template>
  <div v-if="groups.length" class="opus-chart-view-toolbar" role="group" :aria-label="label ?? messages.viewControls" :style="insets">
    <div v-for="group in groups" :key="group.orientation" v-bind="chartToolbarRecipe({ orientation: group.orientation }).axes">
      <!-- The chart controls disable and ignore an axis that pointer navigation owns. -->
      <ChartViewControls v-for="axis in group.axes" :key="axis.id" :axis="axis.id" :aria-label="axis.label">
        <ChartPanControl
          v-for="{ direction, icon } in panControls[group.orientation]"
          :key="direction"
          :direction="direction"
          :label="actionLabel(axis.label, direction)"
          :title="actionLabel(axis.label, direction)"
        >
          <component :is="icon" aria-hidden="true" />
        </ChartPanControl>
        <ChartZoomControl direction="in" :label="actionLabel(axis.label, 'zoomIn')" :title="actionLabel(axis.label, 'zoomIn')">
          <ZoomInIcon aria-hidden="true" />
        </ChartZoomControl>
        <ChartZoomControl direction="out" :label="actionLabel(axis.label, 'zoomOut')" :title="actionLabel(axis.label, 'zoomOut')">
          <ZoomOutIcon aria-hidden="true" />
        </ChartZoomControl>
        <ChartResetView :label="actionLabel(axis.label, 'reset')" :title="actionLabel(axis.label, 'reset')">
          <ResetIcon aria-hidden="true" />
        </ChartResetView>
      </ChartViewControls>
    </div>
  </div>
</template>
