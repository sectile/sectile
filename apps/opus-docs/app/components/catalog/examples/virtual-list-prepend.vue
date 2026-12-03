<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { computed, ref, watch } from "vue";

const olderCount = ref(0);
const rows = computed(() => Array.from({ length: 120 + olderCount.value }, (_, index) => 101 - olderCount.value + index));
const firstVisible = ref<string | number>();
const { latest, transition } = useComponentTransition("VirtualList", "plan");
watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  firstVisible.value = placements.find(item => item.visible)?.id;
}, { flush: "sync" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <UIVirtualList
        :items="rows"
        :get-i-d="id => id"
        :item-size="40"
        aria-label="시간순 변경 기록"
        :transition
      >
        <template #item="{ value }">변경 기록 {{ value }}</template>
      </UIVirtualList>
      <div class="example-actions example-actions--footer">
        <UIButton size="sm" variant="outline" :disabled="olderCount === 100" @click="olderCount += 10">
          이전 기록 10개 추가
        </UIButton>
      </div>
    </div>
    <template #footer>
      <output aria-live="off">화면 첫 항목 {{ firstVisible ?? "준비 중" }}, 앞에서 추가한 기록 {{ olderCount }}개</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
