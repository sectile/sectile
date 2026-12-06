<script lang="ts">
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
import { computed, onMounted, watch } from "vue";

const { running = true, playbackRate = 1 } = defineProps<{ running?: boolean; playbackRate?: number }>();

const hour = defineModel<number>("hour", { default: 0 });

const traffic = computed(() => trafficAt(hour.value));

const rank = computed(() => traffic.value.toSorted((a, b) => a.users - b.users));

const leader = computed(() => rank.value.at(-1)!);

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

onMounted(() => {
  watch([() => running, () => playbackRate], ([active, rate], _, onCleanup) => {
    if (!active) return;
    const timer = setInterval(() => { hour.value++; }, 900 / rate);
    onCleanup(() => clearInterval(timer));
  }, { immediate: true });
});
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="dom">
    <UIChartCartesian>
      <UIChartXAxis id="users" scale="linear" field="users" :domain="countDomain" :ticks="6" label="동시 접속자 (명)" />
      <UIChartYAxis id="region" scale="categorical" field="name" :ticks="rank.length" :domain="{ kind: 'categorical', values: rank.map(row => row.name) }" />
      <UIChartBar id="traffic" orientation="horizontal" :data="traffic" label="접속자" x-axis="users" y-axis="region" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
