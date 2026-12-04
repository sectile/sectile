<script lang="ts">
import { computed, ref, watchEffect } from "vue";

const samplesPerHour = 3;

const baseHour = 9;

export const windowSize = 8;

export function hourlyRequests(step: number) {
  const currentHour = baseHour + windowSize - 1 + Math.floor(step / samplesPerHour);
  return Array.from({ length: windowSize }, (_, index) => {
    const hour = currentHour - windowSize + 1 + index;
    const volume = Math.round(170 + 65 * Math.sin(hour / 2.4) + 23 * Math.cos(hour * 1.2));
    const progress = index === windowSize - 1 ? (step % samplesPerHour + 1) / samplesPerHour : 1;
    return { id: hour, hour: `${String(hour % 24).padStart(2, "0")}:00`, count: Math.round(volume * progress) };
  });
}
</script>

<script setup lang="ts">
const step = defineModel<number>("step", { default: 0 });

const requests = computed(() => hourlyRequests(step.value));

const running = ref(false);

const countDomain = computed(() => ({
  kind: "numeric" as const,
  minimum: 0,
  maximum: Math.ceil((Math.max(...requests.value.map(row => row.count)) + 10) / 50) * 50,
}));

const dom = {
  accessibilityLabel: "시간대별 주문 집계",
  getAccessibleDatumLabel(id: string | number) {
    const row = requests.value.find(request => request.id === id);
    return row ? `${row.hour} 주문 ${row.count}건` : String(id);
  },
};

watchEffect(onCleanup => {
  if (!running.value) return;
  const timer = setInterval(() => { step.value++; }, 700);
  onCleanup(() => clearInterval(timer));
});
</script>

<template>
  <UIChart animate-updates :dom="dom">
    <UIChartLegend :items="[{ label: '시간대별 주문' }]" />
    <UIChartCartesian>
      <UIChartXAxis id="hour" scale="categorical" field="hour" :ticks="windowSize" />
      <UIChartYAxis id="count" scale="linear" field="count" :domain="countDomain" :ticks="5" label="주문 건수" />
      <UIChartBar id="orders" label="주문" :data="requests" x-axis="hour" y-axis="count" />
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
