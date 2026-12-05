<script setup lang="ts">
import { ArrowRight, Check, Copy, Download, Eye, Pin, RefreshCw, Star } from "@lucide/vue";
import GuidePreviewExamples from "./GuidePreviewExamples.vue";

defineProps<{ slug: string }>();

const references = [
  { label: "주문 번호", value: "ORD-2026-0148" },
  { label: "송장 번호", value: "6301-0824-1590" },
];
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
    <UIIntervalActionButton v-else-if="slug === 'interval-action-button'" :icon="RefreshCw" variant="outline">
      상태 갱신
    </UIIntervalActionButton>
    <template v-else-if="slug === 'toggle-button'">
      <div class="guide-preview-row guide-option">
        <span>배포 체크리스트</span>
        <UIToggleButton :model-value="true" :icon="Pin" variant="outline" size="sm">고정</UIToggleButton>
      </div>
      <div class="guide-preview-row guide-option">
        <span>팀 작업 가이드</span>
        <UIToggleButton :model-value="false" :icon="Star" variant="outline" size="sm">즐겨찾기</UIToggleButton>
      </div>
    </template>
    <template v-else-if="slug === 'anchor'">
      <nav class="guide-preview-row guide-option" aria-label="디자인 시스템">
        <UIAnchor href="/design-system#design-colors" current="location">색상 토큰</UIAnchor>
        <UIAnchor href="/design-system#design-typography">타이포그래피</UIAnchor>
      </nav>
      <UIAnchor to="/components/button" :icon="ArrowRight">버튼 문서 보기</UIAnchor>
    </template>
    <template v-else-if="slug === 'copy-to-clipboard'">
      <UICopyToClipboard v-for="reference in references" :key="reference.label" :value="reference.value" v-slot="{ action }">
        <div class="guide-preview-example">
          <span class="guide-preview-label">{{ reference.label }}</span>
          <div class="guide-preview-row guide-option">
            <code>{{ reference.value }}</code>
            <UIButton :label="`${reference.label} 복사`" :icon="Copy" :action="action" variant="ghost" size="sm" />
          </div>
        </div>
      </UICopyToClipboard>
    </template>
    <template v-else-if="slug === 'async-action'">
      <div class="guide-preview-row guide-option">
        <span>검토 기록.csv</span>
        <UIButton :icon="Download" size="sm">내보내기</UIButton>
      </div>
      <div class="guide-preview-row guide-option">
        <span class="guide-pending"><UISpinner variant="arc" /> 파일 준비 중</span>
        <UIButton variant="outline" size="sm">취소</UIButton>
      </div>
    </template>
    <template v-else-if="slug === 'primitive'">
      <div class="guide-preview-row guide-option">
        <code>&lt;abbr&gt;</code>
        <UIPrimitive as="abbr" title="사용자 인터페이스">UI</UIPrimitive>
      </div>
      <div class="guide-preview-row guide-option">
        <code>&lt;kbd&gt;</code>
        <UIPrimitive as="kbd" class="guide-key">Enter</UIPrimitive>
      </div>
    </template>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-actions { --guide-preview-row-align: center; }

.guide-option {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.guide-key { color: var(--ui-color-accent); }
.guide-pending { display: inline-flex; align-items: center; gap: var(--ui-space-xs); }
</style>
