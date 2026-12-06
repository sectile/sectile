<script lang="ts">
const channels = [
  { id: "search", name: "검색", count: 325 },
  { id: "direct", name: "직접 방문", count: 232 },
  { id: "ads", name: "광고", count: 158 },
  { id: "newsletter", name: "뉴스레터", count: 116 },
  { id: "referral", name: "추천", count: 101 },
  { id: "social", name: "소셜", count: 68 },
];

export const channelCount = channels.length;
export const totalVisits = channels.reduce((sum, channel) => sum + channel.count, 0);

export function groupChannels(limit: number) {
  if (limit >= channels.length) return channels;
  const other = channels.slice(limit).reduce((sum, channel) => sum + channel.count, 0);
  return [...channels.slice(0, limit), { id: "other", name: "기타", count: other }];
}
</script>

<script setup lang="ts">
import { computed } from "vue";

const { limit = 3 } = defineProps<{ limit?: number }>();
const groups = computed(() => groupChannels(limit));
</script>

<template>
  <UIPieChart label="유입 경로별 방문 비중" :data="groups" category="name" value="count" :inner-radius="0.6" :animate="{ update: true }"
    :center="{ label: '전체 방문', value: `${totalVisits.toLocaleString('ko-KR')}건` }" />
</template>
