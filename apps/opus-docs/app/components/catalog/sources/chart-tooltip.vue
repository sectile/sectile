<script lang="ts">
export const tooltipModes = ["default", "custom", "hidden"] as const;
export type TooltipMode = typeof tooltipModes[number];
</script>

<script setup lang="ts">
const { mode = "default" } = defineProps<{ mode?: TooltipMode }>();
const requests = [
  { id: "web", team: "웹", count: 18 },
  { id: "platform", team: "플랫폼", count: 28 },
  { id: "design", team: "디자인", count: 12 },
];
</script>

<template>
  <UIChart :tooltip="mode !== 'hidden'" :dom="{ accessibilityLabel: '팀별 요청 수' }">
    <template #default>
      <UIChartCartesian>
        <UIChartXAxis id="team" scale="categorical" field="team" />
        <UIChartYAxis id="count" scale="linear" field="count" unit="건" :domain="{ kind: 'numeric', minimum: 0, maximum: 30 }" :ticks="4" />
        <UIChartBar id="requests" :data="requests" x-axis="team" y-axis="count" label="요청 수" />
      </UIChartCartesian>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template v-if="mode !== 'default'" #tooltip="{ id, title, value }">
      <strong>{{ title }}</strong>
      <span>요청 {{ value }}건</span>
      <small v-if="id === 'platform'">신규 연동 요청 8건 포함</small>
    </template>
  </UIChart>
</template>
