<script setup lang="ts">
import GuidePreviewExamples from './GuidePreviewExamples.vue'

defineProps<{ slug: string }>()

const progressExamples = [
  { label: '파일 전송', value: 64, status: '64%' },
  { label: '접근성 검사', value: 100, status: '완료' },
  { label: '검색 색인', value: null, status: '계산 중' },
]
</script>

<template>
  <GuidePreviewExamples :class="{ 'guide-meter-preview': slug === 'meter' }">
    <div v-if="slug === 'spinner'" class="guide-spinner-examples">
      <div><UISpinner variant="spoke" />파일 열기</div>
      <div><UISpinner variant="arc" />동기화</div>
      <div><UISpinner variant="wave" />전송 중</div>
    </div>
    <template v-else-if="slug === 'progress'">
      <div v-for="example in progressExamples" :key="example.label" class="guide-preview-example">
        <div class="guide-preview-row">
          <span class="guide-preview-label">{{ example.label }}</span>
          <span>{{ example.status }}</span>
        </div>
        <UIProgress :label="example.label" :value="example.value" />
      </div>
    </template>
    <template v-else-if="slug === 'meter'">
      <UIMeter :value="42" :min="0" :max="100" :low="35" :high="75" :optimum="45" label="현재 서버 사용률"
        :format-value="value => `${value}%`" />
      <UIMeter :value="86" :min="0" :max="100" :low="35" :high="75" :optimum="45" label="최고 서버 사용률"
        :format-value="value => `${value}%`" />
    </template>
    <template v-else-if="slug === 'timer'">
      <div class="guide-preview-row">
        <span class="guide-preview-label">경과 시간</span>
        <UITimer label="경과 시간" />
      </div>
      <div class="guide-preview-row">
        <span class="guide-preview-label">검토 제한 시간</span>
        <UITimer label="검토 제한 시간" countdown :start-ms="90_000" />
      </div>
    </template>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-meter-preview { --guide-preview-inline-size: 26rem; }

.guide-spinner-examples {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.25rem), 1fr));
  gap: var(--opus-space-xs);
}

.guide-spinner-examples > div {
  display: grid;
  justify-items: center;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-md) var(--opus-space-xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}
</style>
