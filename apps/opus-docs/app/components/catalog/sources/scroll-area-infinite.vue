<script setup lang="ts">
import { useInfiniteScroll, useScrollArea } from "@connextable/ui";
import { computed, ref, useTemplateRef } from "vue";

const pageSize = 24;
const history = Array.from({ length: 240 }, (_, index) => ({ id: index + 1, title: `검토 기록 ${index + 1}` }));
const shown = ref(pageSize);
const viewport = useTemplateRef<HTMLDivElement>("viewport");
const content = useTemplateRef("content");
const scroll = useScrollArea(viewport, { content });
const { state } = scroll;
const { loading, failure, canLoadMore, loadMore } = useInfiniteScroll(scroll, {
  hasMore: computed(() => shown.value < history.length),
  source: {
    async read(_, { signal }) {
      await new Promise(resolve => setTimeout(resolve, 250));
      signal.throwIfAborted();
      shown.value = Math.min(shown.value + pageSize, history.length);
    },
  },
});
</script>

<template>
  <div ref="viewport" class="history-scroll ui-scrollbar" role="region"
    tabindex="0" aria-label="검토 기록" :aria-busy="loading">
    <UIScrollFade :viewport="viewport" :state="state" :edges="['bottom']">
      <ol ref="content">
        <li v-for="entry in history.slice(0, shown)" :key="entry.id">{{ entry.title }}</li>
      </ol>
    </UIScrollFade>
  </div>
  <UIButton :loading="loading" :disabled="!canLoadMore" @click="loadMore()">
    {{ failure ? "다시 시도" : "기록 더 보기" }}
  </UIButton>
  <output>{{ shown }} / {{ history.length }}건</output>
</template>

<style scoped>
.history-scroll { max-block-size: 12rem; overflow: auto; }
</style>
