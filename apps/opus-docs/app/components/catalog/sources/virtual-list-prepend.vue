<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { computed, ref, watch } from "vue";

const olderCount = defineModel<number>("olderCount", { default: 0 });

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
