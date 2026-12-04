<script setup lang="ts">
import { Bell, Mail } from "@lucide/vue";
import GuidePreviewExamples from "./GuidePreviewExamples.vue";

defineProps<{ slug: string }>();

const densityOptions = [{ value: "compact", label: "촘촘하게" }, { value: "comfortable", label: "여유 있게" }];
const sortOptions = [{ value: "updated", label: "최근 수정순" }, { value: "name", label: "이름순" }];
const ratings = ["1", "2", "3", "4", "5"];
</script>

<template>
  <GuidePreviewExamples>
    <template v-if="slug === 'checkbox'">
      <div class="guide-preview-example guide-selection-panel">
        <UICheckbox model-value="indeterminate" label="모든 배포 알림" />
        <div class="guide-preview-example guide-checkbox-options">
          <UICheckbox :model-value="true" size="sm" label="실패한 배포" />
          <UICheckbox :model-value="false" size="sm" label="성공한 배포" />
        </div>
      </div>
    </template>
    <template v-else-if="slug === 'switch'">
      <UISwitch variant="card" :model-value="true" :icon="Bell" label="댓글 알림" />
      <UISwitch variant="card" :model-value="false" :icon="Mail" label="주간 이메일" />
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
      <div class="guide-preview-row guide-selection-panel">
        <span class="guide-preview-label">내 평가</span>
        <UIRating size="sm" :items="ratings" model-value="4" label="내 평가" />
      </div>
      <div class="guide-preview-row guide-selection-panel">
        <span class="guide-preview-label">편집팀 평점</span>
        <UIRating size="sm" :items="ratings" model-value="5" label="편집팀 평점" readonly />
      </div>
    </template>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-selection-panel {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.guide-checkbox-options {
  margin-inline-start: var(--ui-space-sm);
  padding-inline-start: var(--ui-space-xs);
  border-inline-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
}
</style>
