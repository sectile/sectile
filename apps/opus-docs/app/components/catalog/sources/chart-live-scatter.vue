<script lang="ts">
import { computed, ref, watchEffect } from "vue";

export type Observation = { phase: number; points: number; maximumLoad: number; maximumLatency: number };
</script>

<script setup lang="ts">
const phase = ref(0);

const routes = [
  { id: "read", label: "조회", load: 22, latency: 60 },
  { id: "write", label: "저장", load: 10, latency: 110 },
  { id: "search", label: "검색", load: 15, latency: 150 },
];

const cohorts = computed(() => {
  const demand = 1.2 + 0.7 * Math.sin(phase.value / 5);
  return routes.map(route => ({
    ...route,
    data: Array.from({ length: 12 }, (_, index) => {
      const load = Math.round((route.load + index * 2.4 + 5 * Math.cos(index * 4.2)) * demand);
      return {
        id: `${route.id}-${index}`,
        load,
        latency: Math.round(route.latency + load * 1.3 + 25 * Math.sin(index * 2 + phase.value / 3)),
      };
    }),
  }));
});

const sample = computed(() => cohorts.value.flatMap(layer => layer.data));

const loadDomain = computed(() => ({
  kind: "numeric" as const, minimum: 0,
  maximum: Math.ceil((Math.max(...sample.value.map(point => point.load)) + 5) / 20) * 20,
}));

const latencyDomain = computed(() => ({
  kind: "numeric" as const, minimum: 0,
  maximum: Math.ceil((Math.max(...sample.value.map(point => point.latency)) + 10) / 50) * 50,
}));

const observation = defineModel<Observation>("observation");

watchEffect(() => {
  observation.value = {
    phase: phase.value,
    points: sample.value.length,
    maximumLoad: loadDomain.value.maximum,
    maximumLatency: latencyDomain.value.maximum,
  };
});

const running = ref(false);

watchEffect(onCleanup => {
  if (!running.value) return;
  const timer = setInterval(() => { phase.value++; }, 760);
  onCleanup(() => clearInterval(timer));
});
</script>

<template>
  <UIChart animate-updates :dom="{ accessibilityLabel: '동시 요청 수와 응답 시간의 실시간 분포' }">
    <UIChartLegend :items="routes" />
    <UIChartCartesian>
      <UIChartXAxis id="load" scale="linear" field="load" :domain="loadDomain" :ticks="6" label="동시 요청 (건)" />
      <UIChartYAxis id="latency" scale="linear" field="latency" :domain="latencyDomain" :ticks="6" label="응답 시간 (ms)" />
      <UIChartScatter v-for="route in cohorts" :id="route.id" :key="route.id" :data="route.data" :label="route.label" x-axis="load" y-axis="latency" />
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
