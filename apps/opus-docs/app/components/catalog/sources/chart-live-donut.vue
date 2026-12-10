<script lang="ts">
export const total = 600;

export const cycleLength = 20;
</script>

<script setup lang="ts">
import { computed, onMounted, watch } from "vue";

const { running = true, playbackRate = 1 } = defineProps<{ running?: boolean; playbackRate?: number }>();

const step = defineModel<number>("step", { default: 0 });

const states = computed(() => {
  const progress = step.value % cycleLength;
  const failures = 4 + Math.floor(progress / 4);
  const completed = Math.min(total - failures - 2, 120 + progress * 25);
  const processing = Math.min(total - failures - completed - 1, 38 + (progress % 4) * 5);
  return [
    { id: "completed", label: "완료", count: completed },
    { id: "processing", label: "처리 중", count: processing },
    { id: "queued", label: "대기", count: total - completed - failures - processing },
    { id: "failed", label: "실패", count: failures },
  ];
});

const percent = computed(() => Math.round((states.value[0]?.count ?? 0) / total * 100));

const dom = {
  accessibilityLabel: "배치 작업의 진행 상태별 비중",
  getAccessibleDatumLabel(id: string | number) {
    const state = states.value.find(row => row.id === id);
    return state ? `${state.label} ${state.count}건` : String(id);
  },
};

onMounted(() => {
  watch([() => running, () => playbackRate], ([active, rate], _, onCleanup) => {
    if (!active) return;
    const timer = setInterval(() => { step.value++; }, 750 / rate);
    onCleanup(() => clearInterval(timer));
  }, { immediate: true });
});
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="dom">
    <template #default>
      <UIChartLegend :items="states.map(row => ({ label: row.label, value: `${row.count}건` }))" />
      <UIChartRadial>
        <UIChartPie id="jobs" :data="states" value-field="count" label-field="label" :inner-radius="0.64" :outer-radius="0.9" />
      </UIChartRadial>
      <UIChartPlot>
        <UIChartRenderer />
        <UIChartCenter label="완료율" :value="`${percent}%`" />
      </UIChartPlot>
    </template>
    <template #tooltip="{ id, title, description }">
      <strong>{{ title }}</strong>
      <div class="ui-chart-tooltip__value">
        <span>{{ states.find(row => row.id === id)?.count }}건</span>
        <strong>{{ description }}</strong>
      </div>
    </template>
  </UIChart>
</template>
