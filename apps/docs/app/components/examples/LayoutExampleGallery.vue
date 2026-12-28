<script setup lang="ts">
import { Maximize2 } from '@lucide/vue'
import { layoutGuidePreview } from '~/data/guide-previews'
import { layoutExamples } from '~/data/layout-examples'
import InternalGuideCard from '../guide-index/InternalGuideCard.vue'

defineProps<{ layout: 'dashboard' | 'workspace' }>()
</script>

<template>
  <ul class="layout-example-gallery" role="list">
    <li v-for="example in layoutExamples.filter(item => item.layout === layout)" :key="example.id">
      <InternalGuideCard :path="`/layout-preview/${example.id}`" :title="example.title" :description="example.summary"
        :link-label="`${example.title} 큰 화면으로 열기`" :link-icon="Maximize2" :preview="layoutGuidePreview(example)">
        <template #title><span>{{ example.title }}</span></template>
      </InternalGuideCard>
    </li>
  </ul>
</template>

<style scoped>
.layout-example-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--layout-gallery-card-width, 17rem)), 1fr));
  gap: var(--opus-space-md);
  margin: 0 0 var(--internal-example-trailing-space, 0px);
  padding: 0;
  list-style: none;
}

.layout-example-gallery > li { min-inline-size: 0; }
</style>
