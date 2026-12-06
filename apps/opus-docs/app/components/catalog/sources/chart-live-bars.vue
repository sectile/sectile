<script lang="ts">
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
import { computed, onMounted, watch } from "vue";

const { running = true, playbackRate = 1 } = defineProps<{ running?: boolean; playbackRate?: number }>();

const step = defineModel<number>("step", { default: 0 });

const requests = computed(() => hourlyRequests(step.value));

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

onMounted(() => {
  watch([() => running, () => playbackRate], ([active, rate], _, onCleanup) => {
    if (!active) return;
    const timer = setInterval(() => { step.value++; }, 700 / rate);
    onCleanup(() => clearInterval(timer));
  }, { immediate: true });
});
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="dom">
    <UIChartLegend :items="[{ label: '시간대별 주문' }]" />
    <UIChartCartesian>
      <UIChartXAxis id="hour" scale="categorical" field="hour" :ticks="windowSize" />
      <UIChartYAxis id="count" scale="linear" field="count" :domain="countDomain" :ticks="5" label="주문 건수" />
      <UIChartBar id="orders" label="주문" :data="requests" x-axis="hour" y-axis="count" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
