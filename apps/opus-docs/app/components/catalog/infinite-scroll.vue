<script setup lang="ts">
import { ref } from "vue";
import InfiniteScrollDemo, { type Activity } from "./sources/infinite-scroll.vue";

const total = 36;
const records = Array.from({ length: total }, (_, index) => ({
  id: index + 1,
  label: `검토 기록 ${index + 1}번`,
}));
const initialRecords = records.slice(0, 8);
const loaded = ref(initialRecords.length);
const failed = ref(false);
let rejectNext = true;

async function readPage(offset: number, signal: AbortSignal): Promise<readonly Activity[]> {
  await new Promise<void>(resolve => setTimeout(resolve, 350));
  signal.throwIfAborted();
  if (rejectNext) {
    rejectNext = false;
    throw new Error("기록을 불러오지 못했습니다.");
  }
  return records.slice(offset, offset + 8);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <InfiniteScrollDemo v-model:loaded="loaded" v-model:failed="failed" :initial-records="initialRecords" :total :read-page="readPage" />
    <template #footer>
      <output>{{ failed ? "불러오지 못했습니다. 다시 시도해 주세요." : `${loaded} / ${total}건` }}</output>
    </template>
  </PlaygroundExample>
</template>
