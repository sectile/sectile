<script setup lang="ts">
import { createChartComponents, useChart, useChartContext } from '@sectile/opus'
import { computed, defineComponent, h, resolveComponent } from 'vue'

const channels = [
  { id: 'search', label: '검색', value: 52 },
  { id: 'direct', label: '직접 방문', value: 30 },
  { id: 'referral', label: '외부 링크', value: 18 },
]
const channelOptions = channels.map(({ id, label }) => ({ value: id, label }))
const legend = channels.map(({ label, value }) => ({ label, value: `${value}%` }))
const dom = {
  accessibilityLabel: '방문 경로별 비중',
  getAccessibleDatumLabel(id: string | number) {
    return channels.find(channel => channel.id === id)?.label ?? String(id)
  },
}
const entry = { id: 'entry', kind: 'donut', data: channels, valueField: 'value', labelField: 'label', innerRadius: 0.64, outerRadius: 0.88 } as const
const { controller, dispatch, snapshot } = useChart<string>({
  defaultSelection: { type: 'points', ids: ['search'] },
  definition: {
    coordinate: { kind: 'radial' },
    layers: [entry],
  },
})
const Chart = createChartComponents(controller)
const selectedChannel = computed({
  get() {
    const selection = snapshot.value.state.selection
    return selection.type === 'points' ? selection.ids[0] ?? null : null
  },
  set(id: string | null) {
    dispatch({ type: 'set-selection', selection: { type: 'points', ids: id === null ? [] : [id] } })
  },
})

const ChannelShare = defineComponent({
  setup() {
    const { snapshot } = useChartContext<string>()
    return () => {
      const selection = snapshot.value?.state.selection
      const channel = selection?.type === 'points' ? channels.find(item => item.id === selection.ids[0]) : undefined
      return h('div', { 'aria-live': 'polite' }, channel
        ? [h(resolveComponent('UIChartCenter'), { label: channel.label, value: `${channel.value}%` })]
        : [])
    }
  },
})

</script>

<template>
  <div class="channel-chart">
    <Chart.Provider>
      <UIRadioGroup v-model="selectedChannel" variant="segmented" :options="channelOptions" label="방문 경로" />
      <Chart.Root :dom="dom">
        <UIChartRadial>
          <UIChartPie
            :id="entry.id"
            :data="entry.data"
            :value-field="entry.valueField"
            :label-field="entry.labelField"
            :inner-radius="entry.innerRadius"
            :outer-radius="entry.outerRadius"
          />
        </UIChartRadial>
        <UIChartLegend :items="legend" />
        <UIChartPlot>
          <UIChartRenderer />
          <ChannelShare />
        </UIChartPlot>
      </Chart.Root>
    </Chart.Provider>
  </div>
</template>

<style scoped>
.channel-chart {
  display: grid;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}
</style>
