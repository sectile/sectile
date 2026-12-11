<script setup lang="ts">
import { ArrowRight, Check, Copy, Download, Eye, FileText, Pin, RefreshCw, Star } from '@lucide/vue'
import PrimitiveExample from '../catalog/primitive.vue'
import IconButtonShapes from '../examples/IconButtonShapes.vue'
import GuidePreviewExamples from './GuidePreviewExamples.vue'

defineProps<{ slug: string }>()

const orderNumber = 'ORD-2026-0148'
</script>

<template>
  <GuidePreviewExamples>
    <template v-if="slug === 'button'">
      <div class="guide-preview-row guide-actions">
        <UIButton :icon="Check">저장</UIButton>
        <UIButton :icon="Eye" variant="outline">미리 보기</UIButton>
        <UIButton variant="ghost">취소</UIButton>
      </div>
      <div class="guide-preview-row guide-actions">
        <UIButton :icon="Download" variant="soft">내보내기</UIButton>
        <UIButton variant="outline" disabled>승인 대기</UIButton>
      </div>
    </template>
    <IconButtonShapes v-else-if="slug === 'icon-button'" />
    <div v-else-if="slug === 'interval-action-button'" class="guide-action-card">
      <div class="guide-interval-summary">
        <strong>처리 대기 주문</strong>
        <strong>8건</strong>
      </div>
      <div class="guide-action-card__row">
        <div class="guide-interval-cadence">
          <strong>3초 후 자동 갱신</strong>
          <span>6초 주기</span>
        </div>
        <UIIntervalActionButton :icon="RefreshCw" :interval="6" variant="outline" size="sm">지금 갱신</UIIntervalActionButton>
      </div>
      <UIProgress :value="3" :max="6" label="다음 자동 갱신까지 지난 시간" />
    </div>
    <template v-else-if="slug === 'toggle-button'">
      <div class="guide-preview-row guide-preview-panel">
        <span>배포 체크리스트</span>
        <UIToggleButton :model-value="true" :icon="Pin" variant="outline" size="sm">고정</UIToggleButton>
      </div>
      <div class="guide-preview-row guide-preview-panel">
        <span>팀 작업 가이드</span>
        <UIToggleButton :model-value="false" :icon="Star" variant="outline" size="sm">즐겨찾기</UIToggleButton>
      </div>
    </template>
    <template v-else-if="slug === 'anchor'">
      <nav class="guide-preview-row guide-preview-panel" aria-label="디자인 시스템">
        <UIAnchor href="/design-system#design-colors" current="location">색상 토큰</UIAnchor>
        <UIAnchor href="/design-system#design-typography">타이포그래피</UIAnchor>
      </nav>
      <UIAnchor to="/components/button" :icon="ArrowRight">버튼 문서 보기</UIAnchor>
    </template>
    <UICopyToClipboard v-else-if="slug === 'copy-to-clipboard'" :value="orderNumber" v-slot="{ action }">
      <div class="guide-action-card">
        <strong>주문 번호</strong>
        <div class="guide-action-card__row">
          <code>{{ orderNumber }}</code>
          <UIButton :icon="Copy" :action="action" variant="outline" size="sm">복사</UIButton>
        </div>
      </div>
    </UICopyToClipboard>
    <div v-else-if="slug === 'async-action'" class="guide-action-card">
      <strong class="guide-action-card__title"><FileText aria-hidden="true" />검토 기록.csv</strong>
      <div class="guide-action-card__row">
        <span class="guide-pending"><UISpinner variant="arc" aria-hidden="true" />파일 준비 중</span>
        <UIButton variant="outline" size="sm">취소</UIButton>
      </div>
    </div>
    <div v-else-if="slug === 'primitive'" class="guide-primitive-card">
      <div>
        <span>UIPrimitive 속성</span>
        <code>as="a"<br />href="/installation"</code>
      </div>
      <div>
        <span>렌더링된 링크</span>
        <PrimitiveExample />
      </div>
    </div>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-actions { --guide-preview-row-align: center; }

.guide-action-card,
.guide-primitive-card {
  display: grid;
  gap: var(--opus-space-xl);
  box-sizing: border-box;
  padding: clamp(var(--opus-space-lg), 6cqw, var(--opus-space-2xl));
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface);
}

.guide-action-card__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-md) var(--opus-space-xl);
  padding: var(--opus-space-md);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface-muted);
}

.guide-action-card__row code,
.guide-primitive-card code { font-size: var(--opus-font-size-metadata); }

.guide-action-card__title,
.guide-pending { display: flex; align-items: center; gap: var(--opus-space-sm); }
.guide-action-card__title svg { inline-size: 1rem; block-size: 1rem; }

.guide-interval-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-xl);
}

.guide-interval-summary > strong:last-child {
  font-size: var(--opus-font-size-lg);
  font-variant-numeric: tabular-nums;
}

.guide-interval-cadence {
  display: grid;
  gap: var(--opus-space-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.guide-interval-cadence > strong {
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body-sm);
}

.guide-primitive-card {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
}

.guide-primitive-card > div {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: var(--opus-space-md);
}

.guide-primitive-card span { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-body-sm); }
</style>
