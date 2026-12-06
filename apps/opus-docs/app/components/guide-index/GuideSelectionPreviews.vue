<script setup lang="ts">
import { regions } from "../catalog/cascade-select.vue";
import { environments } from "../catalog/sources/combobox.vue";
import { teams } from "../catalog/tree-select.vue";
import SwitchCardExample from "../examples/SwitchCardExample.vue";
import GuidePreviewExamples from "./GuidePreviewExamples.vue";

defineProps<{ slug: string }>();

const densityOptions = [{ value: "compact", label: "촘촘하게" }, { value: "comfortable", label: "여유 있게" }];
const sortOptions = [{ value: "updated", label: "최근 수정순" }, { value: "name", label: "이름순" }];
const ratings = ["1", "2", "3", "4", "5"];
</script>

<template>
  <GuidePreviewExamples :fit="slug === 'combobox' || slug === 'cascade-select'"
    :class="{ 'guide-search-preview': slug === 'tree-select' }">
    <template v-if="slug === 'checkbox'">
      <div class="guide-preview-example guide-preview-panel">
        <UICheckbox model-value="indeterminate" label="모든 배포 알림" />
        <div class="guide-preview-example guide-checkbox-options">
          <UICheckbox :model-value="true" size="sm" label="실패한 배포" />
          <UICheckbox :model-value="false" size="sm" label="성공한 배포" />
        </div>
      </div>
    </template>
    <template v-else-if="slug === 'switch'">
      <SwitchCardExample />
    </template>
    <template v-else-if="slug === 'select'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">목록 간격</span>
        <UISelect size="sm" :options="densityOptions" model-value="comfortable" label="목록 간격" />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">문서 순서</span>
        <UISelect size="sm" variant="soft" :options="sortOptions" placeholder="정렬 기준 선택" label="문서 순서" />
      </div>
    </template>
    <template v-else-if="slug === 'rating'">
      <div class="guide-preview-row guide-preview-panel">
        <span class="guide-preview-label">내 평가</span>
        <UIRating size="sm" :items="ratings" model-value="4" label="내 평가" />
      </div>
      <div class="guide-preview-row guide-preview-panel">
        <span class="guide-preview-label">편집팀 평점</span>
        <UIRating size="sm" :items="ratings" model-value="5" label="편집팀 평점" readonly />
      </div>
    </template>
    <div v-else-if="slug === 'combobox'">
      <UICombobox label="실행 환경" :items="environments" model-value="production"
        placeholder="실행 환경 검색" :position="false" open size="sm" />
    </div>
    <div v-else-if="slug === 'cascade-select'">
      <UICascadeSelect :nodes="regions" :column-labels="['권역', '국가', '도시']"
        label="배송 지역" model-value="서울" :position="false" open size="sm" />
    </div>
    <div v-else-if="slug === 'tree-select'">
      <UITreeSelect :nodes="teams" :model-value="['ui']" :default-expanded-values="['design']"
        label="팀 선택" placeholder="팀 검색" :position="false" open size="sm" />
    </div>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-checkbox-options {
  margin-inline-start: var(--ui-space-sm);
  padding-inline-start: var(--ui-space-xs);
  border-inline-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.guide-search-preview { --guide-preview-inline-size: 18rem; }
</style>
