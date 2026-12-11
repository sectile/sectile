<script setup lang="ts">
import InternalGuideCard from '~/components/guide-index/InternalGuideCard.vue'
import { showcaseApps } from '~/data/showcase-apps'

definePageMeta({ title: '쇼케이스', description: '샘플 데이터로 구성한 앱에서 화면 배치와 실제 업무 흐름을 체험합니다.' })
prerenderRoutes(showcaseApps.map(app => `/showcase/${app.id}`))
</script>

<template>
  <ul class="showcase-gallery" role="list" aria-label="샘플 앱">
    <li v-for="app in showcaseApps" :key="app.id">
      <InternalGuideCard :path="`/showcase/${app.id}`" :title="app.title" :description="app.description"
        :preview="{ load: app.load, framing: 'showcase' }" heading="h2">
        <template #title>{{ app.title }}</template>
      </InternalGuideCard>
    </li>
  </ul>
</template>

<style scoped>
.showcase-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
  gap: var(--opus-space-lg);
  margin: 0;
  padding: 0;
  list-style: none;
}

.showcase-gallery > li { min-inline-size: 0; }
</style>
