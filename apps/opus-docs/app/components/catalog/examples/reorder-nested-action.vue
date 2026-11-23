<script setup lang="ts">
import { UIToggleButton, UIReorderFeedback, UIReorderGroup, UISequenceReorder, UISequenceReorderItem } from "@connextable/ui";
import { Star } from "@lucide/vue";
import { ref } from "vue";

const favorites = ref<string[]>([]);
const items = ref<readonly string[]>(["기획", "디자인", "개발"]);
</script>

<template>
  <UISequenceReorder v-model:items="items" label="작업 순서" keyboard-mode="preview" v-slot="{ interaction, getPreviewState }">
    <UIReorderGroup as="ul" framed :interaction="interaction" :get-preview-state="getPreviewState">
      <UISequenceReorderItem v-for="item in items" :key="item" :value="item" as="li" :aria-label="item">
        <span>{{ item }}</span>
        <UIToggleButton class="favorite" size="sm" variant="ghost"
          :label="`${item} 즐겨찾기`" :model-value="favorites.includes(item)"
          @update:model-value="favorites = favorites.includes(item) ? favorites.filter((id) => id !== item) : [...favorites, item]">
          <template #leading><Star :fill="favorites.includes(item) ? 'currentColor' : 'none'" /></template>
        </UIToggleButton>
      </UISequenceReorderItem>
      <template #preview="{ id }">
        <span>{{ id }}</span>
        <UIToggleButton class="favorite" size="sm" variant="ghost" :label="`${id} 즐겨찾기`" :model-value="favorites.includes(id)" readonly>
          <template #leading><Star :fill="favorites.includes(id) ? 'currentColor' : 'none'" /></template>
        </UIToggleButton>
      </template>
    </UIReorderGroup>
    <UIReorderFeedback :interaction="interaction" />
  </UISequenceReorder>
</template>

<style scoped>
.favorite {
  flex: none;
  margin-inline-start: auto;
}

.favorite[aria-pressed="true"] {
  color: var(--ui-color-accent);
}
</style>
