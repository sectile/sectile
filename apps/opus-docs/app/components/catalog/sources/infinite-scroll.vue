<script lang="ts">
export type Activity = { id: number; label: string };
</script>

<script setup lang="ts">
import type { DataSource, InfiniteScrollRequest } from "@connextable/ui";
import { shallowRef, useTemplateRef } from "vue";

const { initialRecords, total, readPage } = defineProps<{
  initialRecords: readonly Activity[];
  total: number;
  readPage: (offset: number, signal: AbortSignal) => Promise<readonly Activity[]>;
}>();
const viewport = useTemplateRef<HTMLElement>("viewport");
const records = shallowRef(initialRecords);
const loaded = defineModel<number>("loaded");
const failed = defineModel<boolean>("failed", { default: false });

const source: DataSource<InfiniteScrollRequest, void> = {
  async read(_, { signal }) {
    failed.value = false;
    try {
      const next = await readPage(records.value.length, signal);
      signal.throwIfAborted();
      records.value = [...records.value, ...next];
      loaded.value = records.value.length;
    } catch (error) {
      if (!signal.aborted) failed.value = true;
      throw error;
    }
  },
};
</script>

<template>
  <UIInfiniteScroll :target="viewport" :has-more="records.length < total" :source
    v-slot="{ loading, failure, loadMore: next, canLoadMore }">
    <div class="activity-log">
      <ol ref="viewport" tabindex="0" aria-label="활동 기록" :aria-busy="loading">
        <li v-for="record in records" :key="record.id">{{ record.label }}</li>
      </ol>
      <div class="activity-actions">
        <UIButton variant="outline" :loading="loading" :disabled="!canLoadMore" @click="next()">
          {{ failure ? "다시 시도" : "더 보기" }}
        </UIButton>
      </div>
    </div>
  </UIInfiniteScroll>
</template>

<style scoped>
.activity-log { inline-size: min(100%, 25rem); }
.activity-log ol {
  max-block-size: 10rem;
  margin: 0 0 var(--ui-space-sm);
  padding: var(--ui-space-xs) var(--ui-space-md);
  padding-inline-start: 2.5rem;
  overflow: auto;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}
.activity-log li { padding-block: var(--ui-space-xs); }
.activity-actions { display: flex; justify-content: flex-end; }
</style>
