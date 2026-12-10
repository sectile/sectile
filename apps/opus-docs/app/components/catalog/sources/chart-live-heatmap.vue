<script lang="ts">
export const windowSize = 12;

export function formatMinute(time: number) {
  const hour = (9 + Math.floor(time / 60)) % 24;
  return String(hour).padStart(2, "0") + ":" + String(time % 60).padStart(2, "0");
}
</script>

<script setup lang="ts">
import { computed, onMounted, watch } from "vue";

const { running = true, playbackRate = 1 } = defineProps<{ running?: boolean; playbackRate?: number }>();

const minute = defineModel<number>("minute", { default: 0 });

const columns = computed(() => Array.from({ length: windowSize }, (_, offset) => {
  const time = minute.value + offset;
  return { time, label: formatMinute(time) };
}));

const regions = ["서울", "도쿄", "싱가포르", "프랑크푸르트", "버지니아"];

const readings = computed(() => regions.flatMap((region, index) => columns.value.map(({ time, label }) => {
  const wave = 9 * (1 + Math.sin(time / 3 - index));
  const burst = 53 * Math.exp(-((time % 28 - 9 - index * 2) ** 2) / 12);
  return { id: `${region}-${time}`, region, label, retries: Math.round(3 + wave + burst) };
})));


onMounted(() => {
  watch([() => running, () => playbackRate], ([active, rate], _, onCleanup) => {
    if (!active) return;
    const timer = setInterval(() => { minute.value++; }, 800 / rate);
    onCleanup(() => clearInterval(timer));
  }, { immediate: true });
});
</script>

<template>
  <UIHeatmapChart label="지역별 재시도 히트맵" :data="readings" :x="{ field: 'label', ticks: windowSize }"
    :y="{ field: 'region', ticks: regions.length }" value="retries" value-label="재시도 (건)" :animate="{ update: true }" />
</template>
