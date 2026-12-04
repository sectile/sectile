<script lang="ts">
import { computed, ref, watchEffect } from "vue";

export const windowSize = 12;

export function formatMinute(time: number) {
  const hour = (9 + Math.floor(time / 60)) % 24;
  return String(hour).padStart(2, "0") + ":" + String(time % 60).padStart(2, "0");
}
</script>

<script setup lang="ts">
const minute = defineModel<number>("minute", { default: 0 });

const columns = computed(() => Array.from({ length: windowSize }, (_, offset) => {
  const time = minute.value + offset;
  return { time, label: formatMinute(time) };
}));

const running = ref(false);

const regions = ["서울", "도쿄", "싱가포르", "프랑크푸르트", "버지니아"];

const readings = computed(() => regions.flatMap((region, index) => columns.value.map(({ time, label }) => {
  const wave = 9 * (1 + Math.sin(time / 3 - index));
  const burst = 53 * Math.exp(-((time % 28 - 9 - index * 2) ** 2) / 12);
  return { id: `${region}-${time}`, region, label, retries: Math.round(3 + wave + burst) };
})));

const retryCounts = computed(() => readings.value.map(row => row.retries));

const dom = {
  accessibilityLabel: "지역별 재시도 히트맵",
  getAccessibleDatumLabel(id: string | number) {
    const row = readings.value.find(reading => reading.id === id);
    return row ? `${row.label} ${row.region} 재시도 ${row.retries}건` : String(id);
  },
};

watchEffect(onCleanup => {
  if (!running.value) return;
  const timer = setInterval(() => { minute.value++; }, 800);
  onCleanup(() => clearInterval(timer));
});
</script>

<template>
  <UIChart animate-updates :dom="dom">
    <UIChartScaleLegend label="재시도 (건)" :minimum="Math.min(...retryCounts)" :maximum="Math.max(...retryCounts)" />
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="categorical" field="label" :ticks="windowSize" />
      <UIChartYAxis id="region" scale="categorical" field="region" :ticks="regions.length" :domain="{ kind: 'categorical', values: [...regions].reverse() }" />
      <UIChartHeatmap id="retries" label="재시도" :data="readings" value-field="retries" x-axis="time" y-axis="region" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
    <div class="example-actions example-actions--footer">
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
    </div>
  </UIChart>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
