<script setup lang="ts">
import { regions } from '../catalog/cascade-select.vue'
import { environments } from '../catalog/sources/combobox.vue'
import { teams } from '../catalog/tree-select.vue'
import GuidePreviewExamples from './GuidePreviewExamples.vue'

defineProps<{ slug: string }>()

// Each thumbnail shows its page's representative example open, with the same labels and values.
</script>

<template>
  <GuidePreviewExamples :fit="slug === 'combobox' || slug === 'cascade-select'"
    :class="{ 'guide-search-preview': slug === 'tree-select' }">
    <div v-if="slug === 'combobox'">
      <UICombobox label="실행 환경" :options="environments" model-value="production"
        placeholder="이름으로 검색" clearable :position="false" open size="sm" />
    </div>
    <div v-else-if="slug === 'cascade-select'">
      <UICascadeSelect :nodes="regions" :column-labels="['권역', '국가', '도시']"
        label="배송 지역" placeholder="도시 선택" model-value="서울" clearable :position="false" open size="sm" />
    </div>
    <div v-else-if="slug === 'tree-select'">
      <UITreeSelect :nodes="teams" :model-value="['ui']" :default-expanded-values="['design']"
        label="팀 검색" placeholder="팀을 검색하거나 선택하세요" clearable :position="false" open size="sm" />
    </div>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-search-preview { --guide-preview-inline-size: 18rem; }
</style>
