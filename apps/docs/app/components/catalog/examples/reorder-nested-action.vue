<script setup lang="ts">
import { Star } from '@lucide/vue'
import { ref } from 'vue'

const favorites = ref<string[]>([])
const items = ref<readonly string[]>(['기획', '디자인', '개발'])

function toggleFavorite(item: string) {
  favorites.value = favorites.value.includes(item)
    ? favorites.value.filter(id => id !== item)
    : [...favorites.value, item]
}
</script>

<template>
  <UISequenceReorder v-model:items="items" label="작업 순서" keyboard-mode="preview" v-slot="{ interaction, getPreviewState }">
    <UIReorderGroup as="ul" framed :interaction="interaction" :get-preview-state="getPreviewState">
      <UISequenceReorderItem v-for="item in items" :key="item" :value="item" as="li" :aria-label="item">
        <span>{{ item }}</span>
        <UIToggleButton class="favorite" size="sm" variant="ghost"
          :label="`${item} 즐겨찾기`" :model-value="favorites.includes(item)"
          @update:model-value="toggleFavorite(item)">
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
    <UIReorderFeedback :interaction="interaction">
      <template #lift="{ id }">
        <span>{{ id }}</span>
        <UIToggleButton class="favorite" size="sm" variant="ghost" :label="`${id} 즐겨찾기`" :model-value="favorites.includes(id)" readonly>
          <template #leading><Star :fill="favorites.includes(id) ? 'currentColor' : 'none'" /></template>
        </UIToggleButton>
      </template>
    </UIReorderFeedback>
  </UISequenceReorder>
</template>

<style scoped>
.favorite {
  flex: none;
  margin-inline-start: auto;
}

</style>
