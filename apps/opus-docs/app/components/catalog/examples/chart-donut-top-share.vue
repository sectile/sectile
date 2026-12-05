<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { channelCount, groupChannels, totalVisits } from "../sources/chart-donut-top-share.vue";

const selected = ref<string | null>("3");
const limit = computed(() => Number(selected.value ?? 3));
const other = computed(() => groupChannels(limit.value).find(group => group.id === "other"));
const options = [
  { value: "3", label: "상위 3개" },
  { value: "4", label: "상위 4개" },
  { value: String(channelCount), label: "전체 유입 경로" },
];
const percentage = new Intl.NumberFormat("ko-KR", { style: "percent", maximumFractionDigits: 1 });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="표시할 유입 경로" size="sm" variant="outline" :options />
    </template>
    <Example :limit />
    <template #footer>
      <output>{{ other ? `기타 ${other.count}건 (${percentage.format(other.count / totalVisits)})` : `유입 경로 ${channelCount}개` }}</output>
    </template>
  </PlaygroundExample>
</template>
