<script lang="ts">
import { computed, ref, watchEffect } from "vue";

const regions = [
  { id: "seoul", name: "서울", base: 62, amplitude: 40, peak: 2 },
  { id: "incheon", name: "인천", base: 34, amplitude: 26, peak: 6 },
  { id: "daejeon", name: "대전", base: 40, amplitude: 24, peak: 4 },
  { id: "busan", name: "부산", base: 55, amplitude: 39, peak: 8 },
  { id: "gwangju", name: "광주", base: 27, amplitude: 36, peak: 10 },
  { id: "daegu", name: "대구", base: 46, amplitude: 34, peak: 12 },
];

export function trafficAt(hour: number) {
  return regions.map(region => ({
    ...region,
    users: Math.round(region.base + region.amplitude * Math.exp(-((hour % 16 - region.peak) ** 2) / 12)),
  }));
}
</script>

<script setup lang="ts">
const hour = defineModel<number>("hour", { default: 0 });

const traffic = computed(() => trafficAt(hour.value));

const rank = computed(() => traffic.value.toSorted((a, b) => a.users - b.users));

const leader = computed(() => rank.value.at(-1)!);

const running = ref(false);

const dom = {
  accessibilityLabel: "지역별 동시 접속자 순위",
  getAccessibleDatumLabel(id: string | number) {
    const row = traffic.value.find(region => region.id === id);
    return row ? `${row.name} ${row.users}명` : String(id);
  },
};

const countDomain = computed(() => ({
  kind: "numeric" as const,
  minimum: 0,
  maximum: Math.ceil((leader.value.users + 5) / 20) * 20,
}));

watchEffect(onCleanup => {
  if (!running.value) return;
  const timer = setInterval(() => { hour.value++; }, 900);
  onCleanup(() => clearInterval(timer));
});
</script>

<template>
  <UIChart animate-updates :dom="dom">
    <UIChartCartesian>
      <UIChartXAxis id="users" scale="linear" field="users" :domain="countDomain" :ticks="6" label="동시 접속자 (명)" />
      <UIChartYAxis id="region" scale="categorical" field="name" :ticks="rank.length" :domain="{ kind: 'categorical', values: rank.map(row => row.name) }" />
      <UIChartBar id="traffic" orientation="horizontal" :data="traffic" label="접속자" x-axis="users" y-axis="region" />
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
