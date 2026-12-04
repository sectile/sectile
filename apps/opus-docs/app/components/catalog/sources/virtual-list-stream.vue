<script lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { onScopeDispose, shallowRef, useTemplateRef, watch } from "vue";

export const batchSize = 40;
export const total = 480;
</script>

<script setup lang="ts">
const entries = shallowRef(Array.from({ length: batchSize }, (_, index) => index + 1));
const loaded = defineModel<number>("loaded", { default: batchSize });


const list = useTemplateRef("list");

const loading = defineModel<boolean>("loading", { default: false });

let timer: ReturnType<typeof setTimeout> | undefined;

function loadAfter(lastVisible: number) {
  if (loading.value || entries.value.length >= total || lastVisible < entries.value.length - 3) return;
  loading.value = true;
  timer = setTimeout(() => {
    const offset = entries.value.length;
    const count = Math.min(batchSize, total - offset);
    entries.value = [...entries.value, ...Array.from({ length: count }, (_, index) => offset + index + 1)];
    loaded.value = entries.value.length;
    loading.value = false;
  }, 450);
}

onScopeDispose(() => clearTimeout(timer));

const { latest, transition } = useComponentTransition("VirtualList", "plan");

watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  const last = placements.findLast(item => item.visible);
  if (last) loadAfter(Number(last.id));
}, { flush: "sync" });
</script>

<template>
  <UIVirtualList
    ref="list"
    :items="entries"
    :get-i-d="id => id"
    :item-size="40"
    :aria-busy="loading"
    aria-label="배치로 불러오는 처리 기록"
    :transition
  >
    <template #item="{ value }">처리 기록 #{{ value }}</template>
  </UIVirtualList>
  <div class="example-actions example-actions--footer">
    <UIButton size="sm" variant="outline" :loading="loading"
      @click="list?.scrollToID(entries.length, 'end')">불러온 끝으로 이동</UIButton>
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
