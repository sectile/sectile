<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { computed, watch } from "vue";

const olderCount = defineModel<number>("olderCount", { default: 0 });

const rows = computed(() => Array.from({ length: 120 + olderCount.value }, (_, index) => 101 - olderCount.value + index));

const firstVisible = defineModel<string | number>("firstVisible");

const { latest, transition } = useComponentTransition("VirtualList", "plan");

watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  firstVisible.value = placements.find(item => item.visible)?.id;
}, { flush: "sync" });
</script>

<template>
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
    <div class="history-actions">
      <UIButton size="sm" variant="outline" :disabled="olderCount === 100" @click="olderCount += 10">
        이전 기록 10개 추가
      </UIButton>
    </div>
  </div>
</template>

<style scoped>
.history-actions {
  display: flex;
  justify-content: end;
  margin-block-start: var(--ui-space-sm);
}
</style>
